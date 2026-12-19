import { type Model, PI, limewash, random, tone, wood } from './model.ts';
import { bracket, roundWindow, screen } from './lattice.ts';
import { roof } from './roof.ts';

export const post = wood(0x512c21);
export const dark = wood(0x361f1b);
export const oak = wood(0x975535);
export const pine = wood(0xd7a56a);
export const plaster = limewash(0xfffbf1);
const beam = wood(0x743a23);

function platform(m: Model) {
	const rand = random(45);
	// Slate under the garden and canal. The quay ends at the waterline.
	m.resolution(12, () => {
		m.box(0x3e3935, -0.421, -0.326, 0.452, 11.14, 0.118, 7.174, 0.038);
		m.box(0x4d4943, -0.421, -0.245, 0.452, 11.475, 0.119, 7.52, 0.024);
		m.box(0x295e58, -0.421, -0.191, 3.384, 11.43, 0.046, 1.616);
		m.box(0x2e6963, -0.421, -0.095, 4.202, 11.46, 0.145, 0.021);
		for (const x of [-6.142, 5.301]) m.box(0x36726d, x, -0.095, 3.384, 0.017, 0.145, 1.615);
		m.box(0x736e62, -0.421, -0.105, -0.36, 11.45, 0.209, 5.888, 0.036);
		m.box(0x869052, -0.421, -0.008, -0.36, 11.458, 0.073, 5.89, 0.022);
		m.box(0x6a6961, 0, 0.193, -0.5, 7.19, 0.344, 3.72);
		for (let i = 0; i < 18; i++) {
			const x = -5.834 + i * 0.638;
			m.box(tone(0x777975, rand(0.84, 1.13)), x, -0.074, 2.537, 0.631, 0.247, 0.25, 0.019);
			m.box(tone(0xaba99e, rand(0.87, 1.12)), x, 0.087, 2.517, 0.636, 0.109, 0.323, 0.014);
		}
	});
	for (const level of [0.53, 3.39]) {
		// The loft has an open stairwell between the two rooms.
		if (level > 1) {
			m.box(post, -2.148, level - 0.138, -0.5, 2.996, 0.2, 3.79);
			m.box(post, 1.989, level - 0.138, -0.5, 3.318, 0.2, 3.79);
			m.box(post, -0.16, level - 0.138, 0.722, 0.98, 0.2, 1.346);
			m.box(post, -0.16, level - 0.138, -2.08, 0.98, 0.2, 0.63);
		} else m.box(post, 0, level - 0.138, -0.5, 7.27, 0.2, 3.79);
		m.box(dark, 0, level - 0.165, 1.41, 7.32, 0.202, 0.19);
		m.box(beam, 0, level - 0.087, 1.514, 7.313, 0.036, 0.025);
		if (level < 1) {
			// Square grey pavers on the ground floor. Timber is reserved for the loft.
			for (let j = 0; j < 7; j++)
				for (let i = -6; i <= 6; i++) {
					m.box(
						tone(0x979790, rand(0.905, 1.082)),
						i * 0.559,
						level - 0.037,
						1.231 - j * 0.549,
						0.554,
						0.074,
						0.545,
						0.007,
					);
				}
		} else
			for (let i = 0; i < 19; i++) {
				const c = tone(pine, rand(0.89, 1.04)),
					z = 1.411 - 0.202 * i;
				if (i >= 7 && i < 16) {
					m.box(c, -2.155, level - 0.027, z, 2.99, 0.054, 0.199);
					m.box(c, 1.995, level - 0.027, z, 3.31, 0.054, 0.199);
				} else m.box(c, 0, level - 0.027, z, 7.3, 0.054, 0.199);
			}
		for (let i = -8; i <= 8; i++) {
			m.box(post, i * 0.43, level - 0.207, 1.47, 0.105, 0.092, 0.114);
		}
	}

	// The shallow stone landing projects over the edge of the canal.
	m.box(0x716e62, 0, 0.263, 1.81, 7.28, 0.32, 0.839);
	m.box(0x918e80, 0, 0.39, 2.205, 7.45, 0.119, 0.184);
	for (let i = 0; i < 12; i++)
		m.box(tone(0xb3aea0, rand(0.91, 1.04)), (i - 5.5) * 0.618, 0.472, 1.87, 0.614, 0.088, 0.799, 0.014);
	// Seat the steps on the canal bed, with the last tread fully underwater.
	const bed = -0.168,
		run = 0.276;
	for (const [i, top] of [0.355, 0.227, 0.099, -0.052].entries()) {
		m.box(
			tone(0xb6b2a4, 1 - i * 0.07),
			1.49,
			(top + bed) / 2,
			2.52 + run * i,
			2.204 - i * 0.115,
			top - bed,
			run,
			0.021,
		);
	}
	for (const x of [0.29, 2.69]) {
		m.box(0x8b8678, x, 0.244, 2.481, 0.197, 0.597, 0.413, 0.024);
		m.box(0xbbbaa9, x, 0.558, 2.481, 0.25, 0.114, 0.443, 0.037);
	}
}

