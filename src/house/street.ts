import { Path, ShapeUtils } from 'three';
import { type Model, type Point, PI, random, tile, tone, wood } from './model.ts';
import { glaze, shapes } from './monogram.ts';
import { dark, oak, plaster, post } from './architecture.ts';
import { brass, dial, pot, silkLantern } from './props.ts';
import { bracket, screen } from './lattice.ts';
import { bush } from './foliage.ts';

function awning(m: Model, x: number, y: number, width: number) {
	m.at(x, y, 0.281, [0.204, 0, 0], () => {
		m.box(post, 0, 0, 0, width - 0.044, 0.11, 0.618);
		const count = Math.round(width / 0.221);
		for (let i = 0; i < count; i++) {
			const tx = width * ((i + 0.5) / count - 0.5);
			m.box(tile(0x434d56), tx, 0.061, 0, width / count, 0.046, 0.64);
			m.rod(tile(0x545e68), [tx, 0.091, -0.321], [tx, 0.091, 0.323], 0.034, 0.042, 8);
		}
		for (const s of [-1, 1]) m.box(dark, (width / 2 - 0.277) * s, -0.065, 0, 0.114, 0.164, 0.486);
	});
}

function plaque(m: Model) {
	m.at(0, 0, 0, [PI / 2, 0, 0], () => {
		m.tube(dark, 0, 0, 0, 0.378, 0.092, 48);
		m.tube(brass, 0, 0.049, 0, 0.357, 0.022, 48);
		m.lathe(0xfff1d2, 0, 0, 0, [[0.343, 0.051], [0.343, 0.073]], 64);
	});
	m.resolution(160, () => m.disc(0xfff1d2, 0.343, 0.073, 64));

	for (const { color, points: [start, ...segments] } of shapes) {
		const paint = glaze[color];
		// The orange patches and eyelids sit just proud of the darker enamel.
		const base = color === 'fur' ? 0.073 : 0.084;
		const front = color === 'fur' ? 0.084 : 0.087;
		const path = new Path();
		path.moveTo(...start);
		for (const segment of segments) {
			if (segment.length === 2) path.lineTo(...segment);
			else if (segment.length === 4) path.quadraticCurveTo(...segment);
			else path.bezierCurveTo(...segment);
		}
		// Convert the SVG's downward Y axis into the wall's upward Y axis.
		const outline = path.getPoints(8);
		if (outline[0].equals(outline[outline.length - 1])) outline.pop();
		for (const p of outline) p.set((p.x - 50) * 0.0055, (50 - p.y) * 0.0055);
		if (ShapeUtils.isClockWise(outline)) outline.reverse();
		const face = outline.map<Point>(({ x, y }) => [x, y, front]);
		for (const [a, b, c] of ShapeUtils.triangulateShape(outline, [])) {
			m.quad(paint, face[a], face[b], face[c], face[c]);
		}
		face.forEach((a, i) => {
			const b = face[(i + 1) % face.length];
			m.quad(paint, [a[0], a[1], base], [b[0], b[1], base], b, a);
		});
	}
}

function doorPull(m: Model, x: number) {
	dial(m, brass, x, 1.57, 0.214, 0.133, 0.04, 8);
	dial(m, dark, x, 1.57, 0.237, 0.097, 0.036);
	m.ball(brass, x, 1.57, 0.269, 0.071, 0.057, 0.06, 10, 6);
	const ring: Point[] = [];
	for (let j = 0; j <= 16; j++)
		ring.push([x + 0.081 * Math.sin((j * PI) / 8), 1.491 + 0.093 * Math.cos((j * PI) / 8), 0.298]);
	m.wire(brass, ring, 0.016, 6);
}

