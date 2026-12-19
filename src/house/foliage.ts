import { type Model, PI, type Point, leaf, random, tone, wood } from './model.ts';

type Dice = ReturnType<typeof random>;
const TAU = PI * 2;

function blade(m: Model, color: number, [x, y, z]: Point, az: number, reach: number, rise: number, width: number) {
	const dx = Math.cos(az),
		dz = Math.sin(az);
	const left = width * dz,
		depth = width * dx;
	m.blade(
		color,
		[x, y, z],
		[x + reach * 0.46 * dx - left, y + rise * 0.7 + width * 0.45, z + reach * 0.46 * dz + depth],
		[x + reach * dx, y + rise, z + reach * dz],
		[x + reach * 0.52 * dx + left, y + rise * 0.6, z + reach * 0.52 * dz - depth],
	);
}

export function fern(m: Model, rand: Dice, x: number, y: number, z: number, r: number, color = 0x73a434) {
	for (let i = 0; i < 13; i++) {
		const a = i * 2.4 + rand(-0.13, 0.13);
		blade(
			m,
			tone(color, rand(0.68, 1.15)),
			[x, y, z],
			a,
			r * rand(0.35, 0.99),
			r * (0.3 + i * 0.057),
			r * rand(0.12, 0.21),
		);
	}
}

function cluster(m: Model, rand: Dice, p: Point, w: number, h: number, d: number, c: number, n: number) {
	const [x, y, z] = p;
	m.ball(leaf(tone(c, 0.86)), x, y, z, w * 0.67, h * 0.63, d * 0.66, 7, 4);
	for (let i = 0; i < n; i++) {
		const a = i * 2.4 + rand(-0.28, 0.28);
		const b = rand(-0.86, 1);
		const r = Math.sqrt(1 - b * b) * rand(0.62, 1.13);
		const dx = r * Math.cos(a),
			dz = r * Math.sin(a);
		const size = w * rand(0.31, 0.59);
		blade(
			m,
			tone(c, rand(0.83, 1.25) + 0.21 * b),
			[x + dx * w * 0.94, y + b * h, z + dz * d * 0.94],
			a + rand(-0.9, 0.9),
			size,
			size * rand(-0.56, 0.3),
			size * rand(0.23, 0.51),
		);
	}
}

export function bush(m: Model, rand: Dice, x: number, y: number, z: number, r: number, c: number) {
	for (let i = 0; i < 7; i++) {
		const u = r * rand(0.38, 0.59),
			f = i === 6 ? 0 : 0.5;
		cluster(
			m,
			rand,
			[x + Math.cos(i * 2.4) * r * f, y + (i === 6 ? 0.62 : 0.32) * r, z + Math.sin(i * 2.4) * r * f],
			u,
			u * rand(0.63, 0.91),
			u * rand(0.79, 1.02),
			tone(c, rand(0.85, 1.12)),
			16,
		);
	}
}

// Long, curved whips carry alternating pairs of lance-shaped leaves. The
// outermost strands reach toward the canal and stop clear of the garden wall.
function willowSpray(m: Model, rand: Dice, p: Point, a: number, r: number, color: number) {
	const [x, y, z] = p;
	const l = Math.min(rand(0.716, 2.39) * r * (x < -6.17 ? 1.24 : 0.881), y - (z > 0.31 && x > -6.113 ? 3.17 : 1.39));
	const reach = rand(0.241, 0.58) * r;
	const point = (t: number): Point => {
		const d = reach * Math.sin(t * 2.38) + 0.091 * (Math.sin(t * 4.417 + a) - Math.sin(a));
		return [x + d * Math.cos(a) - 0.117 * t * t, y + 0.104 * Math.sin(t * 6.12) - t * t * l, z + d * Math.sin(a)];
	};
	const count = Math.ceil(l * 7.6 + 6);
	const points = Array.from({ length: count + 1 }, (_, i) => point(i / count));
	const attach = m.stem('willow', points);
	const c = tone(color, rand(0.698, 1.17));
	for (let i = 0; i < count; i++) {
		const t = (i + 1) / count,
			pt = points[i + 1],
			last = points[i];
		attach(
			i + 1,
			() =>
				m.quad(
					leaf(0x78713b),
					last,
					[last[0] + 0.014, last[1], last[2] + 0.007],
					[pt[0] + 0.012, pt[1], pt[2] + 0.007],
					pt,
					true,
				),
			true,
		);
		attach(i + 1, () => {
			for (const s of [-1, 1]) {
				const d = rand(0.151, 0.324) * (0.812 + 0.341 * r);
				blade(
					m,
					tone(c, rand(0.88, 1.21) - t * 0.115),
					pt,
					a + s * rand(0.266, 1.406),
					d * (1 - t * 0.54),
					d * (0.187 - 1.362 * t + rand(-0.446, 0.244)),
					d * rand(0.082, 0.144),
				);
			}
		});
	}
}

