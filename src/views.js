import { randomName } from '../public/names.js';
import { cardSize, DEFAULT_REACTION, HONEYPOT_FIELD, isTamil, MAX_NAME, MAX_TEXT, MORE_REACTIONS, oneLine, shorten, tileSize } from './post.js';
import css from './style.css';

const TILE_TEXT_LENGTH = 900;
const TILE_REACTIONS = 6;
const DESCRIPTION_LENGTH = 160;
const SHEET_SIZES = { loud: 'xl', wide: 'l', tall: 'm', large: 's' };
const SCRIPTS = ['site', 'composer', 'face', 'names', 'reactions', 'share'];

const HTML_ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const DATE_FORMAT = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });

const escape = value => String(value).replace(/[&<>"']/g, character => HTML_ENTITIES[character]);
const formatDate = iso => DATE_FORMAT.format(new Date(iso));
const langAttribute = text => isTamil(text) ? ' lang="ta"' : '';
const postTitle = post => `${post.name} on polambal`;

const face = '<svg class="face" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="20"/><circle class="eye" cx="13" cy="15" r="2.6"/><circle class="eye" cx="27" cy="15" r="2.6"/><path class="mouth" d="M11 28.5C14 22.5 17.5 23 20 26S26 29.5 29 23.5"/></svg>';
const shuffleIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M23 4v6h-6M1 20v-6h6M3.5 9a9 9 0 0 1 14.9-3.4L23 10M1 14l4.6 4.4A9 9 0 0 0 20.5 15"/></svg>';
const plusIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
const wordmark = `<span class="sr">polambal</span><span class="word" aria-hidden="true">p${face}lambal</span>`;

function page({ title, description, url, path = '', image = '/og.png', robots, body }) {
	const origin = url?.origin ?? '';
	return `<!doctype html>
<html lang="en">
<head>
	<meta charset="utf-8">
	<meta name="viewport" content="width=device-width, initial-scale=1">
	<title>${escape(title)}</title>
	${robots ? `<meta name="robots" content="${robots}">` : ''}
	${url ? `<meta name="description" content="${escape(description)}">
	<link rel="canonical" href="${escape(origin + path)}">
	<meta property="og:site_name" content="polambal">
	<meta property="og:type" content="website">
	<meta property="og:url" content="${escape(origin + path)}">
	<meta property="og:title" content="${escape(title)}">
	<meta property="og:description" content="${escape(description)}">
	<meta property="og:image" content="${escape(origin + image)}">
	<meta property="og:image:width" content="1200">
	<meta property="og:image:height" content="630">
	<meta name="twitter:card" content="summary_large_image">` : ''}
	<link rel="preload" href="/fonts/geist.woff2" as="font" type="font/woff2" crossorigin>
	<link rel="icon" href="/icon.svg">
	<style>${css}</style>
	${SCRIPTS.map(name => `<link rel="modulepreload" href="/${name}.js">`).join('')}
	<script type="module" src="/site.js"></script>
</head>
<body>
	<header class="top"><a class="name" href="/">${wordmark}</a></header>
	<main>${body}</main>
	<footer class="end">
		<p>Something nasty on the wall? Open it and press Report.</p>
		<p><a href="https://github.com/nammahari/polambal.com">Source</a><span class="maker">Made by <a href="https://nammahari.com">Hari</a></span></p>
		<div class="huge">${wordmark}</div>
	</footer>
</body>
</html>`;
}

function composer(draft, error) {
	return `<form class="write" method="post" action="/post">
		<div class="say">
			<h1><label for="text">Let it out.</label></h1>
			${face}
		</div>
		<p>Polambal is Tamil for grumbling. Drop a rant or some advice, then go. No login, no real name.</p>
		<textarea id="text" name="text" required maxlength="${MAX_TEXT}" placeholder="So today, my landlord…"${error ? ' aria-describedby="error" aria-invalid="true" autofocus' : ''}>${escape(draft?.text ? `\n${draft.text}` : '')}</textarea>
		<p class="remaining" id="remaining" role="status"></p>
		<p class="error" id="error" role="alert">${escape(error ?? '')}</p>
		<input class="sr" name="${HONEYPOT_FIELD}" tabindex="-1" autocomplete="off" aria-hidden="true">
		<div class="row">
			<div class="from">
				<label for="name">from</label>
				<input id="name" name="name" maxlength="${MAX_NAME}" autocomplete="off" placeholder="${escape(randomName())}" value="${escape(draft?.name ?? '')}">
				<button type="button" id="shuffle" aria-label="Another name" hidden>${shuffleIcon}</button>
			</div>
			<button class="button">Post it</button>
		</div>
	</form>`;
}

const chip = (emoji, count) => `<button type="button" class="chip" data-emoji="${emoji}" aria-pressed="false">${emoji}<span>${count || ''}</span></button>`;

function reactionRow(post, limit = MORE_REACTIONS.length) {
	const defaultCount = post.reactions.find(({ emoji }) => emoji === DEFAULT_REACTION)?.count;
	const others = post.reactions.filter(({ emoji }) => MORE_REACTIONS.includes(emoji)).slice(0, limit);
	return `<div class="react" data-post="${post.id}">
			<div class="chips">${chip(DEFAULT_REACTION, defaultCount)}${others.map(({ emoji, count }) => chip(emoji, count)).join('')}</div>
			<button type="button" class="more" aria-label="More reactions">${plusIcon}</button>
		</div>`;
}

const reactionPicker = `<div id="picker" popover aria-label="Pick a reaction">
		<div>${MORE_REACTIONS.map(emoji => `<button type="button" data-pick="${emoji}">${emoji}</button>`).join('')}</div>
	</div>`;

const tile = post => `<li class="tile ${tileSize(post.text)}" style="view-transition-name:p-${post.id}">
	<a href="/p/${post.id}"><span class="words" dir="auto"${langAttribute(post.text)}>${escape(shorten(post.text, TILE_TEXT_LENGTH))}</span></a>
	<div class="foot">
		<div class="who">${face}<span dir="auto">${escape(post.name)}</span><button type="button" class="share" data-share="/p/${post.id}" hidden>Share</button></div>
		${reactionRow(post, TILE_REACTIONS)}
	</div>
</li>`;

export function wall({ posts, url, olderThan, isFirstPage, draft, error }) {
	const emptyMessage = isFirstPage ? 'Nobody has grumbled yet. Suspicious.' : 'That’s all of it.';
	return page({
		title: 'polambal. Let it out.',
		description: 'A wall for rants and advice. No login, no real name. Say it and go.',
		url,
		path: '/',
		body: `${isFirstPage ? '' : '<h1 class="sr">Older posts</h1>'}
	<div class="wall">
		${isFirstPage ? composer(draft, error) : ''}
		${posts.length ? `<ul>${posts.map(tile).join('')}</ul>` : `<p class="empty">${emptyMessage}</p>`}
	</div>
	${olderThan ? `<p class="older"><a class="button" href="/?before=${olderThan}">Older ones</a></p>` : ''}
	${reactionPicker}`,
	});
}

const postedHeading = `<div class="out">
			<h1>There. It’s out.</h1>
			<p>Keep the link if you want to find it again. There’s no account to look it up in.</p>
		</div>`;

const reportForm = (path, isReported) => `<form method="post" action="${path}/report">
				<button${isReported ? ' disabled' : ''}>${isReported ? 'Reported, thanks' : 'Report'}</button>
			</form>`;

export function post(post, url) {
	const isNew = url.searchParams.has('new');
	const isReported = url.searchParams.has('reported');
	const path = `/p/${post.id}`;
	return page({
		title: postTitle(post),
		description: shorten(post.text, DESCRIPTION_LENGTH),
		url,
		path,
		image: `${path}.png`,
		body: `<div class="one">
		${isNew ? postedHeading : `<h1 class="sr">${escape(postTitle(post))}</h1>`}
		<article class="sheet ${SHEET_SIZES[tileSize(post.text)]}" style="view-transition-name:p-${post.id}">
			<p class="words" dir="auto"${langAttribute(post.text)}>${escape(post.text)}</p>
			<div class="who">${face}<span dir="auto">${escape(post.name)}</span><time datetime="${post.created_at}">${formatDate(post.created_at)}</time></div>
			${reactionRow(post)}
		</article>
		<div class="acts">
			<button class="button" type="button" data-share="${path}" hidden>Share</button>
			<a href="https://wa.me/?text=${encodeURIComponent(url.origin + path)}" rel="noopener" target="_blank">WhatsApp</a>
			<a href="/">${isNew ? 'Back to the wall' : 'Let yours out'}</a>
			${isNew ? '' : reportForm(path, isReported)}
		</div>
	</div>
	${reactionPicker}`,
	});
}

export const card = post => `<!doctype html>
<html lang="en">
<head>
	<meta charset="utf-8">
	<meta name="robots" content="noindex">
	<title>${escape(postTitle(post))}</title>
	<style>${css}</style>
</head>
<body class="card ${cardSize(post.text)}">
	<p class="words" dir="auto"${langAttribute(post.text)}>${escape(oneLine(post.text))}</p>
	<div class="who">${face}<span dir="auto">${escape(post.name)}</span><b>polambal.com</b></div>
</body>
</html>`;

export const notice = (title, message) => page({
	title,
	robots: 'noindex',
	body: `<div class="one out">
		<h1>${escape(title)}</h1>
		<p>${escape(message)}</p>
		<p><a class="button" href="/">Back to the wall</a></p>
	</div>`,
});
