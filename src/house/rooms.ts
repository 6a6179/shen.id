import { type Model, PI, type Point, bulb, fabric, metal, random, tone, wood } from './model.ts';
import { dark, oak, pine, post } from './architecture.ts';
import { brass, cream, cupboard, dial, ink, iron, ivory, lamp, pot, red } from './props.ts';
import { bracket } from './lattice.ts';
import { studio } from './studio.ts';
import { journal } from './journal.ts';

function stairs(m: Model) {
	const count = 12,
		run = 2.46 / count,
		rise = (3.39 - 0.53) / count,
		thickness = 0.064;
	// The tiled floor is the starting surface and the loft is the last tread.
	// Each riser meets the underside of its board, behind the projecting lip.
	m.resolution(40, () => {
		for (let i = 1; i < count; i++) {
			const y = 0.53 + rise * i,
				front = 0.68 - run * i;
			const height = rise - thickness;
			m.box(post, -0.16, y - rise + height / 2, front - 0.014, 0.966, height, 0.036);
			m.box(wood(0x864322), -0.16, y - thickness / 2, front - run / 2 - 0.008, 0.978, thickness, run + 0.034);
			m.box(wood(0xe19b52), -0.16, y - thickness / 2, front + 0.013, 0.945, 0.042, 0.017);
		}
	});
	for (const x of [-0.672, 0.329]) {
		m.box(post, x, 1.838, 0.692, 0.135, 2.696, 0.144);
		m.box(wood(0x995023), x, 1.864, 0.765, 0.062, 2.636, 0.019);
		m.box(wood(0x7e3e24), x, 1.827, -0.783, 0.095, 2.577, 2.848);
		m.box(dark, x, 1.89, -0.788, 0.115, 0.113, 2.882);
		m.box(oak, x, 3.404, -0.863, 0.084, 0.082, 1.857);
		m.box(oak, x, 4.166, -0.82, 0.081, 0.077, 1.78);
		for (let j = 0; j < 6; j++) m.box(post, x, 3.802, -1.642 + j * 0.314, 0.048, 0.727, 0.05);
	}
	m.box(dark, -0.172, 2.983, 0.699, 1.197, 0.207, 0.183);
	// Openwork across the stairs keeps the treads visible through the entrance.
	m.box(oak, -0.172, 2.812, 0.816, 1.209, 0.071, 0.109);
	for (const x of [-0.65, 0.302]) m.at(x, 2.797, 0.828, x > 0 ? PI : 0, () => bracket(m, 0.464));
	for (let i = -2; i <= 2; i++)
		m.at(-0.173 + i * 0.18, 2.892, 0.842, [0, 0, PI / 4], () => m.box(oak, 0, 0, 0, 0.123, 0.123, 0.044));
}

const turquoise = metal(0x717e68);
function electricFan(m: Model) {
	m.tube(turquoise, 0, 0.046, 0, 0.218, 0.061, 20, 0.197);
	m.tube(cream, 0, 0.092, 0, 0.078, 0.114);
	m.tube(iron, 0, 0.359, 0, 0.026, 0.565);
	m.tube(turquoise, 0, 0.259, 0, 0.052, 0.296);
	m.at(0, 0.824, 0, [-0.158, 0.304, 0], () => {
		dial(m, turquoise, 0, 0, -0.118, 0.147, 0.212);
		m.part('blades', () => {
			for (let i = 0; i < 3; i++)
				m.at(0, 0, 0.006, [0, 0, (i * PI * 2) / 3], () => {
					m.ball(turquoise, 0.034, 0.144, 0, 0.088, 0.143, 0.027, 10, 6);
				});
		});
		for (let i = 0; i < 18; i++) {
			const x = Math.sin((i * PI) / 9) * 0.303,
				y = Math.cos((i * PI) / 9) * 0.303;
			m.rod(cream, [0, 0, 0.102], [x, y, 0.044], 0.006, 0.006, 4);
		}
		m.at(0, 0, 0, [PI / 2, 0, 0], () =>
			m.lathe(
				cream,
				0,
				0,
				0,
				[
					[0.299, -0.057],
					[0.306, -0.057],
					[0.306, 0.051],
					[0.282, 0.054],
				],
				24,
			),
		);
		dial(m, cream, 0, 0, 0.102, 0.077, 0.047);
		dial(m, turquoise, 0, 0, 0.13, 0.045, 0.01);
	});
}

