const TALKING = 'M14 27Q20 20 26 27Q20 36 14 27Z';
const SHOUTING = 'M10 26Q20 15 30 26Q20 45 10 26Z';
const CLOSE_MOUTH_MS = 130;

const EYE_REACH = { x: 4, y: 3.5 };
const MOUTH_REACH = { x: 2.2, y: 1.8 };
const FULL_TURN_DISTANCE = 60;

const BLINK = { scale: ['1 1', '1 .1', '1 1'] };
const RIPPLE = { scale: ['1 1', '1 -1', '1 1', '1 -1', '1 1'] };
const MIN_BLINK_GAP_MS = 2500;
const MAX_BLINK_GAP_MS = 6500;

const prefersStillness = matchMedia('(prefers-reduced-motion: reduce)').matches;

export function createTalkingMouth(mouth) {
	const closedShape = mouth.getAttribute('d');
	let closing;

	const close = () => {
		mouth.setAttribute('d', closedShape);
		mouth.classList.remove('open');
	};
	const open = shape => {
		if (prefersStillness) return;
		mouth.setAttribute('d', shape);
		mouth.classList.add('open');
		clearTimeout(closing);
		closing = setTimeout(close, CLOSE_MOUTH_MS);
	};
	return { talk: () => open(TALKING), shout: () => open(SHOUTING) };
}

export function animateLogos(faces) {
	if (prefersStillness) return;
	followPointer(faces);
	blinkNowAndThen(faces);
	for (const face of faces) {
		const touchArea = face.closest('a') ?? face;
		touchArea.addEventListener('pointerenter', () => ripple(face));
		touchArea.addEventListener('pointerdown', () => ripple(face));
	}
}

function followPointer(faces) {
	let pointer;
	let isFramePending = false;

	const update = () => {
		isFramePending = false;
		const directions = Array.from(faces, face => directionTo(pointer, face.getBoundingClientRect()));
		faces.forEach((face, index) => lookTowards(face, directions[index]));
	};
	const track = event => {
		pointer = { x: event.clientX, y: event.clientY };
		if (isFramePending) return;
		isFramePending = true;
		requestAnimationFrame(update);
	};
	addEventListener('pointermove', track, { passive: true });
	addEventListener('pointerdown', track, { passive: true });
}

function directionTo(pointer, box) {
	const x = pointer.x - (box.x + box.width / 2);
	const y = pointer.y - (box.y + box.height / 2);
	const distance = Math.max(Math.hypot(x, y), box.width / 2, FULL_TURN_DISTANCE);
	return { x: x / distance, y: y / distance };
}

function lookTowards(face, direction) {
	const shift = reach => `translate(${direction.x * reach.x}px, ${direction.y * reach.y}px)`;
	for (const eye of face.querySelectorAll('.eye')) eye.style.transform = shift(EYE_REACH);
	face.querySelector('.mouth').style.transform = shift(MOUTH_REACH);
}

function blinkNowAndThen(faces) {
	const gap = MIN_BLINK_GAP_MS + Math.random() * (MAX_BLINK_GAP_MS - MIN_BLINK_GAP_MS);
	setTimeout(() => {
		if (!document.hidden) faces.forEach(blink);
		blinkNowAndThen(faces);
	}, gap);
}

function blink(face) {
	for (const eye of face.querySelectorAll('.eye')) eye.animate(BLINK, { duration: 170, easing: 'ease-in-out' });
}

function ripple(face) {
	const mouth = face.querySelector('.mouth');
	const isRippling = mouth.getAnimations().some(animation => animation.id === 'ripple');
	if (isRippling) return;
	blink(face);
	mouth.animate(RIPPLE, { id: 'ripple', duration: 640, easing: 'ease-in-out' });
}
