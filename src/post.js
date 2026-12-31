import { randomName } from '../public/names.js';

export const MAX_TEXT = 3000, MAX_NAME = 30;

// Controls and direction overrides can break the page around them. Joiners stay, Tamil and emoji need them.
const UNSAFE = /[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g;
const PHONE = /(?:\d[\s().-]{0,2}){10,}/;

export function cleanPost(form) {
	const field = name => String(form.get(name) ?? '');
	return {
		text: field('text').replace(/\r\n?/g, '\n').replace(UNSAFE, ' ').replace(/\n{3,}/g, '\n\n').trim(),
		name: field('name').replace(/\n/g, ' ').replace(UNSAFE, ' ').replace(/\s+/g, ' ').trim() || randomName(),
	};
}

export function problem({ text, name }) {
	if (!/[\p{L}\p{N}\p{Extended_Pictographic}]/u.test(text)) return 'Say something first.';
	if (text.length > MAX_TEXT) return `That’s ${(text.length - MAX_TEXT).toLocaleString('en-IN')} characters too long. Trim it a little.`;
	if (name.length > MAX_NAME) return `Keep the name under ${MAX_NAME} characters.`;
	if (PHONE.test(text) || PHONE.test(name)) return 'That looks like a phone number. Take it out and post again.';
	return '';
}

// One emoji exactly, or nothing. Some keyboards leave off the mark that asks for the colour version.
export function oneEmoji(s) {
	return [s, `${s}\ufe0f`].find(e => /^\p{RGI_Emoji}$/v.test(e)) ?? '';
}

export const oneLine = text => text.replace(/\s+/g, ' ');

export function shorten(text, max) {
	const chars = Array.from(oneLine(text));
	return chars.length > max ? chars.slice(0, max - 1).join('').trimEnd() + '…' : chars.join('');
}

const TAMIL = /[\u0b80-\u0bff]/g;

export const isTamil = text => (text.match(TAMIL)?.length ?? 0) > text.length / 3;

// Tamil letters run wider than Latin ones, so they count for more.
const room = text => oneLine(text).length + (text.match(TAMIL)?.length ?? 0) * 0.5;

// Short posts shout, long ones get room.
export function tileSize(text) {
	const n = room(text);
	return n <= 60 ? 'loud' : n <= 200 ? 'wide' : n <= 320 ? 'tall' : 'large';
}

export function cardSize(text) {
	const n = room(text);
	return n <= 14 ? 'xxl' : n <= 45 ? 'xl' : n <= 110 ? 'l' : n <= 220 ? 'm' : 's';
}
