import assert from 'node:assert/strict';
import test from 'node:test';
import { cardSize, cleanPost, problem, shorten, tileSize } from '../src/post.js';

const post = fields => cleanPost(new Map(Object.entries(fields)));

test('cleans what people type', () => {
	const cleaned = post({ text: '  hello\r\n\r\n\r\n\r\nthere\u202e\u0000  ', name: '  Burnt \n Dosa ' });
	assert.deepEqual(cleaned, { text: 'hello\n\nthere', name: 'Burnt Dosa' });
});

test('gives everyone a name', () => assert.match(post({ text: 'hi', name: '  ' }).name, /^\S+ \S/));

test('keeps joiners that Tamil and emoji need', () => assert.equal(post({ text: 'க்‌ஷ 👨‍👩‍👧' }).text, 'க்‌ஷ 👨‍👩‍👧'));

test('says what is wrong', () => {
	const problemWith = (text, name = 'A') => problem({ text, name });
	assert.equal(problemWith('No.'), '');
	assert.equal(problemWith('😡'), '');
	assert.equal(problemWith('புலம்பல்'), '');
	assert.equal(problemWith('x'.repeat(3000)), '');
	assert.match(problemWith('x'.repeat(3001)), /1 characters too long/);
	assert.match(problemWith(''), /Say something/);
	assert.match(problemWith('...\u200d'), /Say something/);
	assert.match(problemWith('hi', 'x'.repeat(31)), /name/);
	assert.match(problemWith('call +91 98765 43210 now'), /phone/);
	assert.equal(problemWith('I waited from 2019 to 2026, paid 1,20,000 rupees'), '');
});

test('shortens without cutting an emoji in half', () => assert.equal(shorten('😡😡😡😡', 3), '😡😡…'));

test('sizes follow length', () => {
	assert.equal(tileSize('Monday.'), 'loud');
	assert.equal(tileSize('x'.repeat(3000)), 'large');
	assert.equal(cardSize('Monday.'), 'xxl');
	assert.equal(cardSize('x'.repeat(46)), 'l');
});
