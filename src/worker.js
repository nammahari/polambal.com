import { cleanPost, oneEmoji, problem } from './post.js';
import * as views from './views.js';

const PER_PAGE = 40, MAX_BODY = 40 * 1024, REPORTS_TO_HIDE = 5;
const CSP = "default-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'";
const ID = '([a-z2-9]{8})';

// Browsers always check back, our edge keeps a copy for `seconds`.
const html = (body, status = 200, seconds = 0) => new Response(body, {
	status,
	headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': seconds ? `public, max-age=0, s-maxage=${seconds}` : 'no-store' },
});

export default {
	async fetch(req, env, ctx) {
		let res;
		try {
			res = await route(req, env, ctx);
		} catch (e) {
			console.error(JSON.stringify({ at: new URL(req.url).pathname, error: e.message, stack: e.stack }));
			res = html(views.oops('Something broke on our side.', 'Go back and try again. What you wrote should still be there.'), 500);
		}
		res = new Response(res.body, res);
		res.headers.set('content-security-policy', CSP);
		res.headers.set('x-content-type-options', 'nosniff');
		res.headers.set('referrer-policy', 'strict-origin-when-cross-origin');
		return res;
	},
};

async function route(req, env, ctx) {
	const url = new URL(req.url), path = url.pathname;
	const host = url.hostname.replace(/^www\./, ''), local = host === 'localhost' || host === '127.0.0.1';
	if (!local && (host !== url.hostname || url.protocol === 'http:')) return Response.redirect(`https://${host}${path}${url.search}`, 301);

	if (req.method === 'POST') {
		if (req.headers.get('origin') !== url.origin) return new Response('Wrong origin', { status: 403 });
		if (path === '/post') return create(req, env, ctx, url);
		const m = path.match(`^/p/${ID}/(report|react)$`);
		if (!m) return missing();
		return m[2] === 'react' ? react(req, env, ctx, url, m[1]) : report(req, env, ctx, url, m[1]);
	}
	if (req.method !== 'GET' && req.method !== 'HEAD') return new Response('Method not allowed', { status: 405 });

	if (path === '/') return cached(req, ctx, () => wall(env, url));
	const m = path.match(`^/p/${ID}(/card|\\.png)?$`);
	if (!m) return missing();
	if (m[2] === '.png') return cached(req, ctx, () => image(env, url, m[1]));
	return cached(req, ctx, async () => {
		const p = await find(env, m[1]);
		if (!p) return missing();
		if (m[2]) return html(views.card(p), 200, 60);
		return html(views.post((await withReactions(env, [p]))[0], url), 200, 60);
	});
}

const missing = () => html(views.oops('Nothing here.', 'It was taken down, or the link is wrong.'), 404);

async function cached(req, ctx, make) {
	if (req.method !== 'GET') return make();
	const hit = await caches.default.match(req.url);
	if (hit) return hit;
	const res = await make();
	if (res.ok && res.headers.get('cache-control') !== 'no-store') ctx.waitUntil(caches.default.put(req.url, res.clone()));
	return res;
}

const forget = (url, paths) => Promise.all(paths.map(p => caches.default.delete(url.origin + p)));

const find = (env, id) => env.DB.prepare('SELECT * FROM posts WHERE id = ? AND hidden = 0').bind(id).first();

async function page(env, before = Number.MAX_SAFE_INTEGER) {
	const { results } = await env.DB.prepare('SELECT * FROM posts WHERE hidden = 0 AND n < ? ORDER BY n DESC LIMIT ?').bind(before, PER_PAGE + 1).all();
	const posts = await withReactions(env, results.slice(0, PER_PAGE));
	return { posts, older: results.length > PER_PAGE && posts.at(-1).n };
}

async function withReactions(env, posts) {
	const { results } = await env.DB.prepare('SELECT post_id, emoji, COUNT(*) AS count FROM reactions WHERE post_id IN (SELECT value FROM json_each(?)) GROUP BY post_id, emoji ORDER BY count DESC').bind(JSON.stringify(posts.map(p => p.id))).all();
	return posts.map(p => ({ ...p, reactions: results.filter(r => r.post_id === p.id) }));
}

async function wall(env, url) {
	const before = Number(url.searchParams.get('before')) || undefined;
	return html(views.wall({ ...await page(env, before), url, first: !before }), 200, 10);
}

