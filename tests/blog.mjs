import assert from 'node:assert/strict';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { build, preview } from 'astro';
import { chromium } from 'playwright';

// An isolated Astro project with its own content cache, source files and output.
mkdirSync('output', { recursive: true });
const root = mkdtempSync(resolve('output/check-blog-'));
const source = join(root, 'src/content/blog');
const output = (file) => readFileSync(join(root, 'dist', file), 'utf8');
const options = { root, logLevel: 'error' };
let server, browser;

async function checkPageEdges(page) {
	const result = await page.evaluate(() => {
		const root = document.scrollingElement;
		const style = getComputedStyle(root);
		return [style.overscrollBehaviorX, style.overscrollBehaviorY, root.scrollWidth - root.clientWidth];
	});
	assert.deepEqual(result, ['none', 'none', 0]);
}

try {
	for (const file of ['astro.config.mjs', 'tsconfig.json', 'package.json', 'src', 'public']) {
		cpSync(file, join(root, file), { recursive: true, filter: (path) => resolve(path) !== resolve('src/content') });
	}
	mkdirSync(join(source, 'notes'), { recursive: true });
	cpSync('public/favicon.svg', join(source, 'notes/mark.svg'));
	writeFileSync(join(source, 'notes/first.md'), [
		'# A **plain** heading',
		'',
		'A paragraph with [a link](/) and *emphasis*.',
		'',
		'![A local image](./mark.svg)',
		'',
		'## Second section',
		'',
		'```js',
		'console.log("Hello, world!");',
		'// ' + 'wide code '.repeat(24),
		'```',
		'',
		'## A wide table',
		'',
		'| Column '.repeat(28) + '|',
		'| --- '.repeat(28) + '|',
		'| Value '.repeat(28) + '|',
		'',
		'## A last section',
		'',
		'<div class="exposure"><input type="range" aria-label="Light" value="48" hidden /></div>',
	].join('\n'));
	writeFileSync(join(source, 'file-name.md'), 'Just a paragraph. No frontmatter or heading.');
	writeFileSync(join(source, 'old.md'), '---\ntitle: Older\ndate: 2025-03-01\n---\nSome text.');
	writeFileSync(join(source, 'new.md'), '---\ntitle: Tea & books\ndate: 2026-03-01\ncover: /house-small.webp\nnightCover: /night.webp\ndescription: Read this one first.\n---\nHello.');
	writeFileSync(join(source, 'private.md'), '---\ntitle: Unpublished\ndraft: true\n---\nDraft.');
	await build(options);
	const feed = output('blog/rss.xml');
	assert.match(feed, /Tea &amp; books/);
	assert.equal(feed.match(/<item>/g)?.length, 4);
	assert(!existsSync(join(root, 'dist/blog/private/index.html')));
	for (const page of [feed, output('blog/index.html'), output('sitemap-0.xml')]) {
		assert(!page.includes('Unpublished') && !page.includes('/blog/private/'));
		assert(page.includes('/blog/notes/first/'));
	}
	server = await preview({ ...options, server: { host: '127.0.0.1', port: 0 } });
	const archive = `http://127.0.0.1:${server.port}/blog/`;
	browser = await chromium.launch();
	for (const width of [1280, 375]) {
		const page = await browser.newPage({ viewport: { width, height: 800 }, javaScriptEnabled: width !== 375, reducedMotion: 'reduce' });
		page.setDefaultTimeout(6000);
		await page.goto(archive);
		assert.deepEqual(await page.locator('.posts h2').allTextContents(), ['Tea & books', 'Older', 'A plain heading', 'File name']);
		assert.deepEqual(await page.locator('.posts time').allTextContents(), ['Mar 1, 2026', 'Mar 1, 2025']);
		assert.equal(await page.locator('.archive-head a').getAttribute('href'), '/blog/rss.xml');
		assert.equal(await page.locator('.back').getAttribute('href'), '/');
		assert.equal(await page.locator('.posts .preview').count(), 1);
		const landscape = page.locator('.landscape');
		assert(await landscape.isVisible());
		assert(await landscape.evaluate((river) =>
			river.getBoundingClientRect().top >= document.querySelector('.back').getBoundingClientRect().bottom
		), 'The river must follow the last post and back link');
		assert(await landscape.evaluate((river) =>
			Math.abs(river.getBoundingClientRect().bottom + scrollY - document.scrollingElement.scrollHeight) < 1
		), 'The river must reach the end of the archive without adding a gap');
		const moon = landscape.locator('img').last();
		assert.equal(await moon.evaluate((img) => getComputedStyle(img).opacity), '0');
		await checkPageEdges(page);
		const nightCover = page.locator('.posts li:first-child .preview img').last();
		assert.equal(await nightCover.getAttribute('src'), '/night.webp');
		assert.equal(await nightCover.evaluate((img) => getComputedStyle(img).opacity), '0');
		if (width !== 375) {
			await page.locator('.posts a').first().focus();
			assert.equal(await page.locator('.preview').evaluate((el) => getComputedStyle(el).opacity), '1');
			await page.locator('#light').click();
			assert.equal(await moon.evaluate((img) => getComputedStyle(img).opacity), '1');
			assert.equal(await nightCover.evaluate((img) => getComputedStyle(img).opacity), '1');
		}
		await page.getByRole('link', { name: /Tea & books/ }).click();
		await page.waitForURL(archive + 'new/');
		assert.equal(await page.locator('.next').getAttribute('href'), '/blog/old/');
		await checkPageEdges(page);
		assert.equal(await page.evaluate(() => document.scrollingElement.scrollHeight - innerHeight), 0, 'Extra space after a short post');
		await page.getByRole('link', { name: 'All posts' }).click();
		await page.waitForURL(archive);
		await page.getByRole('link', { name: 'A plain heading' }).click();
		await page.waitForURL(archive + 'notes/first/');
		assert.equal(await page.locator('h1').count(), 1);
		assert.equal(await page.locator('h1').innerText(), 'A plain heading');
		assert.equal(await page.locator('.prose em').innerText(), 'emphasis');
		assert.equal(await page.locator('.masthead .porch-cat').count(), 1);
		await checkPageEdges(page);
		const guide = page.getByRole('navigation', { name: 'On this page' });
		const slider = page.locator('.exposure input');
		if (width === 375) {
			assert(await slider.isHidden());
		} else {
			assert.deepEqual(await guide.getByRole('link').allTextContents(), ['Beginning', 'Second section', 'A wide table', 'A last section']);
			assert.equal(await guide.getByRole('link').last().getAttribute('href'), '#a-last-section');
			await slider.press('End');
			assert.equal(await slider.getAttribute('aria-valuetext'), '100% daylight');
			await slider.press('Home');
			assert.equal(await page.locator('.exposure').evaluate((el) => el.style.getPropertyValue('--split')), '0%');
		}
		assert.match(await page.locator('pre').innerText(), /Hello, world!/);
		for (const block of ['pre', 'table']) {
			assert(await page.locator(block).evaluate((el) => {
				el.scrollLeft = el.scrollWidth;
				return el.scrollLeft > 0 && scrollX === 0;
			}), block + ' should scroll inside the article');
		}
		assert(await page.evaluate(() => {
			const root = document.scrollingElement;
			window.scrollTo(root.scrollWidth, root.scrollHeight);
			return scrollX === 0 && scrollY > 0 && scrollY === root.scrollHeight - root.clientHeight;
		}), 'A long article must scroll all the way to its footer');
		assert(await page.locator('.prose img').evaluate(async (img) => { await img.decode(); return img.naturalWidth > 0; }));
		assert(await page.evaluate(() => document.documentElement.scrollWidth === innerWidth));
		if (width !== 375) await page.waitForSelector('body.night');
		await page.getByRole('link', { name: 'All posts' }).click();
		await page.waitForURL(archive);
		await page.getByRole('link', { name: 'File name' }).click();
		await page.waitForURL(archive + 'file-name/');
		assert.equal(await page.locator('h1').innerText(), 'File name');
		await page.close();
	}
	console.log('Passed Markdown, metadata, ordering, nested posts, images, drafts, RSS, theme, reading guide, light slider and no-script reading');
	await server.stop();
	server = undefined;
	rmSync(source, { recursive: true });
	mkdirSync(source);
	await build(options);
	assert.match(output('blog/index.html'), /No posts yet/);
	assert(!output('blog/rss.xml').includes('<item>'));
	assert(!existsSync(join(root, 'dist/blog/old/index.html')));
	console.log('Passed removing all posts and rebuilding the empty blog');
} finally {
	await browser?.close();
	await server?.stop();
	rmSync(root, { recursive: true, force: true });
}
