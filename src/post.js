import { randomName } from '../public/names.js';

export const MAX_TEXT = 3000;
export const MAX_NAME = 30;
export const HONEYPOT_FIELD = 'website';

export const DEFAULT_REACTION = '👍';
export const MORE_REACTIONS = ['❤️', '😂', '🤗', '👏', '🙌', '🔥', '🎉', '💪', '🙏', '🤝', '😍', '🌻'];
export const REACTIONS = [DEFAULT_REACTION, ...MORE_REACTIONS];

const CONTROL_AND_DIRECTION_CHARACTERS = /[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g;
const PHONE_NUMBER = /(?:\d[\s().-]{0,2}){10,}/;
const LETTER_NUMBER_OR_EMOJI = /[\p{L}\p{N}\p{Extended_Pictographic}]/u;
const TAMIL_LETTERS = /[\u0b80-\u0bff]/g;
const EXTRA_WIDTH_PER_TAMIL_LETTER = 0.5;

const TILE_SIZES = [[60, 'loud'], [200, 'wide'], [320, 'tall'], [Infinity, 'large']];
const CARD_SIZES = [[14, 'xxl'], [45, 'xl'], [110, 'l'], [220, 'm'], [Infinity, 's']];

export function cleanPost(form) {
	const field = name => String(form.get(name) ?? '');
	return {
		text: field('text')
			.replace(/\r\n?/g, '\n')
			.replace(CONTROL_AND_DIRECTION_CHARACTERS, ' ')
			.replace(/\n{3,}/g, '\n\n')
			.trim(),
		name: oneLine(field('name').replace(CONTROL_AND_DIRECTION_CHARACTERS, ' ')).trim() || randomName(),
	};
}

export function problem({ text, name }) {
	if (!LETTER_NUMBER_OR_EMOJI.test(text)) return 'Say something first.';
	if (text.length > MAX_TEXT) return `That’s ${(text.length - MAX_TEXT).toLocaleString('en-IN')} characters too long. Trim it a little.`;
	if (name.length > MAX_NAME) return `Keep the name under ${MAX_NAME} characters.`;
	if (PHONE_NUMBER.test(text) || PHONE_NUMBER.test(name)) return 'That looks like a phone number. Take it out and post again.';
	return '';
}

export const oneLine = text => text.replace(/\s+/g, ' ');

export function shorten(text, maxLength) {
	const characters = Array.from(oneLine(text));
	if (characters.length <= maxLength) return characters.join('');
	return `${characters.slice(0, maxLength - 1).join('').trimEnd()}…`;
}

export const isTamil = text => countTamilLetters(text) > text.length / 3;

export const tileSize = text => sizeFor(text, TILE_SIZES);

export const cardSize = text => sizeFor(text, CARD_SIZES);

function sizeFor(text, sizes) {
	const width = oneLine(text).length + countTamilLetters(text) * EXTRA_WIDTH_PER_TAMIL_LETTER;
	const [, size] = sizes.find(([maxWidth]) => width <= maxWidth);
	return size;
}

const countTamilLetters = text => text.match(TAMIL_LETTERS)?.length ?? 0;