async function create(req, env, ctx, url) {
	if (!(Number(req.headers.get('content-length')) <= MAX_BODY)) return html(views.oops('That’s too much, even for us.', 'Go back and trim it a little.'), 413);
	const form = await req.formData();
	if (form.get('website')) return Response.redirect(url.origin, 303); // Only bots see this field.

	const p = cleanPost(form);
	const again = async (error, status) => html(views.wall({ ...await page(env), url, first: true, draft: p, error }), status);
	const wrong = problem(p);
	if (wrong) return again(wrong, 422);
	const { success } = await env.LIMIT.limit({ key: `post:${visitor(req)}` });
	if (!success) return again('That’s a lot of grumbling in one minute. Breathe, then post again.', 429);

	const id = newID();
	await env.DB.prepare('INSERT INTO posts (id, text, name, created_at) VALUES (?, ?, ?, ?)').bind(id, p.text, p.name, new Date().toISOString()).run();
	ctx.waitUntil(forget(url, ['/']));
	// Drawn now so it is ready by the time the link is pasted somewhere.
	ctx.waitUntil(draw(env, url, id).catch(e => console.error(JSON.stringify({ at: 'draw', id, error: e.message }))));
	return Response.redirect(`${url.origin}/p/${id}?new`, 303);
}

const visitor = req => req.headers.get('cf-connecting-ip') ?? 'local';

function newID() {
	const letters = 'abcdefghijkmnpqrstuvwxyz23456789';
	return Array.from(crypto.getRandomValues(new Uint8Array(8)), b => letters[b % 32]).join('');
}

async function scramble(env, id, who) {
	if (!env.SALT) throw new Error('SALT is not set');
	const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${env.SALT}:${id}:${who}`));
	return new Uint8Array(digest).toHex();
}

// `who` is a random key the browser made up. Whole streets share one IP address on mobile, so that can't be it.
async function react(req, env, ctx, url, id) {
	const json = (body, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });
	if (!(Number(req.headers.get('content-length')) <= 1024)) return json({ error: 'Too big' }, 413);
	const form = await req.formData(), emoji = oneEmoji(String(form.get('emoji') ?? '')), who = String(form.get('who') ?? '');
	if (!emoji || !/^[0-9a-f-]{36}$/.test(who)) return json({ error: 'Not an emoji' }, 422);
	const { success } = await env.REACT_LIMIT.limit({ key: visitor(req) });
	if (!success) return json({ error: 'Slow down' }, 429);
	if (!await find(env, id)) return json({ error: 'Gone' }, 404);

	const key = await scramble(env, id, who);
	const change = form.get('on') === '1'
		? env.DB.prepare('INSERT INTO reactions (post_id, emoji, who) VALUES (?, ?, ?) ON CONFLICT DO NOTHING')
		: env.DB.prepare('DELETE FROM reactions WHERE post_id = ? AND emoji = ? AND who = ?');
	const [, { results }] = await env.DB.batch([
		change.bind(id, emoji, key),
		env.DB.prepare('SELECT COUNT(*) AS count FROM reactions WHERE post_id = ? AND emoji = ?').bind(id, emoji),
	]);
	ctx.waitUntil(forget(url, ['/', `/p/${id}`]));
	return json({ emoji, count: results[0].count });
}

async function report(req, env, ctx, url, id) {
	const { success } = await env.LIMIT.limit({ key: `report:${visitor(req)}` });
	if (success && await find(env, id)) {
		await env.DB.batch([
			env.DB.prepare('INSERT INTO reports (post_id, who) VALUES (?, ?) ON CONFLICT DO NOTHING').bind(id, await scramble(env, id, visitor(req))),
			env.DB.prepare('UPDATE posts SET hidden = 1 WHERE id = ?1 AND (SELECT COUNT(*) FROM reports WHERE post_id = ?1) >= ?2').bind(id, REPORTS_TO_HIDE),
		]);
		if (!await find(env, id)) {
			ctx.waitUntil(forget(url, ['/', `/p/${id}`, `/p/${id}.png`]));
			return html(views.oops('Gone.', 'Enough people reported that one, so it’s off the wall.'));
		}
	}
	return Response.redirect(`${url.origin}/p/${id}?reported`, 303);
}

async function image(env, url, id) {
	if (!await find(env, id)) return new Response('Not found', { status: 404, headers: { 'cache-control': 'no-store' } });
	try {
		const saved = await env.CARDS.get(`${id}.png`);
		return new Response(saved?.body ?? await draw(env, url, id), { headers: { 'content-type': 'image/png', 'cache-control': 'public, max-age=86400' } });
	} catch (e) {
		console.error(JSON.stringify({ at: 'image', id, error: e.message }));
		const plain = await env.ASSETS.fetch(new URL('/og.png', url));
		return new Response(plain.body, { headers: { 'content-type': 'image/png', 'cache-control': 'no-store' } });
	}
}

// Takes a picture of /p/:id/card and keeps it.
async function draw(env, url, id) {
	const res = await env.BROWSER.quickAction('screenshot', {
		url: `${url.origin}/p/${id}/card`,
		viewport: { width: 1200, height: 630 },
		gotoOptions: { waitUntil: 'networkidle0', timeout: 15000 },
	});
	if (!res.ok) throw new Error(`screenshot failed: ${res.status} ${(await res.text()).slice(0, 200)}`);
	const png = await res.arrayBuffer();
	await env.CARDS.put(`${id}.png`, png, { httpMetadata: { contentType: 'image/png' } });
	return png;
}
