import { countReaction, findPost, hideIfReportedEnough, listPosts, savePost, saveReport, setReaction, withReactions } from './db.js';
import { drawShareImage, loadShareImage } from './image.js';
import { cleanPost, HONEYPOT_FIELD, problem, REACTIONS } from './post.js';
import * as views from './views.js';

const MAX_POST_BYTES = 40 * 1024;
const MAX_REACTION_BYTES = 1024;
const WALL_CACHE_SECONDS = 10;
const POST_CACHE_SECONDS = 60;

const POST_ID = '([a-z2-9]{8})';
const VISITOR_KEY = /^[0-9a-f-]{36}$/;

const SECURITY_HEADERS = {
	'content-security-policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
	'x-content-type-options': 'nosniff',
	'referrer-policy': 'strict-origin-when-cross-origin',
};

export default {
	async fetch(req, env, ctx) {
		const res = await respond(req, env, ctx);
		const secured = new Response(res.body, res);
		for (const [name, value] of Object.entries(SECURITY_HEADERS)) secured.headers.set(name, value);
		return secured;
	},
};

async function respond(req, env, ctx) {
	try {
		return await route(req, env, ctx);
	} catch (err) {
		logError(new URL(req.url).pathname, err);
		return html(views.notice('Something broke on our side.', 'Go back and try again. What you wrote should still be there.'), 500);
	}
}

function route(req, env, ctx) {
	const url = new URL(req.url);
	const canonical = canonicalAddress(url);
	if (canonical !== url.href) return Response.redirect(canonical, 301);

	switch (req.method) {
		case 'GET':
		case 'HEAD':
			return routeGet(req, env, ctx, url);
		case 'POST':
			return routePost(req, env, ctx, url);
		default:
			return new Response('Method not allowed', { status: 405 });
	}
}

function canonicalAddress(url) {
	if (url.hostname === 'localhost' || url.hostname === '127.0.0.1') return url.href;
	const canonical = new URL(url);
	canonical.protocol = 'https:';
	canonical.hostname = url.hostname.replace(/^www\./, '');
	return canonical.href;
}

function routeGet(req, env, ctx, url) {
	if (url.pathname === '/') return cached(req, ctx, () => showWall(env, url));

	const [, id, view] = url.pathname.match(`^/p/${POST_ID}(/card|\\.png)?$`) ?? [];
	if (!id) return notFound();
	if (view === '.png') return cached(req, ctx, () => showShareImage(env, url, id));
	if (view === '/card') return cached(req, ctx, () => showCard(env, id));
	return cached(req, ctx, () => showPost(env, url, id));
}

function routePost(req, env, ctx, url) {
	if (req.headers.get('origin') !== url.origin) return new Response('Wrong origin', { status: 403 });
	if (url.pathname === '/post') return createPost(req, env, ctx, url);

	const [, id, action] = url.pathname.match(`^/p/${POST_ID}/(react|report)$`) ?? [];
	if (action === 'react') return react(req, env, ctx, url, id);
	if (action === 'report') return report(req, env, ctx, url, id);
	return notFound();
}

async function showWall(env, url) {
	const before = Number(url.searchParams.get('before')) || undefined;
	return html(views.wall({ ...await listPosts(env, before), url, isFirstPage: !before }), 200, WALL_CACHE_SECONDS);
}

async function showPost(env, url, id) {
	const post = await findPost(env, id);
	if (!post) return notFound();
	const [postWithReactions] = await withReactions(env, [post]);
	return html(views.post(postWithReactions, url), 200, POST_CACHE_SECONDS);
}

async function showCard(env, id) {
	const post = await findPost(env, id);
	return post ? html(views.card(post), 200, POST_CACHE_SECONDS) : notFound();
}

async function showShareImage(env, url, id) {
	if (!await findPost(env, id)) return new Response('Not found', { status: 404, headers: { 'cache-control': 'no-store' } });
	try {
		return png(await loadShareImage(env, url.origin, id), 'public, max-age=86400');
	} catch (err) {
		logError('share image', err, { id });
		const fallback = await env.ASSETS.fetch(new URL('/og.png', url));
		return png(fallback.body, 'no-store');
	}
}

