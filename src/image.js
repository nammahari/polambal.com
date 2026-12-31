const fileName = id => `${id}.png`;

export async function loadShareImage(env, origin, id) {
	const saved = await env.CARDS.get(fileName(id));
	return saved ? saved.body : drawShareImage(env, origin, id);
}

export async function drawShareImage(env, origin, id) {
	const res = await env.BROWSER.quickAction('screenshot', {
		url: `${origin}/p/${id}/card`,
		viewport: { width: 1200, height: 630 },
		gotoOptions: { waitUntil: 'networkidle0', timeout: 15000 },
	});
	if (!res.ok) throw new Error(`screenshot failed: ${res.status} ${(await res.text()).slice(0, 200)}`);

	const image = await res.arrayBuffer();
	await env.CARDS.put(fileName(id), image, { httpMetadata: { contentType: 'image/png' } });
	return image;
}