function entrance(m: Model) {
	m.box(dark, 0, 1.532, 0.045, 1.943, 2.44, 0.129);
	for (const s of [-1, 1]) {
		const x = s * 0.431;
		m.box(wood(0x884126), x, 1.473, 0.126, 0.852, 2.158, 0.089);
		for (const [y, h] of [
			[0.84, 0.586],
			[1.879, 1.04],
		]) {
			m.box(post, x, y, 0.174, 0.661, h, 0.049, 0.024);
			m.box(wood(0x9b4a2a), x, y, 0.204, 0.587, h - 0.085, 0.035, 0.017);
		}
		m.box(dark, s * 0.943, 1.491, 0.079, 0.156, 2.532, 0.276);
		m.box(0x7e7b70, s * 0.943, 0.458, 0.132, 0.233, 0.352, 0.367, 0.022);
		doorPull(m, s * 0.188);
		for (const y of [0.628, 1.226, 2.29]) dial(m, brass, s * 0.742, y, 0.225, 0.037, 0.037, 10);
		m.at(s * 0.91, 2.704, 0.234, s === 1 ? PI : 0, () => bracket(m, 0.547));
	}
	m.box(oak, 0, 2.628, 0.106, 2.204, 0.132, 0.227);
	for (let j = -1; j <= 1; j++) {
		m.at(0.419 * j, 2.626, 0.235, [0, 0, PI / 4], () => m.box(post, 0, 0, 0, 0.172, 0.172, 0.111));
		dial(m, brass, 0.419 * j, 2.626, 0.301, 0.044, 0.025, 8);
	}
	m.box(0x958f81, 0, 0.132, 0.32, 2.323, 0.199, 0.847, 0.035);
	m.box(0xb5ae9d, 0, 0.27, 0.203, 2.137, 0.155, 0.656, 0.024);
	m.box(oak, 0, 0.372, 0.172, 1.87, 0.061, 0.482);
	awning(m, 0, 2.873, 3.163);
	m.at(-1.5, 1.877, 0.117, 0, () => plaque(m));
	silkLantern(m, 1.236, 2.1, 0.422, 0.305, 2.781);
}

export function street(m: Model) {
	const rand = random(74);
	m.resolution(16, () =>
		m.at(0, 0, -2.454, PI, () => {
			for (let j = 0; j < 4; j++) {
				const count = 10 + (j % 2);
				const width = 7.31 / count;
				for (let i = 0; i < count; i++) {
					const x = (i - (count - 1) / 2) * width;
					if (Math.abs(x + 1.41) > 0.959)
						m.box(tone(0x787872, rand(0.855, 1.116)), x, 0.123 + 0.168 * j, 0.084, width - 0.009, 0.163, 0.148);
				}
			}
			// Continuous plaster with two through windows and a stone footing.
			m.resolution(36, () => m.box(plaster, -1.55, 3.225, 0.009, 4.25, 5.298, 0.082));
			m.box(plaster, 3.495, 3.225, 0.009, 0.36, 5.298, 0.082);
			for (const [y, h] of [
				[0.729, 0.448],
				[3.225, 1.138],
				[5.691, 0.354],
			]) {
				m.box(plaster, 1.945, y, 0.009, 2.74, h, 0.082);
			}
			m.box(dark, 0, 5.846, 0.12, 7.269, 0.166, 0.204);
			m.at(-1.41, 0, 0.061, 0, () => entrance(m));
			m.at(-1.514, 4.661, 0.083, 0, () => screen(m, 3.028, 1.694, 5));
			for (const y of [1.801, 4.661]) {
				// The rear paper windows run through the wall. Add only a surround outside.
				for (const s of [-1, 1]) {
					m.box(post, 1.957 + s * 1.379, y, 0.049, 0.118, 1.859, 0.204);
					m.box(post, 1.957, y + s * 0.891, 0.049, 2.862, 0.113, 0.21);
				}
			}
			for (const x of [-3.49, 0.428, 3.49])
				for (const s of [-1, 1]) {
					if (Math.abs(x) > 1 && x * s > 0) continue;
					m.at(x, 5.788, 0.149, s === 1 ? 0 : PI, () => bracket(m, 0.806));
				}
			awning(m, 1.939, 2.873, 3.263);
			m.box(0x848177, 1.955, 0.843, 0.18, 2.954, 0.107, 0.441, 0.019);
			for (const x of [0.806, 1.225, 2.792]) pot(m, x, 0.899, 0.238, 0.175, x > 2 ? 0x56797d : 0xad6338);
			for (let j = 0; j < 5; j++)
				bush(m, rand, 0.275 + j * 0.733, 0.078, 0.407, rand(0.227, 0.371), j % 2 ? 0x426932 : 0x86a142);
			pot(m, -2.734, 0.041, 0.354, 0.291, 0x658381);
			bush(m, rand, -3.327, 0.062, 0.447, 0.41, 0x637727);
		}),
	);
}
