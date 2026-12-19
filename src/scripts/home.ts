import type { SavedScene } from '../house/view';
import { createGuide, home, isTurned } from './guide';

export function mountHome(root: HTMLElement, lightLevel: () => number) {
	const status = document.getElementById('ipa-status')!;
	const copy = document.getElementById('ipa-copy')!;
	const label = copy.querySelector('span')!;
	const source = document.querySelector<HTMLAnchorElement>('#ipa-source')!;
	const repo = source.href;
	// Leave a plain source link in the HTML until copying is available.
	source.remove();
	copy.hidden = false;
	document.getElementById('ipa-info')!.hidden = false;
	document.getElementById('contact-open')!.hidden = false;
	let timer = 0;
	copy.addEventListener('click', async () => {
		clearTimeout(timer);
		try {
			await navigator.clipboard.writeText(repo);
			label.textContent = 'Copied!';
			copy.classList.add('copied');
			status.textContent = 'Source URL copied to clipboard';
		} catch {
			status.textContent = 'Could not copy. Opening the URL instead.';
			window.open(repo, '_blank', 'noopener');
		}
		timer = window.setTimeout(() => {
			copy.classList.remove('copied');
			label.textContent = 'IPA Repo';
			status.textContent = '';
		}, 1800);
	});

	const canvas = document.querySelector<HTMLCanvasElement>('#scene')!;
	const poster = document.querySelector<HTMLImageElement>('#poster')!;
	const daylight = poster.dataset.daylight ?? poster.srcset;
	let saved: SavedScene | undefined = canvas.dataset.pose && JSON.parse(canvas.dataset.pose);
	delete canvas.dataset.pose;
	const footer = root.querySelector('footer')!;
	if (saved) {
		const { view, paused, pan, collapsed } = saved;
		document.body.classList.toggle('turned', isTurned(view));
		root.querySelector('#motion')!.classList.toggle('paused', paused);
		root.querySelector('#pan')!.setAttribute('aria-pressed', String(pan));
		root.querySelector('#menu')!.setAttribute('aria-expanded', String(!collapsed));
		footer.inert = true;
	}
	function endPreview() {
		root.querySelector('#saved-view')?.remove();
		footer.inert = false;
		saved = undefined;
	}
	const guide = createGuide(root);
	let house: { resize(): void; wake(): void } | undefined;

	function resize() {
		if (!canvas.isConnected) return;
		guide.measure();
		if (house) house.resize();
		else guide.project(saved?.view ?? home);
	}
	new ResizeObserver(resize).observe(canvas);
	document.fonts.ready.then(resize);

	function showPoster(night: boolean) {
		const src = night ? '/night.webp' : '/house.webp';
		if (poster.getAttribute('src') === src) return;
		poster.srcset = night ? src : daylight;
		poster.src = src;
	}
	function paint(level: number) {
		if (!canvas.isConnected) return;
		if (house) house.wake();
		else showPoster(level >= 0.5);
	}

	function fallback() {
		house = undefined;
		endPreview();
		if (canvas.isConnected) document.body.classList.remove('live', 'zoomed', 'turned');
		turned = zoomed = false;
		canvas.removeAttribute('tabindex');
		canvas.setAttribute('aria-hidden', 'true');
		root.querySelector<HTMLElement>('#instructions')!.hidden = true;
		guide.clear();
		showPoster(lightLevel() >= 0.5);
		resize();
	}

	function stillHit(e: MouseEvent) {
		const id = guide.hit(e.clientX, e.clientY);
		return id !== 'cat' ? id : undefined;
	}
	canvas.addEventListener('click', (e) => {
		if (house) return;
		const id = stillHit(e);
		if (id) document.getElementById(id)?.click();
	});
	canvas.addEventListener('pointermove', (e) => {
		if (!house && e.pointerType === 'mouse') guide.hover(stillHit(e), true);
	});
	canvas.addEventListener('pointerleave', () => {
		if (!house) guide.hover();
	});

	// Keep the links and still usable if graphics acceleration is disabled.
	async function start() {
		// Give the first view priority on slow networks. A missing or replaced
		// poster should still allow the live view to load.
		await poster.decode().catch(() => {});
		try {
			const context = canvas.getContext('webgl2', { alpha: true, antialias: true });
			if (!context) return fallback();
			// Fetch the two lighting states while constructing the model.
			const lightMap = new Image();
			lightMap.fetchPriority = 'low';
			lightMap.src = canvas.dataset.lightMap!;
			const [{ showHouse }, model] = await Promise.all([
				import('../house/view'),
				import('../house/index').then(({ makeHouse }) => makeHouse()),
				lightMap.decode(),
			]);
			house = await showHouse(canvas, context, guide, model, lightMap, lightLevel, saved);
			if (saved) {
				canvas.parentElement!.classList.add('restored');
				endPreview();
			}
			if (canvas.isConnected) document.body.classList.add('live');
			canvas.addEventListener('webglcontextlost', fallback, { once: true });
		} catch (error) {
			console.warn('Using the still view of the house.', error);
			fallback();
		}
	}
	let zoomed = false;
	let turned = false;
	paint(lightLevel());
	void start();

	// Retain the one interactive scene while another route is visible. Its
	// observer and animation loop are idle whenever the canvas is detached.
	function leave() {
		if (!canvas.isConnected) return;
		zoomed = document.body.classList.contains('zoomed');
		turned = document.body.classList.contains('turned');
		root.querySelector<HTMLDialogElement>('dialog[open]')?.close();
		guide.clear();
	}

	function resume(placeholder: HTMLElement) {
		placeholder.replaceWith(root);
		document.body.classList.toggle('live', !!house);
		document.body.classList.toggle('zoomed', zoomed);
		document.body.classList.toggle('turned', turned);
		paint(lightLevel());
		resize();
	}

	return { paint, leave, resume };
}
