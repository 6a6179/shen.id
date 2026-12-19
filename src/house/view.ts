import { LinearFilter, Mesh, OrthographicCamera, Scene, Texture, TextureLoader, WebGLRenderer } from 'three';
import { type Guide, isCloseUp, isTurned, target } from '../scripts/guide';
import plum from './plum.svg?url';
import { breeze } from './breeze';
import { WIDTH, type Model } from './model';
import { houseMaterial } from './material';
import { lanterns } from './effects';
import { addWater } from './water';
import { details } from './motion';
import { turntable, type CameraState } from './camera';

function build(scene: Scene, model: Model, material: ReturnType<typeof houseMaterial>) {
	const ground = material.clone();
	ground.transparent = true;
	ground.depthWrite = false;
	ground.uniforms = material.uniforms;
	const parts = new Map<string, Mesh>();
	for (const [name, part] of model.batches) {
		const mesh = new Mesh(part.geometry(), name === 'ground' ? ground : material);
		mesh.name = name;
		scene.add(mesh);
		parts.set(name, mesh);
	}
	scene.add(lanterns(material.uniforms.night));
	return details(parts, material.uniforms.emphasis.value);
}

export type SavedScene = CameraState & { paused: boolean; seconds: number };

export async function showHouse(
	canvas: HTMLCanvasElement,
	context: WebGL2RenderingContext,
	guide: Guide,
	model: Model,
	lightMap: HTMLImageElement,
	lightLevel: () => number,
	saved?: SavedScene,
) {
	if (lightMap.naturalWidth !== WIDTH || lightMap.naturalHeight !== model.height * 2) {
		throw new Error('The house and its light map do not match. Run npm run bake:house.');
	}
	const renderer = new WebGLRenderer({ canvas, context, antialias: true, alpha: true });
	const scene = new Scene();
	const atlas = new Texture(lightMap);
	atlas.flipY = false;
	atlas.generateMipmaps = false;
	atlas.minFilter = LinearFilter;
	atlas.needsUpdate = true;
	renderer.initTexture(atlas);
	const foliage = breeze(model, target);
	const silk = await new TextureLoader().loadAsync(plum);
	const material = houseMaterial(atlas, foliage.texture, foliage.drift, silk);
	const motion = build(scene, model, material);
	const { night, time, emphasis } = material.uniforms;
	const water = addWater(scene, renderer, { night, time, emphasis }, foliage.drift);
	// The camera orbits at radius 26. A tighter depth interval still contains
	// the entire ground plane at every angle, including the reflected view.
	const camera = new OrthographicCamera(-1, 1, 1, -1, 6, 46);
	// The poster owns all clicks until the shaders are ready.
	if (renderer.extensions.has('KHR_parallel_shader_compile')) await renderer.compileAsync(scene, camera);
	else renderer.compile(scene, camera);
	if (context.isContextLost()) throw new Error('WebGL context unavailable');
	const still = matchMedia('(prefers-reduced-motion: reduce)');
	const root = canvas.closest<HTMLElement>('#courtyard')!;
	const contact = root.querySelector('dialog')!;
	const copy = root.querySelector<HTMLElement>('#ipa-copy')!;
	const play = root.querySelector<HTMLElement>('#motion')!;
	const controller = new AbortController();
	const { signal } = controller;
	const controls = turntable(
		camera,
		canvas,
		guide,
		wake,
		() => {
			motion.pet();
			if (paused) {
				clearTimeout(petTimer);
				petTimer = window.setTimeout(() => {
					motion.update(4, seconds, lightLevel(), true);
					wake();
				}, 3700);
			}
			wake();
		},
		signal,
		saved,
	);
	let pending = 0,
		previous = 0,
		seconds = saved?.seconds ?? 0,
		petTimer = 0;
	let nextDetail = 0;
	let busy = false,
		force = false,
		paused = still.matches;
	function setPaused(value: boolean) {
		paused = value;
		play.title = paused ? 'Play animation' : 'Pause animation';
		play.setAttribute('aria-label', play.title);
		play.classList.toggle('paused', paused);
		wake();
	}
	function wake() {
		force = true;
		if (!pending && !signal.aborted && canvas.isConnected) pending = requestAnimationFrame(frame);
	}
	function frame(now: number, resized = false) {
		pending = 0;
		if (signal.aborted || !canvas.isConnected || (!resized && (document.hidden || contact.open))) return;
		// Quiet details run at 24 fps. Give camera and light changes the full refresh rate.
		if (!force && !busy && now < nextDetail - 1) {
			pending = requestAnimationFrame(frame);
			return;
		}
		const dt = Math.min(0.1, Math.max(0, (now - previous) * 0.001));
		const interval = 1000 / 24;
		nextDetail = (force || busy || now - nextDetail > interval ? now : nextDetail) + interval;
		force = false;
		previous = now;
		busy = controls.update(dt, still.matches);
		const night = lightLevel();
		if (!paused) seconds += dt;
		const focus = guide.active ?? (copy.classList.contains('copied') ? 'ipa-copy' : undefined);
		motion.update(dt, seconds, night, paused, focus);
		material.uniforms.night.value = night;
		material.uniforms.time.value = seconds;
		const swinging = !paused && foliage.update(dt, seconds, controls.turn);
		busy ||= swinging;
		water.update(camera, swinging);
		renderer.render(scene, camera);
		if (busy || !paused) pending = requestAnimationFrame(frame);
	}

	function resize() {
		const w = canvas.clientWidth,
			h = canvas.clientHeight;
		if (!w || !h || signal.aborted || !canvas.isConnected) return;
		const density = Math.min(2, devicePixelRatio, Math.sqrt(4_100_000 / (w * h)));
		const width = Math.round(w * density);
		const height = Math.round(h * density);
		// A ResizeObserver runs after animation frames, right before paint. Changing
		// the drawing buffer clears it, so reproject and draw in the same callback.
		if (canvas.width !== width || canvas.height !== height) renderer.setSize(width, height, false);
		controls.resize();
		cancelAnimationFrame(pending);
		force = true;
		frame(performance.now(), true);
	}

	// A document reload loses the GPU buffer. Retain only the off-angle house
	// (never page content) for a single reload in this tab. A normal visit uses
	// the authored poster and a client-side route change retains the scene itself.
	function snapshot() {
		const preview = document.createElement('canvas');
		const factor = Math.min(1, Math.sqrt(1_400_000 / (canvas.width * canvas.height)));
		preview.width = Math.round(canvas.width * factor);
		preview.height = Math.round(canvas.height * factor);
		const ctx = preview.getContext('2d');
		if (!ctx) return;
		// The default WebGL buffer is discarded after compositing.
		renderer.render(scene, camera);
		ctx.drawImage(canvas, 0, 0, preview.width, preview.height);
		return preview.toDataURL('image/webp', .92);
	}
	window.addEventListener('pagehide', (event) => {
		if (event.persisted || !canvas.isConnected) return;
		try {
			// During a reset the buttons already describe the destination. Save
			// the angle actually on screen, including a partially eased return.
			const state = controls.state;
			const moved = isTurned(state.view) || isCloseUp(state.view);
			sessionStorage.setItem('shen.view', JSON.stringify({
				...state,
				seconds,
				paused,
				image: moved ? snapshot() : undefined,
				map: canvas.dataset.lightMap,
				dark: lightLevel() >= .5,
				time: Date.now(),
			}));
		} catch {
			// Storage may be blocked or full. The static poster is always available.
		}
	}, { signal });

	const dialogState = new MutationObserver(wake);
	dialogState.observe(contact, { attributes: true, attributeFilter: ['open'] });
	// Focus and clipboard changes also repaint when the scene is paused.
	for (const control of root.querySelectorAll('nav > *')) {
		dialogState.observe(control, { attributes: true, attributeFilter: ['class'] });
	}
	setPaused(still.matches || !!saved?.paused);
	play.addEventListener('click', () => setPaused(!paused), { signal });
	still.addEventListener('change', () => setPaused(still.matches), { signal });
	document.addEventListener('visibilitychange', wake, { signal });
	canvas.addEventListener(
		'webglcontextlost',
		() => {
			controller.abort();
			dialogState.disconnect();
			cancelAnimationFrame(pending);
			clearTimeout(petTimer);
			water.dispose();
			foliage.texture.dispose();
			silk.dispose();
			renderer.dispose();
		},
		{ once: true },
	);

	resize();
	if (context.isContextLost()) throw new Error('WebGL context unavailable');
	canvas.removeAttribute('aria-hidden');
	root.querySelector<HTMLElement>('#instructions')!.hidden = false;
	canvas.tabIndex = 0;
	return { resize, wake };
}
