// A click toggles the switch. A horizontal drag previews the light continuously,
// then snaps to the closer end when released. Only committed states are announced.
export function bindDaylight(paint?: (level: number) => void) {
	const button = document.querySelector<HTMLButtonElement>('#light')!;
	let night = document.body.classList.contains('night');
	let level = Number(night);
	let animation = 0;
	let press: { id: number; x: number; left: number; width: number } | undefined;
	let dragged = false;

	// Keep the switch, paper and Three.js lights on the same clock, even on a reversal.
	function preview(value: number) {
		level = value;
		document.body.classList.toggle('night', value >= 0.5);
		document.body.classList.toggle('shifting', value > 0 && value < 1);
		document.body.style.setProperty('--dusk', String(value));
		paint?.(value);
	}

	function select(value: boolean, animate = true) {
		if (night !== value) {
			try {
				sessionStorage.setItem('shen.night', String(value));
			} catch {
				// The switch also works in browsers with storage disabled.
			}
		}
		night = value;
		document.body.classList.remove('scrubbing');
		button.setAttribute('aria-checked', String(night));
		button.title = night ? 'Switch to daylight' : 'Switch to night';
		document.documentElement.toggleAttribute('data-night', night);
		document.querySelector('meta[name="theme-color"]')?.setAttribute('content', night ? '#161c2c' : '#f8f5ed');
		cancelAnimationFrame(animation);
		const from = level;
		const to = Number(night);
		const still = matchMedia('(prefers-reduced-motion: reduce)');
		if (!animate || from === to || still.matches) return preview(to);
		const start = performance.now();
		const duration = 720 * Math.sqrt(Math.abs(to - from));
		function fade(now: number) {
			const t = Math.max(0, (now - start) / duration);
			if (t >= 1 || still.matches) return preview(to);
			preview(from + (to - from) * t * t * (3 - 2 * t));
			animation = requestAnimationFrame(fade);
		}
		animation = requestAnimationFrame(fade);
	}

	button.addEventListener('pointerdown', (event) => {
		if (event.button !== 0 || !event.isPrimary || press) return;
		const { left, width } = button.getBoundingClientRect();
		press = { id: event.pointerId, x: event.clientX, left, width };
		dragged = false;
		button.setPointerCapture(event.pointerId);
	});
	button.addEventListener('pointermove', (event) => {
		if (!press || press.id !== event.pointerId) return;
		if (!dragged) {
			if (Math.abs(event.clientX - press.x) < 4) return;
			dragged = true;
			cancelAnimationFrame(animation);
			document.body.classList.add('scrubbing');
		}
		// The handle centers are at x=22 and x=74 in the 96-unit drawing.
		const x = ((event.clientX - press.left) / press.width) * 96;
		preview(Math.max(0, Math.min(1, (x - 22) / 52)));
	});
	function release(event: PointerEvent) {
		if (!press || press.id !== event.pointerId) return;
		if (dragged) select(event.type === 'pointerup' ? event.clientX >= press.left + press.width / 2 : night);
		press = undefined;
	}
	button.addEventListener('pointerup', release);
	button.addEventListener('pointercancel', release);
	button.addEventListener('lostpointercapture', release);
	button.addEventListener('click', (event) => {
		if (dragged && event.detail !== 0) return;
		select(!night);
	});
	button.addEventListener('keydown', (event) => {
		if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
		event.preventDefault();
		select(event.key === 'ArrowRight');
	});
	window.addEventListener('pageshow', (event) => {
		if (!event.persisted) return;
		try {
			select(sessionStorage.getItem('shen.night') === 'true', false);
		} catch {
			select(night, false);
		}
	});
	// The slider persists across client-side page swaps. The body and meta tag do not.
	document.addEventListener('astro:after-swap', () => {
		press = undefined;
		dragged = false;
		select(night, false);
	});
	select(night);
	button.hidden = false;
	return () => level;
}
