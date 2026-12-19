export function bindReader() {
	const page = document.documentElement;
	const links = Array.from(document.querySelectorAll<HTMLAnchorElement>('.margin nav a'));
	const targets = links.map((a) => document.getElementById(decodeURIComponent(a.hash.slice(1))));
	let current = -1;
	let scheduled = 0;

	function update() {
		scheduled = 0;
		const extent = page.scrollHeight - page.clientHeight;
		const progress = extent > 0 ? Math.min(1, Math.max(0, scrollY / extent)) : 0;
		let active = 0;
		for (let i = 1; i < targets.length; i++) {
			const section = targets[i];
			if (section && (section.getBoundingClientRect().top <= innerHeight * 0.28 || progress > 0.999)) active = i;
		}
		if (active !== current) {
			links[current]?.removeAttribute('aria-current');
			const link = links[active];
			if (link) {
				link.setAttribute('aria-current', 'location');
				const nav = link.parentElement!;
				if (nav.scrollHeight > nav.clientHeight) {
					const y = link.getBoundingClientRect().top - nav.getBoundingClientRect().top;
					if (y < 0 || y + link.offsetHeight > nav.clientHeight) nav.scrollTop += y - nav.clientHeight / 2;
				}
			}
			current = active;
		}
		document.body.style.setProperty('--read', String(progress));
	}

	function schedule() {
		if (scheduled) return;
		scheduled = requestAnimationFrame(update);
	}
	const controller = new AbortController();
	const { signal } = controller;
	window.addEventListener('scroll', schedule, { passive: true, signal });
	window.addEventListener('pageshow', schedule, { signal });
	window.addEventListener('resize', schedule, { signal });
	const observer = new ResizeObserver(schedule);
	observer.observe(document.body);
	update();

	for (const input of document.querySelectorAll<HTMLInputElement>('.exposure input')) {
		function compare() {
			input.parentElement!.style.setProperty('--split', input.value + '%');
			input.setAttribute('aria-valuetext', input.value + '% daylight');
		}
		input.addEventListener('input', compare, { signal });
		compare();
		input.hidden = false;
	}

	return () => {
		controller.abort();
		observer.disconnect();
		cancelAnimationFrame(scheduled);
	};
}
