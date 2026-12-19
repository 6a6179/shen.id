import type { Model } from './model.ts';

export const shoal = [
	{ phase: 0.58, color: 0xff6925, patch: 0xffecce },
	{ phase: 2.22, color: 0xffedcc, patch: 0xe84c1a },
];

// The fish move around a narrow ellipse in the open stretch between the
// landing and the lotus leaves. Their heads follow the tangent.
export function course(t: number) {
	const c = Math.cos(t),
		s = Math.sin(t);
	return { x: -2.537 + 1.543 * c, z: 3.397 + 0.389 * s, yaw: Math.atan2(-0.389 * c, -1.543 * s) };
}

export function fish(m: Model) {
	shoal.forEach(({ phase, color, patch }, i) => {
		const { x, z } = course(phase);
		m.at(x, -0.096, z, 0, () => {
			m.part('carp' + i, () => {
				m.ball(color, 0, 0, 0, 0.253, 0.061, 0.101, 14, 8);
				m.ball(patch, 0.139, 0.031, 0, 0.075, 0.028, 0.072, 10, 6);
				m.ball(patch, -0.075, 0.035, -0.031, 0.091, 0.026, 0.053, 10, 6);
				m.ball(color, -0.16, 0.006, 0, 0.123, 0.039, 0.066, 9, 5);
				for (const s of [-1, 1]) {
					m.ball(0x423425, 0.191, 0.023, s * 0.054, 0.018, 0.013, 0.012, 6, 4);
					m.quad(
						color,
						[0.1, 0, 0.069 * s],
						[-0.012, 0, 0.196 * s],
						[-0.074, 0.004, 0.174 * s],
						[0.017, 0, 0.066 * s],
						true,
					);
				}
			});
			m.part('fin' + i, () => {
				for (const s of [-1, 1])
					m.quad(
						color,
						[-0.211, 0, 0.034 * s],
						[-0.396, 0.008, 0.109 * s],
						[-0.346, 0.005, 0],
						[-0.221, 0, 0.003 * s],
						true,
					);
			});
		});
	});
}
