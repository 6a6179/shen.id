import { type Model, PI, bulb, glow, linen, metal, random, tone, wood } from './model.ts';
import { dark, oak, post } from './architecture.ts';
import { fern } from './foliage.ts';

export const ivory = 0xf4e3bf;
export const iron = metal(0x35312e);
export const brass = metal(0xcf913f);
export const cream = metal(0xe9d9ad);
export const red = metal(0xc8381b);
export const ink = 0x1e2123;

export function dial(m: Model, c: number, x: number, y: number, z: number, radius: number, depth: number, steps = 16) {
	m.at(x, y, z, [PI / 2, 0, 0], () => m.tube(c, 0, 0, 0, radius, depth, steps));
}

export function pot(m: Model, x: number, y: number, z: number, r: number, body = 0xb95428, color = 0x448335) {
	const rand = random(Math.round((x + y + z) * 1e4));
	m.lathe(
		body,
		x,
		y,
		z,
		[
			[0.67 * r, 0],
			[0.86 * r, 0.96 * r],
			[r, 0.96 * r],
			[r, 1.19 * r],
			[0.85 * r, 1.2 * r],
		],
		12,
	);
	m.tube(0x463727, x, y + 1.1 * r, z, r * 0.857, 0.067 * r, 10);
	fern(m, rand, x, y + r * 1.11, z, r * 1.62, color);
	fern(m, rand, x, y + r * 1.32, z, r * 1.27, tone(color, 1.21));
}

function tassel(m: Model, length: number) {
	const silk = linen(0xda2618);
	m.tube(brass, 0, -0.05, 0, 0.016, 0.126);
	m.ball(brass, 0, -0.108, 0, 0.049, 0.06, 0.049, 9, 6);
	m.tube(silk, 0, -0.14 - length / 2, 0, 0.057, length, 12, 0.029);
	m.tube(brass, 0, -0.18, 0, 0.039, 0.02, 12);
}

// Warm hexagonal silk shades above the tea table and bed.
export function lamp(m: Model, x: number, y: number, z: number, r: number, ceiling: number) {
	m.tube(iron, x, (y + ceiling) / 2, z, 0.013, ceiling - y, 6);
	m.at(x, y, z, 0.19, () => {
		m.tube(bulb(0xffcf78), 0, 0, 0, r, r * 1.43, 6);
		for (const s of [-1, 1]) {
			m.tube(dark, 0, s * r * 0.728, 0, r * 1.084, r * 0.116, 6);
			m.tube(brass, 0, s * r * 0.806, 0, r * 0.897, r * 0.06, 6);
			m.tube(post, 0, s * r * 0.862, 0, r * 0.71, r * 0.083, 6);
			m.lathe(
				oak,
				0,
				s * r * 0.512,
				0,
				[
					[r + 0.007, -0.009],
					[r + 0.007, 0.009],
				],
				6,
			);
		}
		for (let i = 0; i < 6; i++) {
			const a = (i * PI) / 3;
			m.tube(post, Math.cos(a) * r, 0, Math.sin(a) * r, 0.019, r * 1.51, 6);
		}
		m.at(0, -r * 0.9, 0, 0, () => tassel(m, r * 0.47));
	});
}

// The bamboo frame follows the curved profile of the red silk.
export function silkLantern(m: Model, x: number, y: number, z: number, r: number, ceiling: number) {
	m.tube(iron, x, (ceiling + y) / 2, z, 0.016, ceiling - y, 6);
	m.at(x, y, z, 0, () => {
		const rib: [number, number][] = [];
		for (let j = -5; j <= 5; j++) rib.push([r * Math.cos(j * 0.226), 0.844 * r * Math.sin(j * 0.226)]);
		m.lathe(glow(0xc92112), 0, 0, 0, rib, 36);
		for (let i = 0; i < 12; i++)
			m.lathe(
				glow(0xfb7330),
				0,
				0,
				0,
				rib.map(([w, h]) => [w + 0.004, h]),
				1,
				0.036,
				(i * PI) / 6,
			);
		for (const s of [-1, 1]) {
			m.tube(dark, 0, s * 0.831 * r, 0, r * 0.467, r * 0.154, 16);
			m.tube(brass, 0, s * 0.769 * r, 0, r * 0.503, r * 0.074, 16);
			m.tube(brass, 0, s * 0.921 * r, 0, r * 0.402, r * 0.052, 16);
		}
		m.at(0, -0.926 * r, 0, 0, () => tassel(m, r * 0.778));
	});
}

const covers = [0x334a58, 0x859582, 0xb54429, 0xd4973e, 0xf2e4c8, 0x30615a, 0xbe542e, 0x66808e, 0x604251];

export function books(
	m: Model,
	seed: number,
	x: number,
	y: number,
	z: number,
	count: number,
	height: number,
	stack = false,
) {
	const rand = random(seed);
	m.at(x, y, z, 0, () => {
		let cursor = 0;
		for (let i = 0; i < count; i++) {
			const c = covers[Math.floor(rand(0, covers.length))];
			const w = rand(0.045, 0.109),
				h = rand(0.72, 1.03) * height,
				d = h * 0.72;
			const draw = () => {
				m.box(c, 0, 0, 0, w, h, d);
				m.box(ivory, 0, h * 0.5, 0.006, w * 0.77, 0.005, d * 0.85);
				m.box(tone(ivory, rand(0.74, 1)), 0, h * 0.238, d * 0.502, w * 0.72, 0.022, 0.004);
				if (rand() < 0.58) m.box(0xe3ae50, 0, -h * 0.345, d * 0.504, w * 0.96, 0.012, 0.004);
			};
			if (stack) m.at(rand(-0.035, 0.035), cursor + w * 0.5, 0, [0, rand(-0.18, 0.18), PI / 2], draw);
			else m.at(cursor + w * 0.5, h * 0.5, rand(-0.025, 0.016), 0, draw);
			cursor += w + 0.006;
		}
	});
}

export function cupboard(m: Model, x: number, y: number, z: number, w: number, h: number, d: number, count = 2) {
	// The cap owns the entire top surface, including the shadow under the radio.
	const cap = 0.03,
		body = h - cap,
		drawer = body / count;
	m.box(post, x, y + body / 2, z, w, body, d);
	for (let i = 0; i < count; i++) {
		const Y = y + drawer * (i + 0.5);
		m.box(wood(0x874424), x, Y, z + d / 2, w - 0.054, drawer - 0.026, 0.053);
		m.box(oak, x, Y, z + d / 2 + 0.02, w - 0.105, drawer - 0.086, 0.018);
		m.box(iron, x, Y + 0.023, z + d / 2 + 0.048, Math.min(w * 0.28, 0.215), 0.033, 0.052);
	}
	m.resolution(48, () => m.box(oak, x, y + h - cap / 2, z, w + 0.048, cap, d + 0.048, 0.005));
}

export function cup(m: Model, x: number, y: number, z: number, c: number) {
	m.lathe(c, x, y, z, [
		[0.065, 0],
		[0.073, 0.024],
		[0.074, 0.145],
		[0.069, 0.151],
		[0.06, 0.143],
		[0.06, 0.126],
	]);
	m.tube(0x492514, x, y + 0.122, z, 0.06, 0.009, 16);
	m.at(x + 0.073, y + 0.083, z, [PI / 2, 0, 0], () => {
		m.lathe(
			c,
			0,
			0,
			0,
			[
				[0.039, -0.011],
				[0.055, -0.01],
				[0.055, 0.01],
				[0.039, 0.01],
			],
			10,
			PI,
			-PI * 0.5,
		);
	});
}
