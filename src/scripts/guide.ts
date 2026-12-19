import { spine } from '../house/journal';

// Orthographic projection is also used while the still image is on screen.
// This module is intentionally independent of Three.js.
export const home = { yaw: 0.441, pitch: 0.293, zoom: 1, panX: 0, panY: 0 };
export const target = { x: -0.55, y: 3.555 };
export type View = typeof home;
export type Frame = { x: number; y: number; scale: number };
type Point = [number, number, number];

export function isTurned(view: View) {
	// A full revolution also brings the camera home.
	return Math.abs(Math.sin((view.yaw - home.yaw) / 2)) > 0.008 || Math.abs(view.pitch - home.pitch) > 0.009;
}

export function isCloseUp(view: View) {
	return view.zoom > 1.012;
}

const objects: { id: string; center: Point; pin: Point; size: number }[] = [
	{ id: 'github', center: [1.58, 4.81, 0.418], pin: [1.948, 5.142, 0.3], size: 1.07 },
	{ id: 'ipa-copy', center: [-0.49, 4.144, 1.149], pin: [-1.03, 4.143, 1.195], size: 1.15 },
	{ id: 'blog', center: spine, pin: [-3.106, 0.843, 1.065], size: 1.04 },
	{ id: 'contact-open', center: [3.786, 1.363, 2.418], pin: [4.094, 1.319, 2.35], size: 0.954 },
	{ id: 'cat', center: [-1.33, 0.723, 2.143], pin: [-1.33, 1.06, 2.143], size: 0.964 },
];

