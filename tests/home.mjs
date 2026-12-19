import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { preview } from 'astro';
import { chromium } from 'playwright';
import sharp from 'sharp';
import { Triangle, Vector3 } from 'three';
import { makeHouse } from '../src/house/index.ts';
import { breeze } from '../src/house/breeze.ts';
import { course, shoal } from '../src/house/carp.ts';
import { WIDTH } from '../src/house/model.ts';
import { monogramSvg } from '../src/house/monogram.ts';

// Two same-facing triangles on the same plane may share an edge, never
// an area. Otherwise the depth test can pick a different shadow as we turn.
function checkSurfaces(name, { positions, indices }) {
	const planes = new Map();
	const triangle = (i) => [0, 1, 2].map((j) => new Vector3().fromArray(positions, indices[i + j] * 3));
	const normal = new Vector3(),
		outward = new Vector3();
	// A separating edge of either triangle rules out overlap. Allow for
	// rounding at shared edges and repeated points at the poles of spheres.
	const separated = (a, b) =>
		a.some((p, i) => {
			outward
				.subVectors(a[(i + 1) % 3], p)
				.cross(normal)
				.normalize();
			const boundary = outward.dot(p) - 1e-6;
			return b.every((q) => outward.dot(q) >= boundary);
		});
	for (let i = 0; i < indices.length; i += 3) {
		const a = triangle(i);
		Triangle.getNormal(...a, normal);
		if (normal.lengthSq() === 0) continue;
		const plane = [...normal, normal.dot(a[0])].map((n) => Math.round(n * 1e5)).join();
		const peers = planes.get(plane);
		if (!peers) {
			planes.set(plane, [i]);
			continue;
		}
		for (const j of peers) {
			const b = triangle(j);
			if (!separated(a, b) && !separated(b, a)) {
				const where = a[0]
					.toArray()
					.map((n) => n.toFixed(3))
					.join(', ');
				assert.fail(`${name} has overlapping faces ${j / 3} and ${i / 3} near (${where})`);
			}
		}
		peers.push(i);
	}
}

// Measure an outer willow tip relative to the same breeze at rest.
function checkBreeze(model) {
	const pivot = { x: -0.55, y: 3.555 };
	const longest = model.stems.filter((s) => s.kind === 'willow').sort((a, b) => b.points.length - a.points.length)[0];
	const index = (longest.first + longest.points.length - 1) * 4 + 2;
	const { detailUV } = model.batches.get('house');
	const joints = new Set(detailUV.filter((n, i) => i % 2 === 0 && n < 0).map((n) => -n - 1));
	assert.equal(joints.size, model.jointCount, 'Unattached foliage joint');
	for (const joint of joints) assert(Number.isInteger(joint) && joint >= 0 && joint < model.jointCount);

	function orbit(fps, speed, pan = 0) {
		const rig = breeze(model, pivot),
			idle = breeze(model, pivot);
		const data = rig.texture.image.data;
		const sample = [];
		try {
			for (let i = 1; i <= fps * 3; i++) {
				const time = i / fps,
					yaw = time <= 0.4 ? speed / fps : 0;
				const bearing = 0.441 + Math.min(0.4, time) * speed;
				const active = rig.update(1 / fps, time, {
					yaw,
					pitch: 0,
					bearing,
					panX: 0,
					panZ: time <= 0.4 ? pan / fps : 0,
				});
				idle.update(1 / fps, time, { yaw: 0, pitch: 0, bearing, panX: 0, panZ: 0 });
				if (i === fps * 3) assert(!active, 'The leaves never settled');
				sample.push(data[index] - idle.texture.image.data[index]);
				if (i !== fps * 0.4) continue;
				for (const { first, points } of model.stems) {
					assert(
						data.subarray(first * 4, first * 4 + 3).every((x) => x === 0),
						'A stem detached from its root',
					);
					for (let j = 1; j < points.length; j++) {
						const k = 4 * (first + j);
						const rest = points[j].map((x, a) => x - points[j - 1][a]);
						const bent = rest.map((x, a) => x + data[k + a] - data[k - 4 + a]);
						assert(Math.abs(Math.hypot(...rest) - Math.hypot(...bent)) < 1e-5, 'A stem stretched');
					}
				}
			}
			assert(Math.abs(sample.at(-1)) < 0.01);
			return sample;
		} finally {
			rig.texture.dispose();
			idle.texture.dispose();
		}
	}
	assert(Math.min(...orbit(30, 0, 5)) < -0.12, 'A pan should move the leaves');
	const right = orbit(30, -4),
		left = orbit(30, 4);
	assert(Math.max(...left) > 0.5 && Math.min(...right) < -0.5, 'The willow should lag the turn');
	assert(Math.min(...left) < -0.1 && Math.max(...right) > 0.1, 'The willow should swing through rest after release');
	assert(Math.max(...orbit(30, 0.5)) < Math.max(...left) * 0.6, 'Speed should affect the swing');
	assert(Math.abs(Math.max(...orbit(120, 4)) - Math.max(...left)) < 0.04, 'Frame rate changed the swing');
}

