import { type Model, type Point, PI, random, tile, tone, wood } from './model.ts';

const charcoal = tile(0x35383a);
const cap = tile(0x50575a);
const timber = wood(0x44271c);
const bays = 36;
const rows = 10;

// Each half is built from the ridge out to the drip tiles. The two ends fan
// outwards and lift, so the eave curves in plan as well as in elevation.
function roofPoint(i: number, j: number, offset = 0): Point {
	const u = (i * 2) / bays - 1;
	const v = j / rows;
	const tip = u ** 6;
	return [
		u * (4.02 + 0.14 * v + 0.48 * tip * v ** 3),
		6.22 + 1.47 * (1 - v) ** 1.76 + tip * (0.13 + 0.65 * v ** 3) + offset,
		2.42 * v + 0.28 * tip * v ** 4,
	];
}

function slope(m: Model, rand: ReturnType<typeof random>) {
	for (let i = 0; i <= bays; i++) {
		for (let j = 0; j < rows; j++) {
			const a = roofPoint(i, j);
			const b = roofPoint(i, j + 1);
			if (i < bays) {
				const lower = roofPoint(i + 1, j + 1);
				const upper = roofPoint(i + 1, j);
				// The bent pans are overlapped, with a thin exposed lip catching the light.
				const lip: Point = [b[0], b[1] + 0.023, b[2]];
				const other: Point = [lower[0], lower[1] + 0.023, lower[2]];
				const tint = rand(0.89, 1.085);
				m.quad(tile(tone(0x454e52, tint)), a, lip, other, upper);
				m.quad(charcoal, b, lower, other, lip);
				m.quad(
					timber,
					roofPoint(i, j, -0.105),
					roofPoint(i + 1, j, -0.105),
					roofPoint(i + 1, j + 1, -0.105),
					roofPoint(i, j + 1, -0.105),
				);
			}
			// Rows of overlapping half-round caps, thicker towards the low end.
			m.between(roofPoint(i, j, 0.033), roofPoint(i, j + 1, 0.033), (length) => {
				m.lathe(
					tile(tone(0x566064, rand(0.9, 1.07))),
					0,
					0,
					0,
					[
						[0.051, -length / 2 - 0.014],
						[0.063, length / 2 + 0.019],
					],
					9,
				);
			});
			if (i % 2 === 0) {
				// Share the four corners at each bend instead of overlapping timbers.
				const corner = (row: number, side: number, bottom: boolean): Point => {
					const [x, y, z] = roofPoint(i, row, bottom ? -0.194 : -0.105);
					return [x + side * 0.0405, y, z];
				};
				const left = corner(j, -1, true),
					right = corner(j, 1, true);
				const nextLeft = corner(j + 1, -1, true),
					nextRight = corner(j + 1, 1, true);
				m.quad(timber, left, right, nextRight, nextLeft);
				m.quad(timber, left, nextLeft, corner(j + 1, -1, false), corner(j, -1, false));
				m.quad(timber, right, corner(j, 1, false), corner(j + 1, 1, false), nextRight);
			}
			if (i === 0 || i === bays) {
				// Pale mortar beneath the raised verge on each gable.
				m.between(roofPoint(i, j, -0.059), roofPoint(i, j + 1, -0.059), (length) =>
					m.box(0xe3e0cd, 0, 0, 0, 0.152, length + 0.027, 0.203),
				);
				m.rod(charcoal, roofPoint(i, j, 0.099), roofPoint(i, j + 1, 0.099), 0.119, 0.123, 12);
			}
		}
		const [x, y, z] = roofPoint(i, rows);
		if (i < bays) {
			const next = roofPoint(i + 1, rows);
			m.quad(timber, [x, y - 0.21, z], [next[0], next[1] - 0.21, next[2]], next, [x, y, z], true);
			m.rod(wood(0x885638), roofPoint(i, rows, -0.168), roofPoint(i + 1, rows, -0.168), 0.029);
			m.rod(charcoal, roofPoint(i, rows, -0.035), roofPoint(i + 1, rows, -0.035), 0.059);
			const cx = (x + next[0]) / 2,
				cy = (y + next[1]) / 2,
				cz = (z + next[2]) / 2 + 0.021;
			m.quad(
				tile(0x4c5051),
				[x, y, z + 0.016],
				[cx - 0.025, cy - 0.116, cz],
				[cx + 0.025, cy - 0.116, cz],
				[next[0], next[1], next[2] + 0.016],
				true,
			);
		}
		// Circular tile ends alternate with the small, pointed drip tiles.
		m.at(x, y + 0.016, z, [PI / 2, 0, 0], () => {
			m.tube(charcoal, 0, 0, 0, 0.082, 0.069, 12);
			m.tube(tile(0x737973), 0, 0.036, 0, 0.058, 0.012, 12);
			m.tube(tile(0x393c3a), 0, 0.045, 0, 0.042, 0.011, 8);
		});
	}
	for (const sign of [-1, 1]) {
		const [x, y, z] = roofPoint(sign < 0 ? 0 : bays, rows);
		m.wire(
			charcoal,
			[
				[x, y + 0.088, z],
				[x + sign * 0.052, y + 0.136, z + 0.106],
				[x + sign * 0.117, y + 0.28, z + 0.19],
			],
			0.094,
			10,
		);
		m.rod(cap, [x + sign * 0.117, y + 0.28, z + 0.19], [x + sign * 0.171, y + 0.404, z + 0.227], 0.093, 0.026, 12);
	}
}

