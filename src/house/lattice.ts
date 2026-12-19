import { type Model, type Point, PI, glass, wood } from './model.ts';

const walnut = wood(0x42271f);
const chestnut = wood(0x663523);

function border(m: Model, w: number, h: number, r: number, depth: number, color: number) {
	for (const side of [-1, 1]) {
		m.box(color, (side * w) / 2, 0, 0, r, h + r, depth);
		m.box(color, 0, (side * h) / 2, 0, w - r, r, depth);
	}
}

// Build each divider just once. Adjacent panels share it and both ends of
// every horizontal bar finish at the inside edge of the stile.
export function screen(m: Model, w: number, h: number, leaves = 4, sill = true) {
	const frame = 0.088,
		divider = 0.051,
		dx = w / leaves;
	m.box(glass(0xffedbe), 0, 0, 0, w - 0.068, h - 0.068, 0.035);
	border(m, w, h, frame, 0.119, walnut);
	for (let i = 1; i < leaves; i++) m.box(walnut, i * dx - w / 2, 0, 0, divider, h - frame, 0.079);
	for (let i = 0; i < leaves; i++) {
		m.at((i + 0.5) * dx - w / 2, 0, 0, 0, () => {
			border(m, dx - 0.183, h - 0.322, 0.031, 0.059, chestnut);
			for (const s of [-1, 1]) {
				m.box(chestnut, 0, s * (h / 2 - 0.32), 0, dx - divider, 0.036, 0.072);
				m.box(chestnut, 0, s * (h / 2 - 0.16), 0, 0.033, 0.267, 0.068);
				m.box(chestnut, 0, s * (h / 2 - 0.424), 0, dx - 0.214, 0.029, 0.056);
			}
			m.box(chestnut, 0, 0, 0, dx - divider, 0.028, 0.052);
		});
	}
	if (sill) m.box(wood(0x82482d), 0, -h / 2 - 0.058, 0, w + 0.214, 0.084, 0.29);
}

// A circular, pierced garden window. Every bar terminates at the rim or meets another bar.
export function roundWindow(m: Model, r: number) {
	m.at(0, 0, 0, [PI / 2, 0, 0], () => {
		m.tube(0x63605a, 0, 0, 0, r * 1.19, 0.244, 48);
		m.tube(0xb3ae9f, 0, 0, 0, r * 1.105, 0.26, 48);
		m.tube(walnut, 0, 0, 0, r * 1.061, 0.294, 48);
		m.tube(glass(0xffdf9e), 0, 0, 0, r, 0.296, 48);
	});
	for (const face of [-0.161, 0.161]) {
		const xy = (x: number, y: number): Point => [x * r, y * r, face];
		const bar = (x1: number, y1: number, x2: number, y2: number) =>
			m.rod(walnut, xy(x1, y1), xy(x2, y2), 0.025, 0.025, 5);
		// Concentric octagons with offset interlocking spokes.
		for (let i = 0; i < 8; i++) {
			const a = (i * PI) / 4 + PI / 8,
				b = a + PI / 4;
			const c = Math.cos(a),
				s = Math.sin(a);
			for (const k of [0.32, 0.72]) bar(k * c, k * s, k * Math.cos(b), k * Math.sin(b));
			bar(0.32 * c, 0.32 * s, 0.72 * c, 0.72 * s);
			bar(0.665 * Math.cos(b - PI / 8), 0.665 * Math.sin(b - PI / 8), Math.cos(b - PI / 8), Math.sin(b - PI / 8));
		}
	}
}

export function bracket(m: Model, scale: number) {
	// A stepped corner with a cut-out return, framed by the lintel and column.
	const s = scale;
	m.box(walnut, 0.49 * s, -0.042 * s, 0, 0.98 * s, 0.09 * s, 0.12);
	m.box(chestnut, 0.06 * s, -0.43 * s, 0, 0.117 * s, 0.86 * s, 0.1);
	m.box(chestnut, 0.371 * s, -0.199 * s, 0, 0.724 * s, 0.065 * s, 0.09);
	m.box(chestnut, 0.198 * s, -0.428 * s, 0, 0.064 * s, 0.498 * s, 0.078);
	m.box(walnut, 0.365 * s, -0.343 * s, 0, 0.059 * s, 0.325 * s, 0.089);
	m.box(walnut, 0.303 * s, -0.49 * s, 0, 0.214 * s, 0.052 * s, 0.088);
	m.box(walnut, 0.519 * s, -0.285 * s, 0, 0.349 * s, 0.053 * s, 0.087);
	m.box(walnut, 0.679 * s, -0.18 * s, 0, 0.061 * s, 0.271 * s, 0.075);
	m.rod(chestnut, [0.086 * s, -0.823 * s, 0], [0.431 * s, -0.456 * s, 0], 0.042 * s, 0.066 * s, 7);
	m.rod(chestnut, [0.36 * s, -0.49 * s, 0], [0.944 * s, -0.066 * s, 0], 0.052 * s, 0.037 * s, 7);
}
