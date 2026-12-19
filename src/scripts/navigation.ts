import { bindDaylight } from './daylight';
import { mountHome } from './home';
import { bindReader } from './reader';

// The host revalidates HTML on every request. Keep only the two static entry
// pages in this tab, including any request already in flight when a tap lands.
const pages = new Map<string, Promise<Document | undefined>>();
let upcoming: Document | undefined;

// Get the visible painting into the image cache without holding up the swap
// or loading the 3D scene for someone who landed on the blog.
function warmArtwork(page: Document) {
	const night = document.documentElement.hasAttribute('data-night');
	const image = page.querySelector<HTMLImageElement>(night ? '#poster, .bank img + img' : '#poster, .bank img');
	if (!image) return;
	const preview = new Image();
	preview.fetchPriority = 'low';
	if (night && image.id === 'poster') preview.src = '/night.webp';
	else {
		if (image.srcset) {
			preview.sizes = image.sizes;
			preview.srcset = image.srcset;
		}
		preview.src = image.src;
	}
	void preview.decode().catch(() => {});
}

async function prepare(path: string) {
	try {
		const response = await fetch(path, { priority: 'low' });
		if (!response.ok || response.redirected || !response.headers.get('content-type')?.startsWith('text/html')) return;
		const page = new DOMParser().parseFromString(await response.text(), 'text/html');
		if (!page.querySelector('meta[name="astro-view-transitions-enabled"]')) return;
		if (!page.querySelector(path === '/' ? '#courtyard' : 'body.listing')) return;
		page.querySelectorAll('noscript').forEach((node) => node.remove());
		upcoming = page;
		warmArtwork(page);
		return page;
	} catch {
		// A failed background request must leave the normal router available.
		return undefined;
	}
}

function preparePair() {
	const path = location.pathname;
	if (path !== '/' && path !== '/blog/') return;
	if (!pages.has(path)) {
		const snapshot = document.cloneNode(true) as Document;
		// resume() fills this slot with the original canvas and controls.
		snapshot.getElementById('courtyard')?.replaceChildren();
		pages.set(path, Promise.resolve(snapshot));
	}
	const connection = (navigator as Navigator & { connection?: { saveData: boolean } }).connection;
	if (connection?.saveData) return;
	const other = path === '/' ? '/blog/' : '/';
	if (!pages.has(other)) pages.set(other, prepare(other));
}

document.addEventListener('astro:before-preparation', (event) => {
	if (event.formData || event.to.search || event.to.origin !== location.origin) return;
	const page = pages.get(event.to.pathname);
	if (!page) return;
	const load = event.loader;
	event.loader = async () => {
		const prepared = await page;
		if (event.signal.aborted) return;
		if (!prepared) {
			pages.delete(event.to.pathname);
			return load();
		}
		// Astro moves the head and body out of the document during a swap.
		event.newDocument = prepared.cloneNode(true) as Document;
	};
});

let home: ReturnType<typeof mountHome> | undefined;
let stopReading: (() => void) | undefined;
const lightLevel = bindDaylight((level) => {
	home?.paint(level);
	// If the theme changes before the first trip, prepare its matching artwork.
	if (upcoming && (level === 0 || level === 1)) warmArtwork(upcoming);
});

function activate() {
	if (import.meta.env.PROD) preparePair();
	const courtyard = document.getElementById('courtyard');
	if (courtyard) {
		if (home) home.resume(courtyard);
		else home = mountHome(courtyard, lightLevel);
	}
	if (document.body.classList.contains('reading')) stopReading = bindReader();
}

document.addEventListener('astro:before-swap', () => {
	upcoming = undefined;
	home?.leave();
	stopReading?.();
	stopReading = undefined;
});
// Run before the first paint of the new route, including browser back/forward.
document.addEventListener('astro:after-swap', activate);
activate();
