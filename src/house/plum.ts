import { type Model, wood, PI } from './model.ts';
import { dark, post } from './architecture.ts';
import { brass } from './props.ts';

// The silk is set behind the grille. The outer rails meet the stiles end
// to end, leaving each visible surface with one owner.
export function plumWindow(m: Model) {
	const rosewood = wood(0x78412a);
	function frame(w: number, h: number, r: number, z: number, d: number, c: number) {
		for (const s of [-1, 1]) {
			m.box(c, s * w, 0, z, r, 2 * h + r, d, r * 0.12);
			m.box(c, 0, s * h, z, 2 * w - r, r, d, r * 0.12);
		}
	}
	m.silkPanel(1.91, 1.65, 0.069);
	frame(1.006, 0.876, 0.126, 0.129, 0.144, dark);
	frame(0.971, 0.841, 0.042, 0.192, 0.058, rosewood);
	frame(0.932, 0.802, 0.034, 0.127, 0.103, post);
	frame(0.911, 0.781, 0.012, 0.154, 0.031, brass);
	frame(0.745, 0.615, 0.034, 0.114, 0.062, rosewood);

	// Paired returns, with a little open diamond at the middle of each side.
	for (let j = 0; j < 4; j++) {
		const w = j % 2 === 0 ? 0.745 : 0.615;
		const h = j % 2 === 0 ? 0.615 : 0.745;
		m.at(0, 0, 0, [0, 0, (j * PI) / 2], () => {
			for (const s of [-1, 1]) {
				m.box(post, s * (w - 0.12), h + 0.088, 0.121, 0.03, 0.142, 0.054, 0.003);
				m.box(post, s * (w - 0.386), h + 0.088, 0.121, 0.03, 0.142, 0.054, 0.003);
				m.box(rosewood, s * (w - 0.253), h + 0.086, 0.118, 0.236, 0.025, 0.048, 0.003);
				m.box(rosewood, s * (w - 0.253), h + 0.045, 0.12, 0.025, 0.057, 0.041, 0.002);
				m.box(post, s * 0.085, h + 0.088, 0.12, 0.022, 0.142, 0.052, 0.004);
			}
			m.at(w - 0.13, h - 0.13, 0.113, [0, 0, -PI / 4], () => {
				m.box(rosewood, 0, 0, 0, 0.343, 0.039, 0.054, 0.004);
			});
			m.at(0, h + 0.086, 0.111, [0, 0, PI / 4], () => {
				for (const s of [-1, 1]) {
					m.box(rosewood, s * 0.046, 0, 0, 0.022, 0.114, 0.047, 0.003);
					m.box(rosewood, 0, s * 0.046, 0, 0.07, 0.022, 0.047, 0.003);
				}
			});
		});
	}
}
