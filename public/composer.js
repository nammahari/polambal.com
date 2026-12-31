import { createTalkingMouth } from './face.js';
import { randomName } from './names.js';

const SHOW_REMAINING_BELOW = 300;
const SHOUTING = /!|\p{Lu}{2}/u;

export function setUpComposer(form) {
	const { text, name } = form.elements;
	const submitButton = form.querySelector('.button');
	const shuffleButton = document.getElementById('shuffle');
	const remaining = document.getElementById('remaining');
	const mouth = createTalkingMouth(form.querySelector('.mouth'));

	const showRemaining = () => {
		const count = text.maxLength - text.value.length;
		remaining.textContent = count <= SHOW_REMAINING_BELOW ? `${count} left` : '';
	};
	const suggestName = () => {
		name.value = '';
		name.placeholder = randomName();
	};
	const keepSuggestedName = () => {
		if (!name.value.trim()) name.value = name.placeholder;
	};

	name.placeholder = randomName();
	shuffleButton.hidden = false;
	shuffleButton.addEventListener('click', suggestName);

	text.addEventListener('input', () => {
		showRemaining();
		const lastTyped = text.value.slice(-4);
		if (SHOUTING.test(lastTyped)) mouth.shout();
		else mouth.talk();
	});
	text.addEventListener('keydown', event => {
		if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) form.requestSubmit();
	});
	form.addEventListener('submit', () => {
		keepSuggestedName();
		submitButton.disabled = true;
	});
	addEventListener('pageshow', () => {
		submitButton.disabled = false;
		showRemaining();
	});
}
