import { bindDaylight } from './daylight';
import { mountHome } from './home';
import { bindReader } from './reader';

let home: ReturnType<typeof mountHome> | undefined;
let stopReading: (() => void) | undefined;
const lightLevel = bindDaylight((level) => home?.paint(level));

function activate() {
	const courtyard = document.getElementById('courtyard');
	if (courtyard) {
		if (home) home.resume(courtyard);
		else home = mountHome(courtyard, lightLevel);
	}
	if (document.body.classList.contains('reading')) stopReading = bindReader();
}

document.addEventListener('astro:before-swap', () => {
	home?.leave();
	stopReading?.();
	stopReading = undefined;
});
// Run before the first paint of the new route, including browser back/forward.
document.addEventListener('astro:after-swap', activate);
activate();
