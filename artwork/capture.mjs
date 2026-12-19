// Capture the actual Three.js view at a fixed orthographic scale. This runs only
// when editing the artwork, never during a Cloudflare Pages build.
import { mkdirSync } from 'node:fs';
import { preview } from 'astro';
import { chromium } from 'playwright';
import sharp from 'sharp';

const server = await preview({ logLevel: 'error', server: { host: '127.0.0.1', port: 0 } });
const url = `http://127.0.0.1:${server.port}/`;
let browser;
try {
	browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
	const page = await browser.newPage({ reducedMotion: 'reduce', viewport: { width: 1200, height: 630 } });
	await page.goto(url);
	await page.waitForSelector('body.live');
	await page.evaluate(() => document.fonts.ready);
	const still = await page.addStyleTag({
		content: `
		body, body.night { background: transparent; --center: 50%; --unit: 100px; }
		body::before, body::after, .mast, footer, nav, .guide { display: none; }
	`,
	});
	await page.setViewportSize({ width: 2400, height: 1400 });
	const settle = () =>
		page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
	await settle();
	for (const name of ['house', 'night']) {
		if (name === 'night') {
			await page.locator('#light').evaluate((el) => el.click());
			await settle();
		}
		const pixels = await page.screenshot({ omitBackground: true });
		await sharp(pixels).webp({ quality: 89, effort: 5 }).toFile(`public/${name}.webp`);
		if (name === 'house') {
			await sharp(pixels).resize(1440).webp({ quality: 88, effort: 5 }).toFile('public/house-small.webp');
		}
	}

	await still.evaluate((el) => el.remove());
	await page.locator('#light').evaluate((el) => {
		el.click();
		el.hidden = true;
	});
	const share = await page.addStyleTag({
		content: `
		footer, nav, .guide { display: none; }
		body { --unit: 51px; --center: 50%; }
		#poster { left: 67.5%; }
		.mast { inset: 0 auto 0 6%; }
		h1 { font-size: 89px; flex-direction: column; gap: .34em; align-items: flex-start; }
		h1 .porch-cat { width: .96em; height: .96em; }
		h1::after { content: 'shen.id'; margin-top: -13px; font: 500 25px var(--mono); letter-spacing: -.04em; }
	`,
	});
	await page.setViewportSize({ width: 1200, height: 630 });
	await settle();
	await page.screenshot({ path: 'public/share.jpg', quality: 94 });

	// Keep both exposures of the post thumbnail aligned as the light changes.
	// Frame the reading nook from the willow side with the regular camera.
	await share.evaluate((el) => el.remove());
	const width = 800, height = 560;
	const angle = 0.213, pitch = 0.256;
	const scale = width / 4.83;
	const x = -3.147 + 0.55, y = 1.536 - 3.555, z = 1.54;
	const left = width / 2 - scale * (x * Math.cos(angle) - z * Math.sin(angle));
	const top = height / 2 + scale * (y * Math.cos(pitch) - (x * Math.sin(angle) + z * Math.cos(angle)) * Math.sin(pitch));
	await page.addStyleTag({
		content: `
		.mast, footer, nav, .guide, body::after { display: none; }
		body { --unit: ${scale}px; --center: ${top}px; }
		#poster { left: ${left}px; }
		`,
	});
	await page.setViewportSize({ width, height });
	await settle();
	await page.mouse.move(width / 2, height / 2);
	await page.mouse.down();
	await page.mouse.move(width / 2 + (0.441 - angle) * width / 5.55, height / 2 + (pitch - 0.293) / 0.005);
	await page.mouse.up();
	await page.mouse.move(0, 0);
	mkdirSync('public/covers', { recursive: true });
	for (const suffix of ['', '-night']) {
		if (suffix) await page.locator('#light').evaluate((el) => el.click());
		await settle();
		await sharp(await page.screenshot()).resize(360).webp({ quality: 86, effort: 5 })
			.toFile(`public/covers/lamplight${suffix}.webp`);
	}
} finally {
	await browser?.close();
	await server.stop();
}