function ridge(m: Model) {
	const height = (x: number) => 7.807 + 0.147 * (x / 4) ** 6 + 0.24 * Math.max(0, (Math.abs(x) - 3.19) / 0.96) ** 2;
	for (let i = 0; i < 32; i++) {
		const start = (i - 16) * 0.259,
			end = start + 0.259;
		// Taper the mortar to the raised tile at each end of the ridge.
		const bottom = (x: number) => 7.624 + 0.121 * (x / 4) ** 6;
		const a = Math.max(-4.046, start),
			b = Math.min(4.046, end);
		for (const z of [-0.132, 0.132])
			m.quad(charcoal, [a, bottom(a), z], [b, bottom(b), z], [b, height(b), z], [a, height(a), z], true);
		// A continuous ridge with an inlaid stripe. Join adjacent strips edge to
		// edge so the colour at the joins doesn't depend on the viewing angle.
		const band = (c: number, y1: number, z1: number, y2: number, z2: number) => {
			m.quad(
				c,
				[start, height(start) + y1, z1],
				[end, height(end) + y1, z1],
				[end, height(end) + y2, z2],
				[start, height(start) + y2, z2],
			);
		};
		for (const side of [-1, 1]) {
			const z = side * 0.159;
			const levels = [-0.113, 0.022, 0.082, 0.113];
			if (side < 0) levels.reverse();
			for (const [j, color] of [charcoal, 0xc5c4b4, charcoal].entries()) band(color, levels[j], z, levels[j + 1], z);
			band(charcoal, levels[3], z, levels[3], -z);
		}
		m.rod(cap, [start - 0.009, height(start) + 0.173, 0], [end + 0.009, height(end) + 0.173, 0], 0.117, 0.123, 12);
	}
	for (const s of [-1, 1]) {
		const x = s * 4.144,
			y = height(x);
		m.quad(
			charcoal,
			[x, y - 0.113, 0.159 * s],
			[x, y - 0.113, -0.159 * s],
			[x, y + 0.113, -0.159 * s],
			[x, y + 0.113, 0.159 * s],
		);
		m.at(s * 4.1, height(4.1), 0, 0, () => {
			m.rod(charcoal, [-s * 0.128, -0.292, 0], [-s * 0.063, 0.003, 0], 0.081, 0.142, 12);
			m.rod(charcoal, [-s * 0.135, 0.018, 0], [s * 0.074, 0.364, 0], 0.171, 0.106, 10);
			m.rod(cap, [s * 0.073, 0.345, 0], [s * 0.072, 0.513, 0], 0.118, 0.029, 12);
		});
	}
}

export function roof(m: Model) {
	const rand = random(777);
	m.resolution(12, () => {
		for (const angle of [0, PI]) m.at(0, 0, -0.5, angle, () => slope(m, rand));
		m.at(0, 0, -0.5, 0, () => ridge(m));
	});
}
