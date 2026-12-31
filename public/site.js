import { randomName } from './names.js';

const OPEN = 'M14 27Q20 20 26 27Q20 36 14 27Z', SHOUT = 'M10 26Q20 15 30 26Q20 45 10 26Z';

for (const b of document.querySelectorAll('[data-share], #shuffle')) b.hidden = false;

document.addEventListener('click', async e => {
	const b = e.target.closest('[data-share]');
	if (!b || b.classList.contains('done')) return;
	const url = location.origin + b.dataset.share;
	if (navigator.share && matchMedia('(pointer: coarse)').matches) {
		// Closing the share sheet rejects too, and needs no answer.
		return navigator.share({ url }).catch(err => { if (err.name !== 'AbortError') answer(b, 'Didn’t open'); });
	}
	try {
		await navigator.clipboard.writeText(url);
		answer(b, 'Copied');
	} catch {
		answer(b, 'Couldn’t copy');
	}
});

function answer(b, words) {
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
	const { text, name } = form.elements, mouth = form.querySelector('.mouth'), closed = mouth.getAttribute('d'), left = document.getElementById('left');
	const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
	let shut;

	const say = d => {
		mouth.setAttribute('d', d);
		mouth.classList.toggle('open', d !== closed);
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
		say(loud ? SHOUT : OPEN);
		clearTimeout(shut);
		shut = setTimeout(say, 130, closed);
	});
	form.addEventListener('submit', () => {
		// The name on show is the name it goes out with.
		if (!name.value.trim()) name.value = name.placeholder;
		form.querySelector('.button').disabled = true;
	});
	text.addEventListener('keydown', e => {
		if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) form.requestSubmit();
	});
	// Coming back with the back button restores the text, so bring the rest in line with it.
	addEventListener('pageshow', () => { form.querySelector('.button').disabled = false; count(); });
}

// What this browser reacted with. Nothing here can tell anyone who it is.
const store = {
	get(key, otherwise) { try { return JSON.parse(localStorage.getItem(key)) ?? otherwise; } catch { return otherwise; } },
	set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* Private windows may refuse. Reactions still count. */ } },
};
const me = store.get('me', null) ?? crypto.randomUUID(), mine = store.get('mine', {});
const picker = document.getElementById('picker');
let picking;

for (const row of document.querySelectorAll('.react')) {
	for (const emoji of mine[row.dataset.post] ?? []) find(row, emoji)?.setAttribute('aria-pressed', 'true');
}

function find(row, emoji) {
	return [...row.querySelectorAll('.chip')].find(c => c.dataset.emoji === emoji);
}

function show(chip, count, on) {
	chip.lastElementChild.textContent = count > 0 ? count : '';
	chip.setAttribute('aria-pressed', on);
}

// Counts at once, and takes it back if the server says no.
async function react(row, emoji) {
	let chip = find(row, emoji);
	if (!chip) {
		chip = row.querySelector('.chip').cloneNode(true);
		chip.dataset.emoji = emoji;
		chip.firstChild.data = emoji;
		show(chip, 0, false);
		row.querySelector('.chips').children[1].after(chip);
	}
	const id = row.dataset.post, was = chip.getAttribute('aria-pressed') === 'true', count = Number(chip.lastElementChild.textContent);
	show(chip, count + (was ? -1 : 1), !was);
	try {
		const res = await fetch(`/p/${id}/react`, { method: 'POST', body: new URLSearchParams({ emoji, who: me, on: was ? '0' : '1' }) });
		if (!res.ok) throw new Error(res.status);
		show(chip, (await res.json()).count, !was);
		mine[id] = (mine[id] ?? []).filter(e => e !== emoji).concat(was ? [] : emoji);
		store.set('me', me);
		store.set('mine', mine);
	} catch {
		show(chip, count, was);
		chip.animate([{ transform: 'translateX(-4px)' }, { transform: 'translateX(4px)' }, { transform: 'none' }], 160);
	}
}

document.addEventListener('click', e => {
	const chip = e.target.closest('.chip'), plus = e.target.closest('.react .more'), pick = e.target.closest('[data-pick]');
	if (chip) react(chip.closest('.react'), chip.dataset.emoji);
	if (pick) choose(pick.dataset.pick);
	if (plus) {
		picking = plus.closest('.react');
		picker.showPopover();
		const at = plus.getBoundingClientRect(), edge = 8;
		const above = at.top - picker.offsetHeight - edge;
		picker.style.left = `${scrollX + Math.max(edge, Math.min(at.left - 20, document.documentElement.clientWidth - picker.offsetWidth - edge))}px`;
		picker.style.top = `${scrollY + (above > edge ? above : at.bottom + edge)}px`;
	}
});

function choose(emoji) {
	picker.hidePopover();
	const row = picking;
	// Already reacted with this one? Picking it again should not take it away.
	if (find(row, emoji)?.getAttribute('aria-pressed') !== 'true') react(row, emoji);
}

picker?.querySelector('input').addEventListener('input', e => {
	const box = e.target, typed = box.value.trim(), first = [...new Intl.Segmenter().segment(typed)][0]?.segment ?? '';
	const ok = /^\p{Extended_Pictographic}|^\p{Regional_Indicator}{2}|^[0-9#*]\ufe0f/u.test(first);
	box.classList.toggle('wrong', Boolean(typed) && !ok);
	if (!ok || e.isComposing) return;
	box.value = '';
	choose(first);
});
