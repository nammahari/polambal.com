import { PROMPT, randomName } from '../public/names.js';
import { cardSize, isTamil, MAX_NAME, MAX_TEXT, oneLine, shorten, tileSize } from './post.js';
import css from './style.css';

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const day = iso => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' }).format(new Date(iso));
const lang = text => isTamil(text) ? ' lang="ta"' : '';
const by = p => `${p.kind === 'advice' ? 'Advice' : 'A rant'} from ${p.name}`;

// The mouths share one shape so they can bend into each other. site.js has the open one.
const MOUTH = { rant: 'M13 28Q20 21 27 28Q20 21 13 28Z', advice: 'M13 25Q20 32 27 25Q20 32 13 25Z' };
const face = (kind, relieved) => `<svg class="face" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="20"/>${relieved
	? '<path d="M10 16Q13 19 16 16M24 16Q27 19 30 16"/>'
	: '<circle class="eye" cx="13" cy="15" r="2.6"/><circle class="eye" cx="27" cy="15" r="2.6"/>'}<path class="mouth" d="${MOUTH[kind]}"/></svg>`;
// The logo is for rants and advice both, so it is caught mid-sentence, not sad or happy.
const logo = '<svg class="face" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="20"/><circle class="eye" cx="13" cy="15" r="2.6"/><circle class="eye" cx="27" cy="15" r="2.6"/><ellipse class="eye" cx="20" cy="26.5" rx="6.2" ry="4.6"/></svg>';
const wordmark = `<span class="sr">polambal</span><span class="word" aria-hidden="true">p${logo}lambal</span>`;

function page({ title, description, url, path = '', image = '/og.png', robots, body, here }) {
	const link = (href, words) => `<a href="${href}"${here === href ? ' aria-current="page"' : ''}>${words}</a>`;
	const origin = url?.origin ?? '';
	return `<!doctype html>
<html lang="en">
<head>
	<meta charset="utf-8">
	<meta name="viewport" content="width=device-width, initial-scale=1">
	<title>${esc(title)}</title>
	${robots ? `<meta name="robots" content="${robots}">` : ''}
	${url ? `<meta name="description" content="${esc(description)}">
	<link rel="canonical" href="${esc(origin + path)}">
	<meta property="og:site_name" content="polambal">
	<meta property="og:type" content="website">
	<meta property="og:url" content="${esc(origin + path)}">
	<meta property="og:title" content="${esc(title)}">
	<meta property="og:description" content="${esc(description)}">
	<meta property="og:image" content="${esc(origin + image)}">
	<meta property="og:image:width" content="1200">
	<meta property="og:image:height" content="630">
	<meta name="twitter:card" content="summary_large_image">` : ''}
	<link rel="preload" href="/fonts/geist.woff2" as="font" type="font/woff2" crossorigin>
	<link rel="icon" href="/icon.svg">
	<style>${css}</style>
	<script type="module" src="/site.js"></script>
</head>
<body>
	<header class="top">
		<a class="name" href="/">${wordmark}</a>
		<nav aria-label="Main">${link('/', 'All')}${link('/rants', 'Rants')}${link('/advice', 'Advice')}</nav>
	</header>
	<main>${body}</main>
	<footer class="end">
		<p>Something nasty on the wall? Open it and press Report.</p>
		<p><a href="https://nammahari.com">Made by Hari</a></p>
		<div class="huge">${wordmark}</div>
	</footer>
</body>
</html>`;
}

function composer(kind, draft, error) {
	const option = (value, words) => `<label><input type="radio" name="kind" value="${value}"${kind === value ? ' checked' : ''}><span>${words}</span></label>`;
	return `<form class="write" method="post" action="/post">
		<div class="say">
			<h1><label for="text">Let it out.</label></h1>
			${face(kind)}
		</div>
		<p>Polambal is Tamil for grumbling. Drop a rant or some advice, then go. No login, no real name.</p>
		<textarea id="text" name="text" required maxlength="${MAX_TEXT}" placeholder="${PROMPT[kind]}"${error ? ' aria-describedby="error" aria-invalid="true" autofocus' : ''}>${esc(draft?.text ? `\n${draft.text}` : '')}</textarea>
		<p class="error" id="error" role="alert">${esc(error ?? '')}</p>
		<input class="sr" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
		<div class="row">
			<fieldset class="kind"><legend class="sr">What is it?</legend>${option('rant', 'Rant')}${option('advice', 'Advice')}</fieldset>
			<div class="from"><label for="name">from</label><input id="name" name="name" maxlength="${MAX_NAME}" autocomplete="off" placeholder="${esc(randomName())}" value="${esc(draft?.name ?? '')}"><button type="button" id="shuffle" aria-label="Another name" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M23 4v6h-6M1 20v-6h6M3.5 9a9 9 0 0 1 14.9-3.4L23 10M1 14l4.6 4.4A9 9 0 0 0 20.5 15"/></svg></button></div>
			<button class="button">Post it</button>
		</div>
		<p class="left" id="left" role="status"></p>
	</form>`;
}