function side(m: Model) {
	// One uninterrupted lime-washed gable, set on grey brick.
	m.box(plaster, 0, 3.465, 0, 3.862, 5.664, 0.178);
	for (let i = -8; i < 8; i++) {
		const a = i * 0.241,
			b = a + 0.241;
		const top = (x: number) => 7.67 - 1.38 * (1 - (1 - Math.abs(x) / 2.42) ** 1.76);
		for (const z of [-0.086, 0.086]) m.quad(plaster, [a, 6.27, z], [b, 6.27, z], [b, top(b), z], [a, top(a), z], true);
	}
	for (let j = 0; j < 4; j++) {
		const count = j % 2 ? 6 : 5;
		for (let i = 0; i < count; i++) {
			const w = 3.88 / count;
			m.box(
				tone(0x787870, 1 + 0.093 * Math.cos(i * 7 + 3 * j)),
				(i - (count - 1) / 2) * w,
				0.152 + j * 0.172,
				0,
				w - 0.006,
				0.169,
				0.206,
			);
		}
	}
	m.box(0x555654, 0, 0.831, 0, 3.91, 0.099, 0.252);
	m.at(0, 4.693, 0, 0, () => roundWindow(m, 0.858));
	m.at(0, 1.91, 0, 0, () => {
		m.box(dark, 0, 0, 0, 2.38, 1.68, 0.198);
		for (const s of [-1, 1]) m.at(0, 0, s * 0.114, 0, () => screen(m, 2.19, 1.485, 4, false));
		// A single sill spans the two faces of the window.
		m.box(wood(0x82482d), 0, -0.8005, 0, 2.404, 0.084, 0.518);
	});
	// A small air brick high in the gable.
	m.box(0x777875, 0, 6.376, 0.095, 0.86, 0.355, 0.082);
	for (let i = -2; i < 3; i++) m.box(0x322e29, i * 0.138, 6.376, 0.144, 0.076, 0.219, 0.023);
}

function walls(m: Model) {
	for (const s of [-1, 1]) {
		m.at(3.618 * s, 0, -0.5, (s * PI) / 2, () => side(m));
		m.tube(0x7a776d, 3.56 * s, 0.599, 1.404, 0.19, 0.306, 12, 0.154);
		m.tube(0xa39f95, 3.56 * s, 0.772, 1.404, 0.184, 0.074, 16);
		m.tube(post, 3.56 * s, 3.408, 1.404, 0.125, 5.31, 14, 0.111);
		m.box(dark, 3.55 * s, 5.846, -0.51, 0.189, 0.253, 4.484);
		for (const y of [3.091, 5.865]) m.at(3.5 * s, y, 1.447, s > 0 ? PI : 0, () => bracket(m, 0.776));
	}
	m.at(0, 0, -2.356, 0, () => {
		for (const y of [0, 2.86]) {
			// Paper lattice on both sides of the rear hall.
			m.box(plaster, 1.655, 1.808 + y, 0, 3.84, 2.769, 0.155);
			m.box(plaster, -1.921, 0.73 + y, 0, 3.312, 0.488, 0.155);
			m.box(plaster, -1.921, 2.898 + y, 0, 3.312, 0.577, 0.162);
			for (const x of [-3.431, -0.452]) m.box(plaster, x, 1.798 + y, 0, 0.361, 1.744, 0.152);
			m.at(-1.957, 1.801 + y, 0, 0, () => screen(m, 2.674, 1.701, 4));
		}
		m.box(plaster, 0, 6.02, 0, 7.31, 0.677, 0.184);
		for (const x of [-3.527, -0.514, 3.549]) m.box(post, x, 3.183, 0.056, 0.115, 5.749, 0.219);
		for (const y of [0.52, 3.29, 5.848]) m.box(beam, 0, y, 0.061, 7.23, 0.146, 0.247);
	});
	m.box(dark, 0, 5.884, 1.401, 7.302, 0.192, 0.251);
	m.box(beam, 0, 5.865, 1.535, 7.33, 0.083, 0.037);
	m.box(wood(0x9c6035), 0, 3.099, 1.491, 7.37, 0.049, 0.058);
	for (const x of [-3.579, -1.85, 0, 1.85, 3.579]) {
		m.box(post, x, 6.06, 1.503, 0.168, 0.18, 0.766);
		m.box(dark, x, 5.947, 1.624, 0.193, 0.118, 0.452);
	}
	// Exposed rafters above the attic.
	for (const z of [-1.7, -0.5, 0.7]) m.box(beam, 0, 6.25 + (0.5 - Math.abs(z + 0.5)) * 0.19, z, 7.33, 0.163, 0.144);
}

export function architecture(m: Model) {
	m.resolution(30, () => platform(m));
	m.resolution(24, () => walls(m));
	roof(m);
}
