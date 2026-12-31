import assert from 'node:assert/strict';
import test from 'node:test';
import { cardSize, cleanPost, oneEmoji, problem, shorten, tileSize } from '../src/post.js';

const post = fields => cleanPost(new Map(Object.entries(fields)));

test('cleans what people type', () => {
	const p = post({ text: '  hello\r\n\r\n\r\n\r\nthere\u202e\u0000  ', name: '  Burnt \n Dosa ' });
	assert.deepEqual(p, { text: 'hello\n\nthere', name: 'Burnt Dosa' });
});

test('gives everyone a name', () => assert.match(post({ text: 'hi', name: '  ' }).name, /^\S+ \S/));

test('keeps joiners that Tamil and emoji need', () => assert.equal(post({ text: 'க்‌ஷ 👨‍👩‍👧' }).text, 'க்‌ஷ 👨‍👩‍👧'));

test('says what is wrong', () => {
	const wrong = (text, name = 'A') => problem({ text, name });
	assert.equal(wrong('No.'), '');
	assert.equal(wrong('😡'), '');
	assert.equal(wrong('புலம்பல்'), '');
	assert.equal(wrong('x'.repeat(3000)), '');
	assert.match(wrong('x'.repeat(3001)), /1 characters too long/);
	assert.match(wrong(''), /Say something/);
	assert.match(wrong('...\u200d'), /Say something/);
	assert.match(wrong('hi', 'x'.repeat(31)), /name/);
	assert.match(wrong('call +91 98765 43210 now'), /phone/);
	assert.equal(wrong('I waited from 2019 to 2026, paid 1,20,000 rupees'), '');
});

test('shortens without cutting an emoji in half', () => assert.equal(shorten('😡😡😡😡', 3), '😡😡…'));

test('takes one emoji and nothing else', () => {
	for (const e of ['👍', '👎', '👨‍👩‍👧', '🇮🇳', '👍🏽', '❤️']) assert.equal(oneEmoji(e), e);
	assert.equal(oneEmoji('❤'), '❤️');
	for (const s of ['', 'a', '7', '👍👍', '<b>', '👍 ']) assert.equal(oneEmoji(s), '');
});

test('sizes follow length', () => {
	assert.equal(tileSize('Monday.'), 'loud');
	assert.equal(tileSize('x'.repeat(3000)), 'large');
	assert.equal(cardSize('Monday.'), 'xxl');
	assert.equal(cardSize('x'.repeat(46)), 'l');
});