const tile = p => `<li class="tile ${p.kind} ${tileSize(p.text)}" style="view-transition-name:p-${p.id}">
	<a href="/p/${p.id}"><span class="sr">${p.kind === 'advice' ? 'Advice' : 'Rant'}: </span><span class="words" dir="auto"${lang(p.text)}>${esc(shorten(p.text, 900))}</span></a>
	<div class="who">${face(p.kind)}<span dir="auto">${esc(p.name)}</span><button type="button" data-share="/p/${p.id}" hidden>Share</button></div>
</li>`;

export function wall({ posts, kind, url, older, first, draft, error }) {
	const path = kind === 'rant' ? '/rants' : kind === 'advice' ? '/advice' : '/';
	const empty = { rant: 'No rants yet. Suspicious.', advice: 'No advice yet. Not even from an uncle.', '': 'Nobody has grumbled yet. Suspicious.' }[kind];
	return page({
		title: { rant: 'Rants on polambal', advice: 'Advice on polambal', '': 'polambal. Let it out.' }[kind],
		description: 'A wall for rants and advice. No login, no real name. Say it and go.',
		url, path, here: path,
		body: `${first ? '' : '<h1 class="sr">Older posts</h1>'}
	<div class="wall">
		${first ? composer(draft?.kind ?? (kind || 'rant'), draft, error) : ''}
		${posts.length ? `<ul>${posts.map(tile).join('')}</ul>` : `<p class="empty">${first ? empty : 'That’s all of it.'}</p>`}
	</div>
	${older ? `<p class="more"><a class="button" href="${path}?before=${older}">Older ones</a></p>` : ''}`,
	});
}

export function post(p, url) {
	const fresh = url.searchParams.has('new'), reported = url.searchParams.has('reported');
	const path = `/p/${p.id}`, link = url.origin + path;
	const size = { loud: 'xl', wide: 'l', tall: 'm', large: 's' }[tileSize(p.text)];
	return page({
		title: by(p), description: shorten(p.text, 160), url, path, image: `${path}.png`,
		body: `<div class="one">
		${fresh ? '<div class="out"><h1>There. It’s out.</h1><p>Keep the link if you want to find it again. There’s no account to look it up in.</p></div>' : `<h1 class="sr">${esc(by(p))}</h1>`}
		<article class="sheet ${p.kind} ${size}" style="view-transition-name:p-${p.id}">
			<p class="words" dir="auto"${lang(p.text)}>${esc(p.text)}</p>
			<div class="who">${face(fresh ? 'advice' : p.kind, fresh)}<span dir="auto">${esc(p.name)}</span><time datetime="${p.created_at}">${day(p.created_at)}</time></div>
		</article>
		<div class="acts">
			<button class="button" type="button" data-share="${path}" hidden>Share</button>
			<a href="https://wa.me/?text=${encodeURIComponent(link)}" rel="noopener" target="_blank">WhatsApp</a>
			<a href="/">${fresh ? 'Back to the wall' : 'Let yours out'}</a>
			${fresh ? '' : `<form method="post" action="${path}/report"><button${reported ? ' disabled' : ''}>${reported ? 'Reported, thanks' : 'Report'}</button></form>`}
		</div>
	</div>`,
	});
}

export const card = p => `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="robots" content="noindex"><title>${esc(by(p))}</title><style>${css}</style></head>
<body class="card ${p.kind} ${cardSize(p.text)}">
	<p class="words" dir="auto"${lang(p.text)}>${esc(oneLine(p.text))}</p>
	<div class="who">${face(p.kind)}<span dir="auto">${esc(p.name)}</span><b>polambal.com</b></div>
</body>
</html>`;

export const oops = (title, words) => page({
	title, robots: 'noindex',
	body: `<div class="one out"><h1>${esc(title)}</h1><p>${esc(words)}</p><p><a class="button" href="/">Back to the wall</a></p></div>`,
});