// The UV layout depends on the authored geometry. Catch a missing bake before shipping.
const model = await makeHouse();
checkBreeze(model);
// A collapsed edge can leave an otherwise valid face with a zero normal.
for (const [name, batch] of model.batches) {
	assert(batch.positions.every(Number.isFinite), name + ' has a non-finite position');
	assert(batch.uv.every(Number.isFinite), name + ' has a non-finite light map coordinate');
	checkSurfaces(name, batch);
	for (let n = 0; n < batch.normals.length; n += 3) {
		const [x, y, z] = [batch.normals[n], batch.normals[n + 1], batch.normals[n + 2]];
		if (!(Math.abs(Math.hypot(x, y, z) - 127) < 1.1)) assert.fail(name + ' has a bad normal at vertex ' + n / 3);
	}
}
for (const [i, { phase }] of shoal.entries()) {
	assert(model.batches.has('carp' + i) && model.batches.has('fin' + i));
	for (let j = 0; j < 128; j++) {
		const { x, z, yaw } = course(phase + (Math.PI * 2 * j) / 128);
		for (const length of [-0.41, 0.26]) {
			const u = x + length * Math.cos(yaw),
				v = z - length * Math.sin(yaw);
			assert(u < 0.28 && u > -6.14 && v > 2.68 && v < 4.21, 'A fish crossed the bank or steps');
		}
	}
}
const atlas = await sharp('public/light.webp').metadata();
assert.equal(atlas.width, WIDTH);
assert.equal(atlas.height, model.height * 2, 'Rebake lighting with npm run bake:house');
assert.equal(readFileSync('public/favicon.svg', 'utf8'), monogramSvg(), 'Rebuild the Porch cat logo with npm run bake:house');

const server = await preview({ logLevel: 'error', server: { host: '127.0.0.1', port: 0 } });
const origin = `http://127.0.0.1:${server.port}`;
let browser;

// Exercise real multi-pointer input. A pinch must never produce a link click.
async function pinch(page, width, height) {
	const session = await page.context().newCDPSession(page);
	const fingers = (type, radius) =>
		session.send('Input.dispatchTouchEvent', {
			type,
			touchPoints: radius ? [-1, 1].map((sign, id) => ({ id, x: width / 2 + sign * radius, y: height / 2 })) : [],
		});
	await fingers('touchStart', 45);
	await fingers('touchMove', 80);
	await fingers('touchMove', 130);
	await fingers('touchEnd');
	await page.waitForSelector('body.zoomed:not(.turned)');
	await page.locator('#light').tap({ trial: true });
	await fingers('touchStart', 140);
	await fingers('touchMove', 35);
	await fingers('touchEnd');
	await page.waitForSelector('body:not(.zoomed):not(.turned)');
	assert.deepEqual(await page.evaluate(() => window.clicked), []);
	await session.detach();
}

