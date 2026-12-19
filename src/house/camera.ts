import type { OrthographicCamera } from 'three';
import { type Guide, type View, home, isCloseUp, isTurned, target } from '../scripts/guide';

const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));
type Finger = { x: number; y: number };
function touches(points: Map<number, Finger>) {
	const [a, b] = points.values();
	if (!b) return { ...a, distance: 0 };
	return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, distance: Math.hypot(a.x - b.x, a.y - b.y) };
}

export type CameraState = { view: View; pan: boolean; collapsed: boolean };

export function turntable(
	camera: OrthographicCamera,
	canvas: HTMLCanvasElement,
	guide: Guide,
	wake: () => void,
	pet: () => void,
	signal: AbortSignal,
	saved?: CameraState,
) {
	const frame = guide.frame;
	const view = { ...(saved?.view ?? home) },
		goal = { ...view };
	const root = canvas.closest<HTMLElement>('#courtyard')!;
	const zoom = root.querySelector<HTMLElement>('#zoom')!;
	const reset = root.querySelector<HTMLElement>('#reset')!;
	const pan = root.querySelector<HTMLButtonElement>('#pan')!;
	const menu = root.querySelector<HTMLButtonElement>('#menu')!;
	const pointers = new Map<number, Finger>();
	const options = { signal };
	let origin: Finger,
		dragged = false,
		panning = false,
		panMode = false,
		close = false,
		dirty = true;
	const isZoomed = () => isCloseUp(goal);
	// Track only the part of the pending pan that came from a drag. Zooming
	// around an off-center point also changes pan, even with stationary fingers.
	const drag = { x: 0, y: 0 };

	function limitPan() {
		const amount = 1 - 1 / goal.zoom;
		goal.panX = clamp(goal.panX, -7 * amount, 7 * amount);
		goal.panY = clamp(goal.panY, -5.42 * amount, 5.42 * amount);
	}

	function move(dx: number, dy: number, translate: boolean) {
		if (translate && isZoomed()) {
			const { panX, panY } = goal;
			goal.panX += dx / (goal.zoom * frame.scale);
			goal.panY += dy / (goal.zoom * frame.scale);
			limitPan();
			if (pointers.size < 2) {
				drag.x += goal.panX - panX;
				drag.y += goal.panY - panY;
			}
		} else {
			// Keep a close-up controllable without changing the camera's distance.
			const speed = 1 / Math.sqrt(goal.zoom);
			goal.yaw -= (dx * 5.55 * speed) / Math.min(canvas.clientWidth, canvas.clientHeight * 1.52);
			goal.pitch = clamp(goal.pitch + dy * 0.005 * speed, 0.065, 0.586);
		}
	}

	function magnify(factor: number, x = frame.x, y = frame.y) {
		const before = goal.zoom;
		const z = (goal.zoom = clamp(before * factor, 1, 3.35));
		// Keep the point under the fingers still while pinching.
		goal.panX += ((x - frame.x) * (1 / z - 1 / before)) / frame.scale;
		goal.panY += ((y - frame.y) * (1 / z - 1 / before)) / frame.scale;
		limitPan();
		drag.x = drag.y = 0;
	}

	function showLinks(open: boolean) {
		menu.setAttribute('aria-expanded', String(open));
		menu.title = open ? 'Hide links' : 'Show links';
		menu.setAttribute('aria-label', menu.title);
	}
	function setPanMode(value: boolean) {
		panMode = value;
		pan.setAttribute('aria-pressed', String(value));
		canvas.classList.toggle('pan-mode', value);
	}
	function syncControls() {
		if (close !== isZoomed()) {
			close = isZoomed();
			if (!close) {
				setPanMode(false);
				showLinks(true);
			}
			zoom.title = close ? 'Zoom out' : 'Zoom in';
			zoom.setAttribute('aria-label', zoom.title);
			// A restored scene can finish loading while the blog is open. Its
			// buttons need their state, but the current page belongs to the blog.
			if (canvas.isConnected) {
				document.body.classList.toggle('zoomed', close);
				guide.measure();
			}
			dirty = true;
		}
		if (canvas.isConnected) document.body.classList.toggle('turned', isTurned(goal));
	}
	function change() {
		syncControls();
		guide.clear();
		wake();
	}
	function restore() {
		// Return by the shorter arc, even after several full revolutions.
		const delta = view.yaw - home.yaw;
		view.yaw = home.yaw + Math.atan2(Math.sin(delta), Math.cos(delta));
		Object.assign(goal, home);
		drag.x = drag.y = 0;
		change();
	}

	canvas.addEventListener(
		'pointerdown',
		(event) => {
			const secondary = event.button === 2 && isZoomed();
			if ((event.button !== 0 && !secondary) || pointers.size >= 2) return;
			const finger = { x: event.clientX, y: event.clientY };
			if (!pointers.size) origin = finger;
			// Latch a pinch as a pan until both fingers lift. Releasing just one
			// must not abruptly start orbiting or activate a link under it.
			panning = pointers.size > 0 || secondary || (isZoomed() && (event.shiftKey || panMode));
			dragged = pointers.size > 0 || secondary;
			pointers.set(event.pointerId, finger);
			canvas.setPointerCapture(event.pointerId);
		},
		options,
	);

	canvas.addEventListener(
		'pointermove',
		(event) => {
			const x = event.clientX,
				y = event.clientY;
			if (!pointers.has(event.pointerId)) {
				if (!pointers.size && event.pointerType !== 'touch') guide.hover(guide.hit(x, y), true);
				return;
			}
			if (!dragged && Math.hypot(x - origin.x, y - origin.y) < 5) return;
			dragged = true;
			canvas.classList.add('dragging');
			const before = touches(pointers);
			pointers.set(event.pointerId, { x, y });
			const after = touches(pointers);
			if (before.distance > 1) magnify(after.distance / before.distance, before.x, before.y);
			if (!panning || isZoomed()) move(after.x - before.x, after.y - before.y, panning);
			change();
		},
		options,
	);

	function lift(event: PointerEvent) {
		pointers.delete(event.pointerId);
		if (!pointers.size) canvas.classList.remove('dragging');
	}
	canvas.addEventListener('pointerup', lift, options);
	canvas.addEventListener('pointercancel', lift, options);
	canvas.addEventListener('lostpointercapture', lift, options);
	canvas.addEventListener('contextmenu', (event) => {
		if (isZoomed()) event.preventDefault();
	}, options);
	canvas.addEventListener('pointerleave', () => guide.hover(), options);
	canvas.addEventListener(
		'click',
		(event) => {
			if (dragged) return;
			const id = guide.hit(event.clientX, event.clientY);
			if (id === 'cat') pet();
			else if (id) document.getElementById(id)?.click();
		},
		options,
	);

	canvas.addEventListener(
		'wheel',
		(event) => {
			if (event.ctrlKey || event.metaKey || !event.deltaY) return;
			event.preventDefault();
			const delta = event.deltaY * (event.deltaMode === 1 ? 18 : event.deltaMode === 2 ? 240 : 1);
			magnify(Math.exp(-clamp(delta, -240, 240) * 0.0026), event.clientX, event.clientY);
			change();
		},
		{ signal, passive: false },
	);
	canvas.addEventListener(
		'keydown',
		(event) => {
			if (event.ctrlKey || event.metaKey || event.altKey) return;
			switch (event.key) {
				case 'ArrowLeft':
					move(38, 0, event.shiftKey);
					break;
				case 'ArrowRight':
					move(-38, 0, event.shiftKey);
					break;
				case 'ArrowUp':
					move(0, close && event.shiftKey ? 38 : 14, event.shiftKey);
					break;
				case 'ArrowDown':
					move(0, close && event.shiftKey ? -38 : -14, event.shiftKey);
					break;
				case '=':
				case '+':
					magnify(1.25);
					break;
				case '-':
					magnify(0.8);
					break;
				case 'c':
				case 'C':
					pet();
					break;
				case 'Home':
				case '0':
					restore();
					break;
				default:
					return;
			}
			event.preventDefault();
			change();
		},
		options,
	);
	document.addEventListener(
		'keydown',
		(event) => {
			if (canvas.isConnected && event.key === 'Escape' && !document.querySelector('dialog[open]')) restore();
		},
		options,
	);
	reset.addEventListener('click', restore, options);
	menu.addEventListener('click', () => showLinks(menu.getAttribute('aria-expanded') !== 'true'), options);
	pan.addEventListener('click', () => setPanMode(!panMode), options);
	zoom.addEventListener(
		'click',
		() => {
			magnify(close ? 1 / goal.zoom : canvas.clientWidth < 650 ? 2.04 : 1.76);
			change();
		},
		options,
	);

	// Motion comes from the eased view, including keyboard and touch input.
	const turn = { yaw: 0, pitch: 0, bearing: view.yaw, panX: 0, panZ: 0 };
	function update(dt: number, instant: boolean) {
		const { yaw, pitch } = view;
		const easing = instant ? 1 : 1 - Math.exp(-dt * (pointers.size ? 25 : 13));
		let moving = false;
		for (const k of Object.keys(view) as (keyof typeof view)[]) {
			if (view[k] === goal[k]) continue;
			const d = goal[k] - view[k];
			view[k] = Math.abs(d) < 0.0002 ? goal[k] : view[k] + d * easing;
			dirty = moving = true;
		}
		turn.yaw = view.yaw - yaw;
		turn.pitch = view.pitch - pitch;
		turn.bearing = view.yaw;
		// Ease the drag at the camera's rate and project it onto the ground.
		const right = drag.x * easing;
		const depth = drag.y * easing * Math.sin(view.pitch);
		drag.x *= 1 - easing;
		drag.y *= 1 - easing;
		turn.panX = right * Math.cos(view.yaw) + depth * Math.sin(view.yaw);
		turn.panZ = depth * Math.cos(view.yaw) - right * Math.sin(view.yaw);
		if (!dirty) return false;
		dirty = false;
		const unit = frame.scale * view.zoom;
		const x = frame.x + view.panX * unit,
			y = frame.y + view.panY * unit;
		camera.left = -x / unit;
		camera.right = (canvas.clientWidth - x) / unit;
		camera.top = y / unit;
		camera.bottom = (y - canvas.clientHeight) / unit;
		camera.updateProjectionMatrix();
		const t = 26 * Math.cos(view.pitch);
		camera.position.set(
			target.x + t * Math.sin(view.yaw),
			target.y + 26 * Math.sin(view.pitch),
			t * Math.cos(view.yaw),
		);
		camera.lookAt(target.x, target.y, 0);
		guide.project(view, goal);
		return moving;
	}
	if (saved) {
		syncControls();
		setPanMode(isZoomed() && saved.pan);
		showLinks(!isZoomed() || !saved.collapsed);
	}
	return {
		get state(): CameraState {
			return { view, pan: panMode, collapsed: menu.getAttribute('aria-expanded') === 'false' };
		},
		turn,
		update,
		resize: () => {
			dirty = true;
		},
	};
}