function teaRoom(m: Model) {
	const rand = random(597);
	for (let j = 0; j < 6; j++)
		for (let i = 0; i < 5; i++) {
			m.box(tone(0x9c9a88, rand(0.9, 1.086)), -3.152 + 0.55 * i, 0.568, 0.989 - 0.568 * j, 0.545, 0.076, 0.563, 0.009);
		}
	// Low square stools with stretcher rails and woven seats.
	for (const [x, z, angle, c] of [
		[-3.068, -0.033, -0.173, 0xbb582c],
		[-1.073, -0.076, 0.11, 0x357370],
		[-2.008, -0.967, 0.061, 0xcd8549],
	]) {
		m.at(x, 0.602, z, angle, () => {
			for (const s of [-1, 1]) {
				for (const v of [-1, 1]) m.box(post, s * 0.171, 0.178, v * 0.17, 0.057, 0.361, 0.057);
				m.box(oak, 0, 0.102, s * 0.17, 0.342, 0.039, 0.041);
				m.box(oak, s * 0.171, 0.131, 0, 0.04, 0.039, 0.34);
			}
			m.box(post, 0, 0.337, 0, 0.497, 0.089, 0.471, 0.021);
			m.box(fabric(c), 0, 0.395, 0, 0.429, 0.053, 0.412, 0.024);
			for (const s of [-1, 1]) m.box(fabric(tone(c, 1.36)), 0, 0.423, s * 0.151, 0.374, 0.006, 0.018);
		});
	}
	m.at(-2.036, 0.866, 0.004, 0.024, () => {
		for (const s of [-1, 1]) {
			for (const v of [-1, 1]) {
				m.box(post, s * 0.566, 0.0775, v * 0.415, 0.086, 0.691, 0.088, 0.009);
				m.box(oak, s * 0.566, -0.214, v * 0.415, 0.104, 0.068, 0.108, 0.016);
				m.at(s * 0.566, 0.35, v * 0.415, s > 0 ? PI : 0, () => bracket(m, 0.238));
			}
			m.box(post, 0, 0.362, s * 0.415, 1.14, 0.098, 0.072);
			m.box(post, s * 0.566, 0.36, 0, 0.071, 0.101, 0.862);
			m.box(oak, s * 0.566, 0.023, 0, 0.063, 0.044, 0.841);
		}
		m.box(dark, 0, 0.418, 0, 1.379, 0.079, 1.061, 0.019);
		m.box(wood(0xa45a33), 0, 0.465, 0, 1.415, 0.047, 1.113, 0.017);
		m.box(wood(0x894829), 0, 0.489, 0, 1.22, 0.005, 0.904);
		// Lacquer tray, celadon teapot and tasting cups.
		m.tube(0x732715, -0.152, 0.507, -0.071, 0.343, 0.035, 24);
		m.tube(0x431f15, -0.152, 0.526, -0.071, 0.327, 0.014, 24);
		const glaze = metal(0x8da994);
		m.lathe(glaze, -0.158, 0.53, -0.09, [
			[0.108, 0.004],
			[0.168, 0.063],
			[0.178, 0.146],
			[0.123, 0.23],
			[0.089, 0.235],
			[0, 0.246],
		]);
		m.tube(glaze, -0.158, 0.783, -0.09, 0.104, 0.026);
		m.ball(0x573c2b, -0.158, 0.813, -0.09, 0.039, 0.033, 0.039);
		m.rod(glaze, [-0.269, 0.662, -0.09], [-0.434, 0.759, -0.06], 0.071, 0.034, 10);
		m.rod(iron, [-0.069, 0.684, -0.033], [0.112, 0.714, 0.155], 0.024, 0.039);
		for (const [x, z] of [
			[-0.421, 0.169],
			[0.23, -0.136],
		]) {
			m.tube(ivory, x, 0.565, z, 0.064, 0.135, 13, 0.08);
			m.tube(0x773f1c, x, 0.635, z, 0.064, 0.01);
			m.tube(0x445f71, x, 0.613, z, 0.079, 0.011);
		}
		m.tube(cream, 0.268, 0.498, 0.259, 0.167, 0.02, 16);
		for (const x of [0.19, 0.279, 0.346]) {
			m.ball(0xf18f24, x, 0.581, x === 0.279 ? 0.201 : 0.301, 0.072, 0.066, 0.073, 9, 6);
			m.ball(0x476433, x, 0.646, x === 0.279 ? 0.201 : 0.301, 0.016, 0.014, 0.014, 5, 3);
		}
	});
	journal(m);
	m.at(-2.994, 0.61, -1.297, 0.04, () => electricFan(m));
	m.box(oak, -1.777, 0.753, -1.86, 1.38, 0.204, 0.437);
	pot(m, -1.438, 0.854, -1.832, 0.163, 0x547576, 0x659240);
	m.lathe(cream, -2.042, 0.854, -1.82, [
		[0.102, 0],
		[0.17, 0.158],
		[0.148, 0.27],
		[0.066, 0.409],
		[0.062, 0.511],
		[0.082, 0.533],
	]);
	for (let i = 0; i < 5; i++) {
		const p: Point = [-2.08 + 0.158 * (i - 2), 1.84 + 0.112 * Math.cos(i * 2), -1.85 + 0.153 * Math.sin(i * 2)];
		m.rod(post, [-2.04, 1.361, -1.821], p, 0.01);
		m.ball(i % 2 ? red : 0xee9850, ...p, 0.069, 0.075, 0.076, 7, 5);
	}
	lamp(m, -1.98, 2.378, 0.348, 0.314, 3.146);
}

