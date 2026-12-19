import { Model, shadow } from './model.ts';
import { architecture } from './architecture.ts';
import { rooms } from './rooms.ts';
import { garden } from './garden.ts';
import { exterior } from './exterior.ts';
import { street } from './street.ts';

// Position, power, emitter radius and linear tint. Shared by the offline light bake.
export const lamps = [
	[-1.98, 2.378, 0.348, 2.518, 0.19, 1, 0.446, 0.121],
	[2.14, 2.51, -0.38, 2.48, 0.14, 1, 0.486, 0.152],
	[0.02, 2.25, -1.77, 0.68, 0.09, 1, 0.45, 0.16],
	[-2.03, 4.94, 0.315, 2.124, 0.22, 1, 0.445, 0.141],
	[2.65, 4.64, 0.258, 0.896, 0.095, 1, 0.526, 0.224],
	[1.571, 4.83, 0.716, 0.59, 0.12, 0.139, 0.771, 0.859],
	[0.02, 6.25, -1.84, 1.25, 0.18, 1, 0.51, 0.19],
	[-3.606, 5.221, 1.909, 2.468, 0.22, 1, 0.128, 0.034],
	[3.606, 5.221, 1.909, 2.468, 0.22, 1, 0.128, 0.034],
	[-0.128, 2.87, 1.48, 1.482, 0.127, 1, 0.438, 0.114],
	[-0.928, 4.08, 1.907, 0.268, 0.183, 1, 0.533, 0.25],
	[3.127, 1.95, 3.051, 0.825, 0.272, 1, 0.441, 0.189],
	[-4.978, 1.533, 2.726, 1.135, 0.315, 1, 0.629, 0.291],
	[-1.03, 1.47, 2.981, 0.714, 0.281, 1, 0.538, 0.241],
	[0.174, 2.1, -2.937, 1.09, 0.164, 1, 0.178, 0.044],
	[1.38, 2.494, -2.985, 0.718, 0.164, 1, 0.421, 0.112],
];

export async function makeHouse() {
	const m = new Model();
	m.part('ground', () =>
		m.resolution(13, () => m.quad(shadow, [-13, -0.39, 12], [13, -0.39, 12], [13, -0.39, -12], [-13, -0.39, -12])),
	);
	// Keep construction deterministic for the bake. Let the browser process
	// input between the larger batches while the light map downloads.
	for (const draw of [architecture, rooms, garden, exterior, street]) {
		draw(m);
		if (typeof window !== 'undefined') await new Promise((resolve) => setTimeout(resolve, 0));
	}
	m.pack();
	return m;
}
