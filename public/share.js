const ANSWER_MS = 1600;

export function setUpSharing() {
	for (const button of document.querySelectorAll('[data-share]')) {
		button.hidden = false;
		button.addEventListener('click', () => share(button));
	}
}

async function share(button) {
	if (button.classList.contains('done')) return;
	const url = location.origin + button.dataset.share;
	const hasShareSheet = navigator.share && matchMedia('(pointer: coarse)').matches;
	if (hasShareSheet) await openShareSheet(button, url);
	else await copyLink(button, url);
}

async function openShareSheet(button, url) {
	try {
		await navigator.share({ url });
	} catch (err) {
		const closedByVisitor = err.name === 'AbortError';
		if (!closedByVisitor) answer(button, 'Didn’t open');
	}
}

async function copyLink(button, url) {
	try {
		await navigator.clipboard.writeText(url);
		answer(button, 'Copied');
	} catch {
		answer(button, 'Couldn’t copy');
	}
}

function answer(button, message) {
	const label = button.textContent;
	button.textContent = message;
	button.classList.add('done');
	setTimeout(() => {
		button.textContent = label;
		button.classList.remove('done');
	}, ANSWER_MS);
}
