import { PROMPT, randomName } from './names.js';

const OPEN = 'M14 27Q20 20 26 27Q20 36 14 27Z', SHOUT = 'M10 26Q20 15 30 26Q20 45 10 26Z';
const REST = { rant: 'M13 28Q20 21 27 28Q20 21 13 28Z', advice: 'M13 25Q20 32 27 25Q20 32 13 25Z' };

for (const b of document.querySelectorAll('[data-share], #shuffle')) b.hidden = false;

document.addEventListener('click', async e => {
	const b = e.target.closest('[data-share]');
	if (!b || b.classList.contains('done')) return;
	const url = location.origin + b.dataset.share;
	if (navigator.share && matchMedia('(pointer: coarse)').matches) {
		// Closing the share sheet rejects too, and needs no answer.
		return navigator.share({ url }).catch(err => { if (err.name !== 'AbortError') say(b, 'Didn’t open'); });
	}
	try {
		await navigator.clipboard.writeText(url);
		say(b, 'Copied');
	} catch {
		say(b, 'Couldn’t copy');
	}
});

function say(b, words) {
	const before = b.textContent;
	b.textContent = words;
	b.classList.add('done');
	setTimeout(() => { b.textContent = before; b.classList.remove('done'); }, 1600);
}

// A shared address should open the plain post, not the "it's out" page.
if (location.pathname.startsWith('/p/') && location.search) history.replaceState(null, '', location.pathname);

const form = document.querySelector('.write');
if (form) write(form);

function write(form) {
	const { text, name, kind } = form.elements, mouth = form.querySelector('.mouth'), left = document.getElementById('left');
	const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
	let shut;

	const rest = () => {
		mouth.setAttribute('d', REST[kind.value]);
		text.placeholder = PROMPT[kind.value];
	};
	const count = () => {
		const n = text.maxLength - text.value.length;
		left.textContent = n <= 300 ? `${n} left` : '';
	};

	name.placeholder = randomName();
	document.getElementById('shuffle').addEventListener('click', () => { name.value = ''; name.placeholder = randomName(); });

	// The face grumbles along as you type, and shouts when you do.
	text.addEventListener('input', () => {
		count();
		if (still) return;
		const last = text.value.slice(-4), loud = /!|\p{Lu}{2}/u.test(last);
		mouth.setAttribute('d', loud ? SHOUT : OPEN);
		clearTimeout(shut);
		shut = setTimeout(rest, 130);
	});
	form.addEventListener('change', rest);
	form.addEventListener('submit', () => {
		// The name on show is the name it goes out with.
		if (!name.value.trim()) name.value = name.placeholder;
		form.querySelector('.button').disabled = true;
	});
	text.addEventListener('keydown', e => {
		if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) form.requestSubmit();
	});
	// Coming back with the back button restores the text, so bring the rest in line with it.
	addEventListener('pageshow', () => { form.querySelector('.button').disabled = false; rest(); count(); });
}
