import type { Model, Point } from './model.ts';

// The spine is also the hinge for the loose page and the center of the Blog link.
export const spine: Point = [-2.862, 0.807, 0.909];
export const tilt: Point = [0.3, 0.29, 0];

export function journal(m: Model) {
	const [x, , z] = spine;
	// A clothbound volume supports the back edge of the open notebook.
	m.at(x - 0.076, 0.681, z - 0.206, 0.09, () => {
		for (const y of [-0.061, 0.061]) m.box(0x294457, 0, y, 0, 0.741, 0.023, 0.423, 0.008);
		m.box(0xe3c994, 0, 0, 0, 0.706, 0.101, 0.403, 0.008);
		m.box(0x294457, -0.353, 0, 0, 0.034, 0.131, 0.423, 0.01);
	});
	m.at(...spine, tilt, () => {
		const binding = 0xa32a18;
		const paper = 0xfff1cb;
		const ink = 0x5c4531;
		for (const s of [-1, 1]) {
			m.at(0, 0, 0, [0, 0, s * 0.113], () => {
				m.box(binding, s * 0.223, -0.093, 0, 0.453, 0.03, 0.67, 0.012);
				m.box(0xe8cfa1, s * 0.219, -0.04, 0, 0.422, 0.074, 0.628, 0.013);
				m.box(paper, s * 0.217, -0.002, 0, 0.418, 0.009, 0.621);
				const write = () => {
					for (let i = 0; i < 6; i++) {
						const width = i === 5 ? 0.167 : i % 2 ? 0.287 : 0.306;
						m.box(ink, s * 0.22 + (width - 0.3) / 2, 0.011, -0.196 + i * 0.063, width, 0.004, 0.014);
					}
				};
				if (s === 1) {
					m.part('page', () => {
						m.box(paper, 0.218, 0.006, 0, 0.415, 0.007, 0.616);
						write();
					});
				} else {
					write();
					m.box(0xd4371f, -0.09, 0.017, 0.06, 0.044, 0.009, 0.757);
					m.at(-0.09, -0.033, 0.45, [1.34, 0, 0], () => m.box(0xd4371f, 0, 0, 0, 0.041, 0.01, 0.11));
				}
			});
		}
		// Hexagonal pencil with an exposed cedar tip.
		m.rod(0xe4a439, [-0.36, 0.065, 0.116], [-0.143, 0.043, 0.269], 0.023, 0.023, 6);
		m.rod(0xe2bf82, [-0.143, 0.043, 0.269], [-0.097, 0.038, 0.302], 0.023, 0.006, 6);
	});
}
