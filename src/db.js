const POSTS_PER_PAGE = 40;
const REPORTS_TO_HIDE = 5;
const ID_LENGTH = 8;
const ID_LETTERS = 'abcdefghijkmnpqrstuvwxyz23456789';

export const findPost = (env, id) => env.DB.prepare('SELECT * FROM posts WHERE id = ? AND hidden = 0').bind(id).first();

export async function listPosts(env, before = Number.MAX_SAFE_INTEGER) {
	const { results } = await env.DB.prepare('SELECT * FROM posts WHERE hidden = 0 AND n < ? ORDER BY n DESC LIMIT ?')
		.bind(before, POSTS_PER_PAGE + 1)
		.all();
	const posts = await withReactions(env, results.slice(0, POSTS_PER_PAGE));
	const hasOlder = results.length > POSTS_PER_PAGE;
	return { posts, olderThan: hasOlder ? posts.at(-1).n : null };
}

export async function withReactions(env, posts) {
	const ids = JSON.stringify(posts.map(post => post.id));
	const { results } = await env.DB.prepare(`
		SELECT post_id, emoji, COUNT(*) AS count FROM reactions
		WHERE post_id IN (SELECT value FROM json_each(?))
		GROUP BY post_id, emoji
		ORDER BY count DESC
	`).bind(ids).all();
	return posts.map(post => ({ ...post, reactions: results.filter(reaction => reaction.post_id === post.id) }));
}

export async function savePost(env, { text, name }) {
	const id = newID();
	await env.DB.prepare('INSERT INTO posts (id, text, name, created_at) VALUES (?, ?, ?, ?)')
		.bind(id, text, name, new Date().toISOString())
		.run();
	return id;
}

export async function setReaction(env, postID, emoji, visitorKey, isOn) {
	const query = isOn
		? 'INSERT INTO reactions (post_id, emoji, who) VALUES (?, ?, ?) ON CONFLICT DO NOTHING'
		: 'DELETE FROM reactions WHERE post_id = ? AND emoji = ? AND who = ?';
	await env.DB.prepare(query).bind(postID, emoji, await anonymise(env, postID, visitorKey)).run();
}

export const countReaction = (env, postID, emoji) => env.DB.prepare('SELECT COUNT(*) AS count FROM reactions WHERE post_id = ? AND emoji = ?')
	.bind(postID, emoji)
	.first('count');

export async function saveReport(env, postID, visitorAddress) {
	await env.DB.prepare('INSERT INTO reports (post_id, who) VALUES (?, ?) ON CONFLICT DO NOTHING')
		.bind(postID, await anonymise(env, postID, visitorAddress))
		.run();
}

export async function hideIfReportedEnough(env, postID) {
	const { meta } = await env.DB.prepare('UPDATE posts SET hidden = 1 WHERE id = ?1 AND (SELECT COUNT(*) FROM reports WHERE post_id = ?1) >= ?2')
		.bind(postID, REPORTS_TO_HIDE)
		.run();
	return meta.changes > 0;
}

function newID() {
	const bytes = crypto.getRandomValues(new Uint8Array(ID_LENGTH));
	return Array.from(bytes, byte => ID_LETTERS[byte % ID_LETTERS.length]).join('');
}

async function anonymise(env, postID, visitor) {
	if (!env.SALT) throw new Error('SALT is not set');
	const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${env.SALT}:${postID}:${visitor}`));
	return new Uint8Array(digest).toHex();
}