export function willow(m: Model) {
	const rand = random(7301);
	const bark = wood(0x41231e);
	function branch(a: Point, b: Point, r: number, t: number) {
		m.between(a, b, (size) =>
			m.lathe(
				tone(bark, rand(0.78, 1.09)),
				0,
				0,
				0,
				[
					[r, -size / 2 - 0.38 * r],
					[t, size / 2 + 0.34 * t],
				],
				r > 0.07 ? 9 : 5,
			),
		);
	}
	const trunk: Point[] = [
		[-4.763, 0, -0.44],
		[-4.799, 0.61, -0.42],
		[-5.214, 1.253, -0.465],
		[-5.106, 2.045, -0.433],
		[-5.347, 2.612, -0.368],
		[-5.232, 3.267, -0.501],
		[-5.613, 4.096, -0.589],
		[-5.412, 4.735, -0.774],
	];
	for (let j = 0; j < 8; j++) {
		const a = (j * TAU) / 8;
		branch(trunk[1], [-4.78 + 0.61 * Math.cos(a), 0.008, -0.44 + 0.514 * Math.sin(a)], 0.143, 0.046);
	}
	for (let i = 1; i < trunk.length; i++) branch(trunk[i - 1], trunk[i], 0.274 - 0.026 * i, 0.246 - 0.026 * i);

	// The willow leans over the garden wall. Staggering the sprays
	// leaves ribbons of open space between the larger branches.
	const fans: [number, Point, Point, number, number][] = [
		[3, [-5.676, 2.669, -0.934], [-6.589, 3.783, -1.425], 0.914, 0x457541],
		[4, [-4.681, 3.434, 0.207], [-4.589, 4.036, 0.611], 0.707, 0x588a3b],
		[4, [-5.751, 3.286, 0.588], [-6.274, 4.153, 1.013], 0.941, 0x719e43],
		[5, [-5.082, 4.088, -1.262], [-5.217, 4.966, -1.919], 0.881, 0x567539],
		[5, [-5.87, 4.164, 0.032], [-6.792, 4.929, 0.095], 0.922, 0x6a963f],
		[6, [-5.7, 4.719, 0.687], [-5.702, 5.482, 1.14], 0.918, 0x86af44],
		[6, [-4.959, 4.689, -0.32], [-4.718, 5.402, 0.17], 0.835, 0x619b41],
		[6, [-5.817, 4.682, -1.287], [-6.319, 5.637, -1.391], 0.812, 0x6c9d4a],
		[7, [-5.552, 5.522, -0.474], [-5.339, 6.239, -0.25], 0.898, 0x94bb43],
		[7, [-5.992, 5.356, 0.092], [-6.273, 5.915, 0.628], 0.847, 0x89ae3e],
	];
	for (const [i, b, p, r, color] of fans) {
		branch(trunk[i], b, 0.137 - i * 0.01, 0.058);
		const fork: Point = [(p[0] + b[0]) / 2, (p[1] + b[1]) / 2, (p[2] + b[2]) / 2];
		branch(b, fork, 0.069, 0.049);
		for (let j = 0; j < 7; j++) {
			const a = 2.4 * j,
				distance = Math.sqrt(j / 7);
			const h = r * (1 - distance) * 0.31;
			const tip: Point = [
				p[0] + r * distance * Math.cos(a),
				p[1] + h + rand(-0.19, 0.17),
				p[2] + r * distance * Math.sin(a),
			];
			const limit = tip[1] > 4.48 ? -4.31 : -3.83;
			if (tip[2] < 1.96) tip[0] = Math.min(tip[0], limit - 0.36 * r);
			const split: Point = [(tip[0] + fork[0]) * 0.5, (tip[1] + fork[1]) * 0.5 - 0.09, (tip[2] + fork[2]) * 0.5];
			branch(fork, split, 0.028, 0.018);
			branch(split, tip, 0.018, 0.008);
			for (let k = 0; k < 2; k++) willowSpray(m, rand, tip, a + rand(-1.184, 1.184), r, color);
			cluster(m, rand, tip, 0.378 * r, 0.216 * r, 0.326 * r, color, 26);
		}
	}
}

export function bamboo(m: Model, x: number, z: number, h: number, seed: number) {
	const rand = random(seed);
	for (let i = 0; i < 7; i++) {
		const theta = i * 2.4,
			dx = rand(0.12, 0.39) * Math.cos(theta),
			dz = rand(0.12, 0.39) * Math.sin(theta);
		const ht = h * rand(0.616, 1.121);
		const pt = (j: number): Point => [x + dx * (0.6 + j * 0.112), 0.005 + ht * j * 0.111, z + dz * (0.71 + j * 0.108)];
		const attach = m.stem(
			'bamboo',
			Array.from({ length: 10 }, (_, j) => pt(j)),
		);
		const c = tone(0x6f8136, rand(0.71, 1.19));
		for (let j = 1; j <= 9; j++) {
			attach(j, () => m.rod(c, pt(j - 1), pt(j), 0.041, 0.037, 6), true);
			attach(j, () => {
				m.tube(0xa1a45d, ...pt(j), 0.048, 0.033, 7);
				if (j < 3 || rand() < 0.26) return;
				const a = theta + j * 2.4;
				const [u, v, w] = pt(j);
				const b: Point = [u + Math.cos(a) * 0.253, v + rand(0.183, 0.37), w + Math.sin(a) * 0.253];
				m.rod(c, pt(j), b, 0.017, 0.009, 5);
				for (let k = 0; k < 9; k++)
					blade(
						m,
						tone(0x497934, rand(0.749, 1.375)),
						b,
						a + rand(-1.882, 1.882),
						rand(0.19, 0.539),
						rand(-0.273, 0.207),
						rand(0.024, 0.067),
					);
			});
		}
	}
}