function refrigerator(m: Model) {
	m.box(iron, 0, 0.063, 0, 0.711, 0.124, 0.661);
	m.box(turquoise, 0, 1.002, 0, 0.872, 1.892, 0.757, 0.081);
	for (const [y, h] of [
		[0.726, 1.269],
		[1.659, 0.55],
	]) {
		m.box(metal(0x97ac90), 0, y, 0.343, 0.883, h, 0.194, 0.078);
		m.box(iron, -0.316, y > 0.99 ? 1.584 : 1.156, 0.446, 0.052, 0.067, 0.055);
		m.box(cream, -0.178, y > 0.99 ? 1.584 : 1.156, 0.487, 0.326, 0.049, 0.058, 0.021);
	}
	m.at(0.138, 1.226, 0.451, [0, 0, 0.097], () => {
		m.box(ivory, 0, 0, 0, 0.276, 0.346, 0.011);
		for (let j = 0; j < 4; j++) m.box(0x787265, -j * 0.015, 0.046 - 0.041 * j, 0.011, 0.197 - j * 0.029, 0.014, 0.009);
		dial(m, red, 0, 0.136, 0.02, 0.036, 0.017);
	});
	dial(m, brass, -0.196, 1.796, 0.451, 0.052, 0.03);
	dial(m, 0x404564, 0.318, 1.534, 0.451, 0.047, 0.028);
	m.box(cream, 0.185, 1.77, 0.456, 0.242, 0.043, 0.018);
}

function kettle(m: Model) {
	m.lathe(
		metal(0x345453),
		0,
		0,
		0,
		[
			[0.145, 0.028],
			[0.209, 0.072],
			[0.217, 0.162],
			[0.203, 0.238],
			[0.14, 0.307],
			[0.11, 0.322],
		],
		24,
	);
	m.tube(iron, 0, 0.037, 0, 0.174, 0.044, 20);
	m.tube(0xe3a254, 0, 0.32, 0, 0.13, 0.027, 20);
	m.tube(iron, 0, 0.358, 0, 0.049, 0.062);
	m.rod(metal(0x355453), [-0.144, 0.121, 0], [-0.363, 0.321, 0], 0.089, 0.043, 12);
	m.tube(iron, -0.363, 0.32, 0, 0.047, 0.021, 12);
	const arc: Point[] = [];
	for (let j = 0; j < 13; j++) arc.push([0.207 * Math.cos((j * PI) / 12), 0.243 + 0.295 * Math.sin((j * PI) / 12), 0]);
	m.wire(iron, arc, 0.025);
}