// A final screenshot misses a one-frame jump. Check the very first frame
// that shows the lines again, with camera easing and CSS transitions enabled.
async function checkZoomGuides() {
	const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: 'no-preference' });
	page.setDefaultTimeout(8000);
	await page.goto(origin);
	await page.waitForSelector('body.live');
	await page.evaluate(() => document.fonts.ready);
	const guide = page.locator('.guide');
	const pins = () => guide.locator('circle').evaluateAll((dots) => dots.map((c) => [c.cx.baseVal.value, c.cy.baseVal.value]));
	const start = await pins();
	assert.equal(start.length, 4);
	await page.locator('#scene').press('ArrowLeft');
	await page.waitForFunction((x) => Math.abs(document.querySelector('.guide circle').cx.baseVal.value - x) > 5, start[0][0]);
	const hidden = await guide.evaluate((svg) => {
		document.getElementById('zoom').click();
		const style = getComputedStyle(svg);
		return style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0;
	});
	assert(hidden, 'Lines stayed visible after the labels moved into the toolbar');
	await page.keyboard.press('Escape');
	const first = await page.waitForFunction(() => {
		const svg = document.querySelector('.guide');
		const style = getComputedStyle(svg);
		if (style.display === 'none' || style.visibility === 'hidden' || !Number(style.opacity)) return false;
		return [...svg.querySelectorAll('circle')].map((c) => [c.cx.baseVal.value, c.cy.baseVal.value]);
	});
	for (const [i, [x, y]] of (await first.jsonValue()).entries()) {
		assert(Math.hypot(x - start[i][0], y - start[i][1]) < 1, 'A line reappeared at an old camera position');
	}
	await page.close();
	console.log('Passed guide positions during animated zoom and reset');
}