async function createPost(req, env, ctx, url) {
	if (!fitsWithin(req, MAX_POST_BYTES)) return html(views.notice('That’s too much, even for us.', 'Go back and trim it a little.'), 413);
	const form = await req.formData();
	if (form.get(HONEYPOT_FIELD)) return Response.redirect(url.origin, 303);

	const draft = cleanPost(form);
	const askAgain = async (error, status) => html(views.wall({ ...await listPosts(env), url, isFirstPage: true, draft, error }), status);

	const error = problem(draft);
	if (error) return askAgain(error, 422);
	const { success: withinLimit } = await env.LIMIT.limit({ key: `post:${visitorAddress(req)}` });
	if (!withinLimit) return askAgain('That’s a lot of grumbling in one minute. Breathe, then post again.', 429);

	const id = await savePost(env, draft);
	ctx.waitUntil(clearCache(url.origin, ['/']));
	ctx.waitUntil(drawShareImage(env, url.origin, id).catch(err => logError('share image', err, { id })));
	return Response.redirect(`${url.origin}/p/${id}?new`, 303);
}

async function react(req, env, ctx, url, id) {
	if (!fitsWithin(req, MAX_REACTION_BYTES)) return json({ error: 'Too big' }, 413);
	const form = await req.formData();
	const emoji = form.get('emoji');
	const visitorKey = String(form.get('who') ?? '');
	if (!REACTIONS.includes(emoji) || !VISITOR_KEY.test(visitorKey)) return json({ error: 'Not a reaction' }, 422);

	const { success: withinLimit } = await env.REACT_LIMIT.limit({ key: visitorAddress(req) });
	if (!withinLimit) return json({ error: 'Slow down' }, 429);
	if (!await findPost(env, id)) return json({ error: 'Gone' }, 404);

	await setReaction(env, id, emoji, visitorKey, form.get('on') === '1');
	ctx.waitUntil(clearCache(url.origin, ['/', `/p/${id}`]));
	return json({ emoji, count: await countReaction(env, id, emoji) });
}

async function report(req, env, ctx, url, id) {
	const thanks = Response.redirect(`${url.origin}/p/${id}?reported`, 303);
	const { success: withinLimit } = await env.LIMIT.limit({ key: `report:${visitorAddress(req)}` });
	if (!withinLimit || !await findPost(env, id)) return thanks;

	await saveReport(env, id, visitorAddress(req));
	if (!await hideIfReportedEnough(env, id)) return thanks;

	ctx.waitUntil(clearCache(url.origin, ['/', `/p/${id}`, `/p/${id}.png`]));
	return html(views.notice('Gone.', 'Enough people reported that one, so it’s off the wall.'));
}

async function cached(req, ctx, render) {
	if (req.method !== 'GET') return render();
	const hit = await caches.default.match(req.url);
	if (hit) return hit;

	const res = await render();
	const cacheable = res.ok && res.headers.get('cache-control') !== 'no-store';
	if (cacheable) ctx.waitUntil(caches.default.put(req.url, res.clone()));
	return res;
}

const clearCache = (origin, paths) => Promise.all(paths.map(path => caches.default.delete(origin + path)));

const visitorAddress = req => req.headers.get('cf-connecting-ip') ?? 'local';

function fitsWithin(req, maxBytes) {
	const length = req.headers.get('content-length');
	return length !== null && Number(length) <= maxBytes;
}

const notFound = () => html(views.notice('Nothing here.', 'It was taken down, or the link is wrong.'), 404);

function html(body, status = 200, edgeSeconds = 0) {
	const cacheControl = edgeSeconds ? `public, max-age=0, s-maxage=${edgeSeconds}` : 'no-store';
	return new Response(body, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': cacheControl } });
}

const json = (body, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

const png = (body, cacheControl) => new Response(body, { headers: { 'content-type': 'image/png', 'cache-control': cacheControl } });

const logError = (where, err, details = {}) => console.error(JSON.stringify({ where, ...details, error: err.message, stack: err.stack }));
