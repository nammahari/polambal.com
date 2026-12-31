const SCREEN_MARGIN = 8;
const PICKER_OFFSET = 20;
const SHAKE = [{ transform: 'translateX(-4px)' }, { transform: 'translateX(4px)' }, { transform: 'none' }];

const visitorKey = load('me') ?? crypto.randomUUID();
const reactedByPost = load('mine') ?? {};

export function setUpReactions(picker) {
	let activeRow;

	for (const row of document.querySelectorAll('.react')) {
		markOwnReactions(row);
		row.querySelector('.chips').addEventListener('click', event => {
			const chip = event.target.closest('.chip');
			if (chip) toggle(row, chip);
		});
		row.querySelector('.more').addEventListener('click', event => {
			activeRow = row;
			openPicker(picker, event.currentTarget);
		});
	}
	picker.addEventListener('click', event => {
		const choice = event.target.closest('[data-pick]');
		if (!choice) return;
		picker.hidePopover();
		const chip = findChip(activeRow, choice.dataset.pick) ?? addChip(activeRow, choice.dataset.pick);
		if (!isPressed(chip)) toggle(activeRow, chip);
	});
}

async function toggle(row, chip) {
	const postID = row.dataset.post;
	const { emoji } = chip.dataset;
	const wasPressed = isPressed(chip);
	const previousCount = Number(chip.lastElementChild.textContent);

	render(chip, previousCount + (wasPressed ? -1 : 1), !wasPressed);
	try {
		render(chip, await send(postID, emoji, !wasPressed), !wasPressed);
		remember(postID, emoji, !wasPressed);
	} catch {
		render(chip, previousCount, wasPressed);
		chip.animate(SHAKE, 160);
	}
}

async function send(postID, emoji, isOn) {
	const body = new URLSearchParams({ emoji, who: visitorKey, on: isOn ? '1' : '0' });
	const res = await fetch(`/p/${postID}/react`, { method: 'POST', body });
	if (!res.ok) throw new Error(`reaction failed: ${res.status}`);
	const { count } = await res.json();
	return count;
}

function remember(postID, emoji, isOn) {
	const others = (reactedByPost[postID] ?? []).filter(reacted => reacted !== emoji);
	reactedByPost[postID] = isOn ? [...others, emoji] : others;
	save('me', visitorKey);
	save('mine', reactedByPost);
}

function markOwnReactions(row) {
	for (const emoji of reactedByPost[row.dataset.post] ?? []) findChip(row, emoji)?.setAttribute('aria-pressed', 'true');
}

const findChip = (row, emoji) => [...row.querySelectorAll('.chip')].find(chip => chip.dataset.emoji === emoji);

function addChip(row, emoji) {
	const firstChip = row.querySelector('.chip');
	const chip = firstChip.cloneNode(true);
	chip.dataset.emoji = emoji;
	chip.firstChild.data = emoji;
	render(chip, 0, false);
	firstChip.after(chip);
	return chip;
}

const isPressed = chip => chip.getAttribute('aria-pressed') === 'true';

function render(chip, count, pressed) {
	chip.lastElementChild.textContent = count > 0 ? count : '';
	chip.setAttribute('aria-pressed', pressed);
}

function openPicker(picker, button) {
	picker.showPopover();
	const anchor = button.getBoundingClientRect();
	const furthestLeft = document.documentElement.clientWidth - picker.offsetWidth - SCREEN_MARGIN;
	const left = Math.max(SCREEN_MARGIN, Math.min(anchor.left - PICKER_OFFSET, furthestLeft));
	const above = anchor.top - picker.offsetHeight - SCREEN_MARGIN;
	const below = anchor.bottom + SCREEN_MARGIN;
	const top = above > SCREEN_MARGIN ? above : below;
	picker.style.left = `${scrollX + left}px`;
	picker.style.top = `${scrollY + top}px`;
}

function load(key) {
	try {
		return JSON.parse(localStorage.getItem(key));
	} catch {
		return null;
	}
}

function save(key, value) {
	try {
		localStorage.setItem(key, JSON.stringify(value));
	} catch (err) {
		console.warn(`could not remember ${key}: ${err.message}`);
	}
}