// The 402 x 660 viewport is the space left between Safari's two toolbars.
async function checkPortraitGuides() {
	const page = await browser.newPage({ isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
	await page.goto(origin);
	await page.waitForSelector('body.live');
	await page.evaluate(() => document.fonts.ready);
	for (const [width, height] of [[320, 548], [402, 660], [390, 844], [768, 1024]]) {
		await page.setViewportSize({ width, height });
		const layout = await page.evaluate(async () => {
			await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
			const controls = document.querySelector('.tools').getBoundingClientRect();
			const labels = ['blog', 'contact-open'].map((id) => {
				const rect = document.getElementById(id).getBoundingClientRect();
				const line = document.querySelector('[data-for="' + id + '"] path');
				const start = line.getPointAtLength(0);
				const end = line.getPointAtLength(line.getTotalLength());
				return { top: rect.top, rule: start.y, pin: end.y, gap: controls.top - rect.bottom };
			});
			return labels;
		});
		assert.equal(layout[0].top, layout[1].top);
		for (const { top, rule, pin, gap } of layout) {
			assert(Math.abs(rule - top) < 1 && pin < rule, 'A lower guide crossed its label at ' + width);
			assert(gap >= 8, 'The lower links crowded the camera controls at ' + width);
		}
	}
	await page.close();
	console.log('Passed portrait guide placement and camera control spacing');
}

// With motion enabled a normal phone tap ends faster than the desktop hover fade.
async function checkQuickTaps() {
	const page = await browser.newPage({
		viewport: { width: 402, height: 660 },
		isMobile: true,
		hasTouch: true,
		reducedMotion: 'no-preference',
	});
	page.setDefaultTimeout(8000);
	await page.goto(origin);
	await page.waitForSelector('body.live');
	await page.evaluate(() => {
		// Inspect the visual state at activation, before a link or dialog hides it.
		window.taps = [];
		document.addEventListener(
			'click',
			(event) => {
				const link = event.target.closest('#links > *');
				if (!link) return;
				event.preventDefault();
				event.stopPropagation();
				const line = document.querySelector(`[data-for="${link.id}"].active path:not(.keyline)`);
				window.taps.push([link.id, getComputedStyle(link).color, line && getComputedStyle(line).stroke]);
			},
			true,
		);
	});
	const ids = ['ipa-copy', 'github', 'blog', 'contact-open'];
	const pin = (id) =>
		page.locator(`[data-for="${id}"] circle`).evaluate((c) => ({ x: c.cx.baseVal.value, y: c.cy.baseVal.value }));
	for (const id of ids) await page.locator('#' + id).tap();
	for (const id of ids) {
		const { x, y } = await pin(id);
		await page.touchscreen.tap(x, y);
	}
	await page.waitForSelector('#links .active', { state: 'detached' });
	const red = 'rgb(189, 53, 28)';
	assert.deepEqual(await page.evaluate(() => window.taps), [...ids, ...ids].map((id) => [id, red, red]));

	const session = await page.context().newCDPSession(page);
	const touch = (type, ...touchPoints) => session.send('Input.dispatchTouchEvent', { type, touchPoints });
	const book = await pin('blog');
	await touch('touchStart', book);
	assert.equal(await page.locator('#blog.active').count(), 1);
	await touch('touchCancel');
	assert.equal(await page.locator('.guide .active').count(), 0);
	await touch('touchStart', book);
	await touch('touchMove', { x: book.x + 50, y: book.y });
	await page.waitForSelector('#scene.dragging');
	assert.equal(await page.locator('#links .active').count(), 0);
	await touch('touchEnd');
	assert.equal(await page.evaluate(() => window.taps.length), ids.length * 2);
	await session.detach();

	await page.locator('#zoom').tap();
	await page.waitForSelector('body.zoomed');
	await page.locator('#blog').tap();
	assert.deepEqual(await page.evaluate(() => window.taps.at(-1).slice(0, 2)), ['blog', red]);
	await page.close();
	console.log('Passed quick taps on labels, objects and toolbar, touch cancellation and drag');
}

// Measure the requests on the critical path instead of using a machine-dependent
// time limit. A warmed round trip, including browser history, needs no HTML or CSS.
async function checkPreparedRoutes() {
	const page = await browser.newPage({ viewport: { width: 402, height: 660 }, isMobile: true, hasTouch: true });
	page.setDefaultTimeout(8000);
	const requests = [];
	page.on('request', (request) => {
		const path = new URL(request.url()).pathname;
		if (path === '/' || path === '/blog/' || request.resourceType() === 'stylesheet') requests.push(path);
	});
	const prepared = page.waitForResponse(origin + '/blog/');
	await page.goto(origin);
	await (await prepared).finished();
	await page.waitForSelector('body.live');
	assert.deepEqual(requests, ['/', '/blog/']);
	const scene = await page.locator('#scene').elementHandle();
	const settled = (selector) => page.waitForSelector('html:not([data-astro-transition]) ' + selector);
	await page.locator('#blog').tap();
	await settled('body.listing');
	await page.locator('.back').tap();
	await settled('body.live');
	await page.goBack();
	await settled('body.listing');
	await page.locator('.signature').tap();
	await settled('body.live');
	assert.deepEqual(requests, ['/', '/blog/'], 'A page swap fetched HTML or CSS again');
	assert(await scene.evaluate((el) => el === document.getElementById('scene')));

	// A failed background fetch must not poison subsequent navigation.
	await page.route(origin + '/', (route) => route.fulfill({ status: 503, body: 'Try again' }), { times: 1 });
	const failed = page.waitForResponse(origin + '/');
	await page.goto(origin + '/blog/');
	assert.equal((await failed).status(), 503);
	await page.locator('.back').tap();
	await settled('body.live');
	assert.equal(page.url(), origin + '/');
	await page.close();
	console.log('Passed prepared page swaps, history and recovery from a failed preload');
}

// Detect a blank buffer in ResizeObserver's paint, not just at the end of the drag.
async function checkContinuity() {
	const page = await browser.newPage({ viewport: { width: 1200, height: 780 }, reducedMotion: 'reduce' });
	page.setDefaultTimeout(10000);
	const errors = [];
	page.on('pageerror', (error) => errors.push(error.message));
	await page.goto(origin);
	await page.waitForSelector('body.live');
	const samples = await page.evaluate(async () => {
		const scene = document.querySelector('#scene');
		const sample = document.createElement('canvas');
		sample.width = sample.height = 16;
		const ctx = sample.getContext('2d', { willReadFrequently: true });
		const frames = [];
		let width = scene.width;
		const observer = new ResizeObserver(() => {
			if (width === scene.width) return;
			width = scene.width;
			ctx.clearRect(0, 0, 16, 16);
			ctx.drawImage(scene, 0, 0, 16, 16);
			frames.push(ctx.getImageData(0, 0, 16, 16).data.some((channel) => channel > 0));
		});
		observer.observe(scene);
		for (const w of ['97%', '94%', '89%', '93%', '98%', '']) {
			scene.style.width = w;
			await new Promise(requestAnimationFrame);
		}
		await new Promise(requestAnimationFrame);
		observer.disconnect();
		return frames;
	});
	assert(samples.length >= 5 && samples.every(Boolean), 'WebGL cleared a frame while resizing');

	const drag = async (button = 'left') => {
		await page.mouse.move(510, 360);
		await page.mouse.down({ button });
		await page.mouse.move(615, 395, { steps: 5 });
		await page.mouse.up({ button });
	};
	await page.locator('#zoom').click();
	await page.waitForSelector('body.zoomed');
	await drag('right');
	await page.keyboard.down('Shift');
	await drag();
	await page.keyboard.up('Shift');
	await page.locator('#pan').click();
	await drag();
	assert.equal(await page.locator('body.turned').count(), 0, 'Panning rotated the house');
	await page.locator('#pan').click();
	await drag();
	await page.waitForSelector('body.turned.zoomed');
	await page.locator('#light').click();
	await page.locator('#menu').click();
	assert(await page.locator('#links').isHidden());
	await page.reload();
	await page.waitForSelector('body.live.turned.zoomed.night');
	assert(await page.locator('#links').isHidden());
	await page.getByRole('button', { name: 'Show links' }).click();

	const scene = await page.locator('#scene').elementHandle();
	await page.locator('#blog').click();
	await page.waitForSelector('body.listing.night .landscape');
	await page.locator('#light').click();
	await page.locator('.back').click();
	await page.waitForSelector('body.live.turned.zoomed:not(.night)');
	assert(await scene.evaluate((el) => el === document.getElementById('scene')), 'Leaving the blog replaced the canvas');

	// Let the model finish restoring while the reader is already on the blog.
	const { promise: loading, resolve: finish } = Promise.withResolvers();
	await page.route('**/light.webp*', async (route) => {
		await loading;
		await route.continue();
	});
	await page.locator('#pan').click();
	await page.reload({ waitUntil: 'domcontentloaded' });
	await page.waitForSelector('body.zoomed #saved-view');
	const restoring = await page.locator('#scene').elementHandle();
	await page.locator('#blog').click();
	await page.waitForSelector('body.listing');
	finish();
	await page.waitForFunction((canvas) => canvas.tabIndex === 0, restoring);
	assert.equal(await page.locator('body.turned, body.zoomed').count(), 0);
	await page.locator('.back').click();
	await page.waitForSelector('body.live.turned.zoomed #scene.pan-mode');
	await page.getByRole('button', { name: 'Zoom out' }).click();
	await page.waitForSelector('body.live.turned:not(.zoomed)');
	await page.keyboard.press('Escape');
	await page.waitForSelector('body.live:not(.zoomed):not(.turned)');
	assert.deepEqual(errors, []);
	await page.close();
	console.log('Passed resize frames, orbit, pan, reload, night mode and round trip through the blog');
}

async function checkLight(page, touch) {
	const light = page.getByRole('switch', { name: 'Night mode' });
	const checked = () => light.getAttribute('aria-checked');
	assert.equal(await checked(), 'false');
	const { x, y, width, height } = await light.boundingBox();
	assert(width >= 44 && height >= 44);
	const at = (fraction) => ({ x: x + width * fraction, y: y + height / 2 });
	if (touch) {
		const session = await page.context().newCDPSession(page);
		const slide = (type, fraction) =>
			session.send('Input.dispatchTouchEvent', {
				type,
				touchPoints: fraction === undefined ? [] : [at(fraction)],
			});
		// A canceled gesture restores day, even after crossing the midpoint.
		await slide('touchStart', 0.22);
		await slide('touchMove', 0.8);
		await page.waitForSelector('body.scrubbing.night');
		await slide('touchCancel');
		await page.waitForSelector('body:not(.scrubbing):not(.night)');
		await session.detach();
		assert.equal(await checked(), 'false');
		await light.tap();
	} else {
		// A preview moves the scene without announcing a committed selection.
		const move = (fraction) => page.mouse.move(at(fraction).x, at(fraction).y);
		await move(0.22);
		await page.mouse.down();
		await move(0.5);
		const halfway = await page.evaluate(() => Number(getComputedStyle(document.body).getPropertyValue('--dusk')));
		assert(Math.abs(halfway - 0.5) < 0.04);
		assert.equal(await checked(), 'false');
		await move(0.8);
		await page.mouse.up();
		assert.equal(await checked(), 'true');
		await light.press('ArrowLeft');
		assert.equal(await checked(), 'false');
		await light.press('ArrowRight');
		assert.equal(await checked(), 'true');
		await light.press('Space');
		assert.equal(await checked(), 'false');
		await light.click();
	}
	await page.waitForSelector('body.night:not(.scrubbing)');
	assert.equal(await checked(), 'true');
}

async function check(width, height, live) {
	const touch = width < 600;
	const page = await browser.newPage({
		viewport: { width, height },
		isMobile: touch,
		hasTouch: touch,
		reducedMotion: 'reduce',
	});
	page.setDefaultTimeout(10000);
	const errors = [];
	const posts = [];
	let widgets = 0;
	page.on('pageerror', (error) => errors.push(error.message));
	page.on('console', (msg) => {
		if (msg.type() === 'error') errors.push(msg.text());
	});
	await page.route('**/*', async (route) => {
		const request = route.request();
		const url = new URL(request.url());
		if (url.origin === origin && request.method() === 'GET') return route.continue();
		if (url.origin === 'https://challenges.cloudflare.com' && url.pathname.endsWith('/api.js')) {
			widgets++;
			return route.fulfill({
				contentType: 'application/javascript',
				body: `
				const response = document.createElement('input');
				response.type = 'hidden';
				response.name = 'cf-turnstile-response';
				response.value = 'local-test';
				document.querySelector('.cf-turnstile').append(response);
				window.turnstile = { reset() {} };
			`,
			});
		}
		if (url.origin === 'https://contact.shen.id') {
			const headers = {
				'access-control-allow-origin': origin,
				'access-control-allow-methods': 'POST, OPTIONS',
				'access-control-allow-headers': 'content-type',
			};
			if (request.method() === 'OPTIONS') return route.fulfill({ headers, status: 204 });
			posts.push(request.postDataJSON());
			return route.fulfill({
				headers,
				json: posts.length > 1 ? { success: true } : { success: false, error: 'Delivery failed' },
			});
		}
		errors.push('Unexpected request to ' + url.origin);
		await route.abort();
	});
	await page.addInitScript((enabled) => {
		if (!enabled) {
			const get = HTMLCanvasElement.prototype.getContext;
			HTMLCanvasElement.prototype.getContext = function (type, ...args) {
				return type === 'webgl2' ? null : get.call(this, type, ...args);
			};
		}
		window.clicked = [];
		Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (text) => window.clicked.push(text) } });
		document.addEventListener(
			'click',
			(e) => {
				const link = e.target.closest('a');
				if (link) {
					e.preventDefault();
					window.clicked.push(link.href);
				}
			},
			true,
		);
	}, live);
	await page.goto(origin);
	await page.evaluate(() => document.fonts.ready);
	if (live) await page.waitForSelector('body.live');
	else {
		await page.waitForSelector('#light:visible');
		assert(await page.locator('#poster').isVisible());
		assert(
			await page.locator('#poster').evaluate((img) => img.naturalWidth > 0 && img.currentSrc.endsWith('/house.webp')),
		);
		assert.equal(await page.locator('#zoom').isVisible(), false);
	}
	assert.equal(await page.title(), 'Jay Shen');
	assert.equal(await page.locator('h1 .porch-cat .eyes').count(), 2);
	assert.equal(await page.locator('.hint').count(), 0);
	assert.equal(await page.locator('#github').getAttribute('target'), '_blank');
	assert.equal(await page.locator('#blog').getAttribute('href'), '/blog/');
	assert(
		await page.evaluate(
			() => document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight,
		),
	);
	for (const button of await page.locator('nav > *').all()) {
		const box = await button.boundingBox();
		assert(box && box.x >= 0 && box.y >= 0 && box.x + box.width <= width && box.y + box.height <= height);
		assert(box.width >= 44 && box.height >= 44);
		await button.click({ trial: true });
	}
	const pin = (id) =>
		page.locator(`[data-for="${id}"] circle`).evaluate((c) => [c.cx.baseVal.value, c.cy.baseVal.value]);
	const hit = async (id) => {
		const [x, y] = await pin(id);
		if (touch) await page.touchscreen.tap(x, y);
		else await page.mouse.click(x, y);
	};
	if (live) {
		const initial = await pin('github');
		const scene = page.locator('#scene');
		await scene.focus();
		await page.keyboard.press('ArrowLeft');
		await page.waitForSelector('.turned');
		await page.waitForFunction(
			(x) => document.querySelector('[data-for=github] circle').cx.baseVal.value !== x,
			initial[0],
		);
		assert.notDeepEqual(await pin('github'), initial);
		await page.keyboard.press('Home');
		await page.waitForSelector('body:not(.turned)');
		await page.waitForFunction(
			(x) => document.querySelector('[data-for=github] circle').cx.baseVal.value === x,
			initial[0],
		);
		// A drag starting on an object is still a drag, even if it ends over another link.
		await page.mouse.move(...initial);
		await page.mouse.down();
		await page.mouse.move(width * 0.14, height * 0.55, { steps: 3 });
		await page.mouse.up();
		await page.waitForSelector('body.turned');
		assert.deepEqual(await page.evaluate(() => window.clicked), []);
		await page.locator('#reset').click();
		await page.locator('#zoom').click();
		await page.waitForSelector('body.zoomed');
		await page.keyboard.press('Escape');
		await page.waitForSelector('body:not(.zoomed)');
		assert.equal(await page.locator('#motion').getAttribute('aria-label'), 'Play animation');
		if (touch) await pinch(page, width, height);
	}
	await checkLight(page, touch);
	await hit('blog');
	await hit('github');
	await hit('ipa-copy');
	await page.waitForSelector('#ipa-copy.copied');
	assert.deepEqual(await page.evaluate(() => window.clicked), [
		origin + '/blog/',
		'https://github.com/6a6179',
		'https://shen.id/repo.json',
	]);
	assert.equal(widgets, 0);
	await hit('contact-open');
	await page.waitForSelector('dialog[open]');
	await page.waitForSelector('[name=cf-turnstile-response]', { state: 'attached' });
	const name = page.locator('input[name="name"]');
	assert(await name.evaluate((input) => input === document.activeElement));
	const data = { name: 'Local Test', email: 'test@example.invalid', message: 'No email sent' };
	for (const [key, value] of Object.entries(data)) await page.locator(`[name="${key}"]`).fill(value);
	await page.locator('form [type=submit]').click();
	await page.waitForFunction(() => document.querySelector('#form-status').textContent.includes('failed'));
	assert.equal(await name.inputValue(), data.name);
	await page.locator('form [type=submit]').click();
	await page.waitForFunction(() => document.querySelector('#form-status').textContent === 'Sent.');
	assert.equal(await name.inputValue(), '');
	assert.equal(posts.length, 2);
	assert.deepEqual(posts[1], { ...data, token: 'local-test' });
	await page.keyboard.press('Escape');
	await page.waitForSelector('dialog', { state: 'hidden' });
	await page.waitForFunction(() => document.activeElement.id === 'contact-open');
	assert.equal(widgets, 1);
	if (live && touch) {
		await page.locator('#zoom').tap();
		await page.locator('#scene').evaluate((canvas) => {
			canvas.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext();
		});
		await page.waitForSelector('body.night:not(.live):not(.zoomed)');
		assert(await page.locator('#poster').isVisible());
		assert(
			await page.locator('#poster').evaluate(async (img) => {
				await img.decode();
				return img.currentSrc.endsWith('/night.webp');
			}),
		);
		await hit('ipa-copy');
		await page.waitForFunction(() => window.clicked.length === 4);
	}
	assert.deepEqual(errors, []);
	await page.close();
	console.log(`Passed ${width} × ${height} with ${live ? 'WebGL' : 'the still fallback'}`);
}

