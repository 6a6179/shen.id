import { type Model, type Point, PI, random, tile, tone } from './model.ts';
import { bamboo, bush, fern, willow } from './foliage.ts';
import { plaster } from './architecture.ts';
import { plumWindow } from './plum.ts';
import { pot } from './props.ts';
import { fish } from './carp.ts';

function gardenWall(m: Model) {
	// One continuous chart for the limewash. No radial seams between
	// independently sampled wedges of shadow under the roof.
	m.resolution(68, () => m.box(plaster, 0, 0, 0, 2.544, 2.544, 0.134));
	m.resolution(34, () => {
		m.at(0, 0.115, 0, 0, () => plumWindow(m));
		m.box(0x696966, 0, -0.869, 0.104, 2.206, 0.088, 0.356, 0.014);
		m.box(0xada899, 0, -0.822, 0.114, 2.316, 0.079, 0.396, 0.011);
		m.box(0x78786f, 0, -1.163, 0, 2.551, 0.223, 0.245, 0.01);
		m.box(0x9c9b91, 0, -1.042, 0, 2.565, 0.046, 0.271, 0.009);
	});
	pot(m, 0.661, -1.274, 0.411, 0.229, 0x336966, 0x668939);
	pot(m, 0.304, -1.274, 0.501, 0.136, 0x995438, 0x869442);

	const cap = tile(0x394244);
	m.box(0x525250, 0, 1.266, 0, 2.631, 0.082, 0.318, 0.017);
	const rise = (i: number) => 0.081 * (i / 7) ** 4;
	for (let i = -7; i <= 7; i++) {
		const x = i * 0.179,
			dy = rise(i);
		// Back the tile joints with mortar all the way up to the ridge.
		m.box(0x464943, x, 1.35 + dy / 2, 0, 0.179, 0.147 + dy, 0.14);
		for (const s of [-1, 1]) {
			m.at(x, 1.389 + dy, s * 0.145, [s * 0.316, 0, 0.259 * (i / 7) ** 3], () => {
				m.box(cap, 0, 0, 0, 0.174, 0.059, 0.272);
				m.rod(tile(0x51595b), [0, 0.033, -0.161], [0, 0.033, 0.161], 0.041, 0.046, 8);
			});
		}
		m.rod(cap, [x - 0.094, 1.482 + rise(i - 0.5), 0], [x + 0.094, 1.482 + rise(i + 0.5), 0], 0.066, 0.066, 12);
	}
}

function gardenBeds(m: Model) {
	const rand = random(262);
	for (const [x, z, r, c] of [
		[-5.064, -2.478, 0.663, 0x709139],
		[-4.268, -1.567, 0.59, 0x517736],
		[-5.746, -0.553, 0.56, 0x53692f],
		[-5.5, 0.696, 0.566, 0x879638],
		[-4.151, 0.774, 0.433, 0x406632],
		[-3.873, 1.868, 0.39, 0x486631],
		[-5.853, 2.022, 0.331, 0x638542],
		[4.605, 1.762, 0.541, 0x698d34],
		[4.527, -1.998, 0.537, 0x527031],
		[4.242, -2.753, 0.427, 0x8a9c46],
	])
		bush(m, rand, x, 0.068, z, r, c);
	for (let i = 0; i < 63; i++) {
		const x = rand() > 0.5 ? rand(-6.07, -3.88) : rand(3.888, 5.117);
		const z = rand(-3.131, 2.313);
		if (x < -3 && z > 0.443 && Math.abs(x + 4.86) < 0.778) continue;
		if (rand() < 0.62) fern(m, rand, x, 0.029, z, rand(0.147, 0.337), rand() < 0.45 ? 0x98a63f : 0x487033);
		else {
			const r = rand(0.038, 0.169);
			m.ball(tone(0xa8a99c, rand(0.68, 1.085)), x, 0.056, z, r, r * 0.621, r * 0.783, 7, 4);
		}
	}
	for (const [x, z, r] of [
		[-4.868, 0.654, 0.314],
		[-4.734, 0.227, 0.28],
		[-4.43, -0.162, 0.308],
		[-4.253, -0.602, 0.277],
		[4.21, 1.92, 0.309],
		[4.11, 1.466, 0.274],
		[4.3, 0.978, 0.282],
	]) {
		m.tube(0xaaa998, x, 0.053, z, r * 0.76, 0.089, 7, r * 0.712);
	}
	// Vertical, weathered limestone pierced by a small opening.
	m.at(4.631, 0.023, 1.503, 0.321, () => {
		const rock = (x: number, y: number, z: number, r: number, h: number, a: number) => {
			m.at(x, y, z, [rand(-0.162, 0.214), rand(-0.449, 0.48), a], () =>
				m.ball(tone(0x777c77, rand(0.845, 1.243)), 0, 0, 0, r, h, 0.69 * r, 6, 5),
			);
		};
		rock(0, 0.178, 0, 0.483, 0.311, 0.05);
		rock(-0.27, 0.511, 0.01, 0.172, 0.491, 0.218);
		rock(0.181, 0.529, -0.09, 0.176, 0.421, -0.292);
		rock(0.104, 0.892, -0.064, 0.356, 0.203, 0.486);
		rock(0.18, 1.083, -0.155, 0.248, 0.329, -0.306);
		rock(-0.224, 0.315, 0.143, 0.158, 0.237, -0.176);
		rock(0.309, 1.32, -0.19, 0.124, 0.202, -0.214);
	});
	bamboo(m, -5.729, 0.043, 2.133, 171);
	bamboo(m, 4.436, -2.608, 3.316, 711);
	bamboo(m, -5.387, -2.519, 2.993, 489);
}