function kitchen(m: Model) {
	m.at(0.991, 0.531, -1.693, 0.019, () => refrigerator(m));
	pot(m, 1.089, 2.48, -1.55, 0.138, ivory, 0x84893d);
	cupboard(m, 2.468, 0.53, -1.773, 1.896, 0.859, 0.885, 2);
	m.box(cream, 2.475, 1.402, -1.773, 2, 0.082, 0.952, 0.02);
	m.box(iron, 2.229, 1.447, -1.732, 0.818, 0.028, 0.5, 0.013);
	m.box(metal(0x807b6a), 2.229, 1.464, -1.732, 0.763, 0.016, 0.446);
	m.wire(
		cream,
		[
			[2.24, 1.468, -1.977],
			[2.24, 1.791, -1.977],
			[2.24, 1.841, -1.916],
			[2.24, 1.841, -1.72],
			[2.24, 1.781, -1.72],
		],
		0.028,
		8,
	);
	const rand = random(232);
	for (let i = 0; i < 10; i++)
		for (let j = 0; j < 4; j++) {
			m.box(metal(tone(0xa6b2a1, rand(0.92, 1.067))), 1.577 + i * 0.196, 1.541 + j * 0.179, -2.196, 0.187, 0.17, 0.053);
		}
	m.box(post, 2.471, 2.212, -2.051, 1.932, 0.087, 0.398);
	for (let i = 0; i < 4; i++) {
		m.tube([ivory, 0x6e7d62, 0x9e5126, ivory][i], 1.73 + i * 0.217, 2.388, -2.049, 0.091, 0.254);
		m.tube(oak, 1.73 + i * 0.217, 2.52, -2.049, 0.094, 0.043);
	}
	for (let i = 0; i < 4; i++) m.tube(ivory, 2.913, 2.277 + i * 0.042, -2.048, 0.169, 0.042, 18);
	pot(m, 3.117, 1.45, -1.824, 0.134);
	// Stove and butcher's block facing the porch.
	cupboard(m, 2.364, 0.53, 0.32, 1.914, 0.867, 0.756, 3);
	m.box(pine, 2.36, 1.427, 0.32, 2.021, 0.096, 0.902, 0.025);
	m.box(0x414541, 2.723, 1.513, 0.276, 0.991, 0.092, 0.686, 0.022);
	for (let x of [2.492, 2.961]) {
		m.tube(ink, x, 1.558, 0.286, 0.221, 0.036, 18);
		m.tube(0x464849, x, 1.583, 0.286, 0.154, 0.036, 18);
		dial(m, cream, x, 1.505, 0.63, 0.027, 0.049);
	}
	m.at(2.521, 1.581, 0.283, -0.23, () => kettle(m));
	m.box(oak, 1.756, 1.496, 0.351, 0.606, 0.057, 0.541, 0.026);
	m.lathe(
		cream,
		1.761,
		1.519,
		0.362,
		[
			[0.103, 0],
			[0.155, 0.032],
			[0.21, 0.134],
			[0.223, 0.181],
			[0.19, 0.188],
		],
		16,
	);
	for (let i = 0; i < 5; i++) {
		const x = 1.768 + Math.cos(i * 2.4) * 0.122,
			z = 0.361 + Math.sin(i * 2.4) * 0.094;
		m.ball(i % 2 ? 0x9dbd28 : 0xe56918, x, 1.713, z, 0.068, 0.073, 0.065, 9, 6);
	}
	// Green enamel shade and the bulb inside.
	m.tube(iron, 2.14, 2.881, -0.38, 0.014, 0.527, 6);
	m.lathe(turquoise, 2.14, 2.527, -0.38, [
		[0.327, 0],
		[0.337, 0.031],
		[0.166, 0.192],
		[0.078, 0.22],
		[0.073, 0.31],
		[0, 0.313],
	]);
	m.tube(bulb(0xffd891), 2.14, 2.529, -0.38, 0.313, 0.037, 24);
	m.ball(bulb(0xffdf9d), 2.14, 2.509, -0.38, 0.092);
}

export function rooms(m: Model) {
	studio(m);
	m.resolution(22, () => {
		stairs(m);
		teaRoom(m);
		kitchen(m);
	});
}