try {
	browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
	await check(1280, 800, true);
	await check(390, 844, true);
	await checkZoomGuides();
	await checkPortraitGuides();
	await checkQuickTaps();
	await checkPreparedRoutes();
	await checkContinuity();
	await check(1280, 800, false);
	// Simulate a cache serving the previous model's texture dimensions.
	const stale = await browser.newPage({ reducedMotion: 'reduce' });
	await stale.route('**/light.webp*', (route) => route.fulfill({ path: 'public/house-small.webp' }));
	const fallback = stale.waitForEvent('console', {
		predicate: (message) => message.text().includes('Using the still view'),
		timeout: 8000,
	});
	await stale.goto(origin);
	await fallback;
	assert(await stale.locator('#poster').isVisible());
	assert.equal(await stale.locator('body.live').count(), 0);
	await stale.close();
	console.log('Passed with a mismatched lighting texture');

	const basic = await browser.newPage({ javaScriptEnabled: false });
	await basic.goto(origin);
	assert(await basic.locator('#poster').isVisible());
	assert.equal(await basic.locator('button:visible').count(), 0);
	assert.equal(await basic.locator('#ipa-source').getAttribute('href'), 'https://shen.id/repo.json');
	await basic.locator('#ipa-source').click({ trial: true });
	await basic.locator('#github').click({ trial: true });
	await basic.locator('#blog').click();
	await basic.waitForURL(origin + '/blog/');
	assert.equal(await basic.locator('h1').innerText(), 'Blog');
	await basic.close();
	console.log('Passed with JavaScript disabled');
} finally {
	await browser?.close();
	await server.stop();
}