function canal(m: Model) {
	const rand = random(225);
	// One willow leaf drifts down and touches off a ripple. Bake the leaf
	// over the canal where its underside catches the cooler reflected light.
	m.part('fallingLeaf', () =>
		m.at(-3.55, 1.824, 3.299, 0, () => {
			for (const s of [-1, 1]) {
				m.quad(
					0xacc74c,
					[-0.125, 0.021, 0],
					[-0.009, 0.013, 0.039 * s],
					[0.064, 0.01, 0.024 * s],
					[0.101, -0.026, 0],
					true,
				);
			}
		}),
	);
	for (const [x, z, r] of [
		[-5.531, 3.177, 0.245],
		[-5.868, 3.519, 0.164],
		[-5.061, 3.394, 0.31],
		[-4.653, 3.122, 0.192],
		[-4.264, 3.253, 0.119],
		[-1.042, 2.983, 0.19],
		[-0.731, 3.188, 0.124],
		[3.847, 3.04, 0.209],
		[4.187, 3.433, 0.251],
		[4.628, 3.126, 0.32],
		[4.954, 3.675, 0.151],
	]) {
		m.at(x, -0.009, z, [rand(-0.05, 0.052), rand(-PI, PI), rand(-0.071, 0.055)], () => {
			const c = tone(0x548044, rand(0.917, 1.319));
			const rim = (a: number): Point => [r * Math.cos(a), 0.024, r * Math.sin(a)];
			for (let j = 0; j < 15; j++) {
				const a = (j * PI) / 8;
				m.quad(tone(c, rand(0.912, 1.06)), [0, 0, 0], rim(a + PI / 8), rim(a), rim(a), true);
			}
		});
	}
	for (const [x, z] of [
		[-5.365, 3.361],
		[4.443, 3.349],
	]) {
		m.tube(0x48743e, x, 0.042, z, 0.011, 0.172);
		for (let j = 0; j < 12; j++)
			m.at(x, 0.114, z, [0, j * 2.4, 0], () => {
				m.at(0.058, 0.04, 0, [0, 0, j < 7 ? -0.81 : -0.363], () =>
					m.ball(j < 7 ? 0xf99b97 : 0xffddc5, 0, 0, 0, 0.049, 0.133, 0.043, 6, 4),
				);
			});
		m.ball(0xffc558, x, 0.22, z, 0.056, 0.048, 0.056, 8, 5);
	}
	for (let j = 0; j < 62; j++) {
		const x = -5.991 + rand() ** 1.286 * 4.171,
			z = rand(1.843, 3.96);
		// Water, quay, porch pavers and the low patch of grass under the window.
		const y = z > 2.679 ? -0.009 : z > 2.355 ? 0.146 : x > -3.708 && z < 2.27 ? 0.52 : 0.033;
		const r = rand(0.021, 0.056);
		m.at(x, y, z, rand(0, PI), () =>
			m.quad(
				j % 4 ? 0x98a536 : 0xd6ad35,
				[-r, 0, 0],
				[0, 0.003, r * 0.694],
				[r, 0.004, 0],
				[0, 0.008, -r * 0.71],
				true,
			),
		);
	}
}

export function garden(m: Model) {
	m.resolution(10, () => {
		willow(m);
		m.at(-4.862, 1.303, 1.381, 0, () => gardenWall(m));
		gardenBeds(m);
		canal(m);
		fish(m);
	});
}