export function createGuide(root: HTMLElement) {
	const svg = root.querySelector<SVGSVGElement>('.guide')!;
	const poster = root.querySelector<HTMLImageElement>('#poster')!;
	const canvas = root.querySelector<HTMLCanvasElement>('#scene')!;
	const tip = root.querySelector<HTMLElement>('#tip')!;
	const objectsOnScreen = objects.map((item) => {
		const control = root.querySelector<HTMLElement>('#' + item.id);
		const tag = svg.querySelector<SVGGElement>(`[data-for="${item.id}"]`);
		return {
			...item,
			left: item.id === 'ipa-copy' || item.id === 'blog',
			control,
			tag,
			paths: tag?.querySelectorAll('path'),
			dot: tag?.querySelector('circle'),
			x: 0,
			y: 0,
			halfWidth: 0,
			halfHeight: 0,
			visible: false,
			edge: 0,
			baseline: 0,
			elbow: 0,
		};
	});
	let annotated = false,
		vertical = false;
	let active: string | undefined;
	const frame: Frame = { x: 0, y: 0, scale: 1 };

	function measure() {
		const r = poster.getBoundingClientRect();
		frame.x = r.x + r.width / 2;
		frame.y = r.y + r.height / 2;
		frame.scale = r.width / 24;
		const style = getComputedStyle(svg);
		annotated = style.display !== 'none';
		if (!annotated) {
			// The floating toolbar has no line anchors. Never measure its buttons
			// as margin labels, even if zoom reverses before the next frame.
			svg.classList.add('pending');
			return;
		}
		vertical = style.getPropertyValue('--vertical').trim() === '1';
		let reach = 0;
		for (const item of objectsOnScreen) {
			if (!item.control) continue;
			const rect = item.control.getBoundingClientRect();
			// Keep every diagonal on the house side of its label when orbiting.
			const below = vertical && (item.id === 'blog' || item.id === 'contact-open');
			item.edge = item.left ? rect.left : rect.right;
			item.baseline = below ? rect.top : rect.bottom;
			reach = Math.max(reach, rect.width);
		}
		if (vertical) {
			// Line up the two pairs of elbows even though the words differ in width.
			for (const item of objectsOnScreen) item.elbow = item.edge + (item.left ? 1 : -1) * (reach + 8);
		}
	}

	function projection(view: View) {
		const unit = frame.scale * view.zoom;
		const ca = Math.cos(view.yaw),
			sa = Math.sin(view.yaw);
		const cb = Math.cos(view.pitch),
			sb = Math.sin(view.pitch);
		function pos([x, y, z]: Point) {
			return {
				x: frame.x + unit * (view.panX + (x - target.x) * ca - z * sa),
				y: frame.y + unit * (view.panY + ((x - target.x) * sa + z * ca) * sb - (y - target.y) * cb),
			};
		}
		return { unit, ca, sa, cb, sb, pos };
	}

	function project(view: View, goal = view) {
		const { unit, ca, sa, cb, sb, pos } = projection(view);
		// During the return from zoom, compare the actual pins with their
		// destinations. Rotation and off-center panning can still be easing.
		const destination = annotated && svg.classList.contains('pending') ? projection(goal).pos : undefined;
		let settled = true;
		for (const item of objectsOnScreen) {
			const center = pos(item.center);
			item.x = center.x;
			item.y = center.y;
			item.halfWidth = Math.max(22, unit * item.size * 0.53);
			item.halfHeight = Math.max(22, unit * (item.id === 'cat' ? 0.32 : item.id === 'github' ? 0.61 : 0.473));
			item.visible = ca > 0.39;
			// Project a ray from each indoor object through the cutaway. A side
			// wall, the upper floor or the low edge of the roof can hide it.
			if (item.visible && ['github', 'ipa-copy', 'blog'].includes(item.id)) {
				const [x, y, z] = item.center;
				const distance = (1.4 - z) / ca;
				const edgeX = x + distance * sa;
				const edgeY = y + (distance * sb) / cb;
				item.visible = Math.abs(edgeX) < 3.48 && edgeY < (y < 3 ? 3.06 : 5.79);
				if (item.visible && y > 3) {
					const front = (1.92 - z) / ca;
					item.visible = y + (front * sb) / cb < 6.01 + 0.78 * Math.pow(Math.abs((x + front * sa) / 4.64), 6);
				}
			}
			if (!item.tag || !annotated) continue;
			item.tag.classList.toggle('invisible', !item.visible);
			if (!item.visible) continue;
			const pin = pos(item.pin);
			if (destination && settled) {
				const end = destination(item.pin);
				settled = Math.hypot(pin.x - end.x, pin.y - end.y) < 1;
			}
			const dir = item.left ? -1 : 1;
			const bend = vertical
				? item.elbow
				: pin.x + dir * Math.min(Math.abs(pin.y - item.baseline), Math.abs(pin.x - item.edge) * 0.48);
			const path = `M${item.edge} ${item.baseline}H${bend}L${pin.x} ${pin.y}`;
			item.paths?.forEach((p) => p.setAttribute('d', path));
			item.dot?.setAttribute('cx', String(pin.x));
			item.dot?.setAttribute('cy', String(pin.y));
		}
		if (destination && settled) svg.classList.remove('pending');
	}

	function hit(x: number, y: number) {
		// On small screens the notebook's and cat's 44px touch targets can overlap.
		let nearest: string | undefined;
		let distance = Infinity;
		for (const o of objectsOnScreen) {
			const dx = x - o.x,
				dy = y - o.y;
			if (!o.visible || Math.abs(dx) >= o.halfWidth || Math.abs(dy) >= o.halfHeight) continue;
			const d = dx * dx + dy * dy;
			if (d < distance) {
				distance = d;
				nearest = o.id;
			}
		}
		return nearest;
	}

	function highlight(id?: string, inScene = false) {
		active = id;
		tip.hidden = true;
		for (const o of objectsOnScreen) {
			o.control?.classList.toggle('active', o.id === id);
			o.tag?.classList.toggle('active', o.id === id);
			if (o.id === id && o.control && inScene && !annotated) {
				tip.textContent = o.id === 'ipa-copy' ? 'Copy IPA Repo URL' : o.control.innerText;
				tip.style.left = Math.max(88, Math.min(o.x, innerWidth - 88)) + 'px';
				tip.style.top = Math.max(50, o.y - o.halfHeight - 6) + 'px';
				tip.hidden = false;
			}
		}
		canvas.classList.toggle('pointing', !!id && inScene);
	}

	// A touch ends with pointerleave, often before the hover fade is visible.
	// Keep the label, line and house in sync through the tap and native click.
	let touchId: number | undefined;
	let releaseTimer = 0;
	function hover(id?: string, inScene = false) {
		if (touchId === undefined) highlight(id, inScene);
	}
	function clear() {
		if (touchId !== undefined) {
			clearTimeout(releaseTimer);
			touchId = undefined;
			root.classList.remove('pressing');
		}
		highlight();
	}

	root.addEventListener('pointerdown', (event) => {
		if (touchId !== undefined) clear();
		if (event.pointerType !== 'touch' || !event.isPrimary || !(event.target instanceof Element)) return;
		const id = event.target === canvas
			? hit(event.clientX, event.clientY)
			: event.target.closest('#links > *')?.id;
		if (!id || id === 'cat') return;
		touchId = event.pointerId;
		root.classList.add('pressing');
		highlight(id);
	});
	root.addEventListener('pointerup', (event) => {
		if (event.pointerId === touchId) releaseTimer = window.setTimeout(clear, 200);
	});
	root.addEventListener('pointercancel', (event) => {
		if (event.pointerId === touchId) clear();
	});
	document.addEventListener('visibilitychange', () => {
		if (document.hidden && touchId !== undefined) clear();
	});

	for (const { control, id } of objectsOnScreen) {
		if (!control) continue;
		control.addEventListener('pointerenter', (event) => {
			if (event.pointerType !== 'touch') hover(id);
		});
		control.addEventListener('pointerleave', () => hover());
		control.addEventListener('focus', () => {
			if (control.matches(':focus-visible')) hover(id);
		});
		control.addEventListener('blur', () => hover());
	}

	measure();
	project(home);
	return {
		frame,
		measure,
		project,
		hit,
		hover,
		clear,
		get active() {
			return active;
		},
	};
}

export type Guide = ReturnType<typeof createGuide>;
