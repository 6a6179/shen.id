import { DataTexture, FloatType, RGBAFormat, Vector3 } from 'three';
import type { Model } from './model.ts';

export type Turn = { yaw: number; pitch: number; bearing: number; panX: number; panZ: number };

// A damped angular spring in the two horizontal directions. A moving support
// supplies an impulse when its velocity changes, plus drag during a steady turn.
function spring(frequency: number) {
	let x = 0,
		z = 0,
		vx = 0,
		vz = 0;
	return {
		get x() {
			return x;
		},
		get z() {
			return z;
		},
		step(dt: number, u: number, v: number, du: number, dv: number) {
			const w = frequency;
			vx -= 0.36 * w * du;
			vz -= 0.36 * w * dv;
			// Substep the stiffest shoots even on a slow frame.
			const steps = Math.max(1, Math.ceil(dt * 120)),
				h = dt / steps;
			for (let i = 0; i < steps; i++) {
				vx -= h * w * (w * (x + 0.38 * u) + 0.84 * vx);
				vz -= h * w * (w * (z + 0.38 * v) + 0.84 * vz);
				x += h * vx;
				z += h * vz;
			}
			return Math.max(Math.abs(x), Math.abs(z), Math.abs(vx / w), Math.abs(vz / w));
		},
	};
}

// One texel per joint. All vertices at a leaf socket read the same offset,
// including both sides of the stem. No per-frame mesh rebuild or extra draw.
export function breeze(model: Model, pivot: { x: number; y: number }) {
	const width = 256,
		height = Math.ceil(model.jointCount / width);
	const offsets = new Float32Array(width * height * 4);
	const texture = new DataTexture(offsets, width, height, RGBAFormat, FloatType);
	texture.needsUpdate = true;
	const drift = new Vector3();
	let panX = 0,
		panZ = 0;
	const plants = model.stems.map(({ kind, first, points }) => {
		const [x, y, z] = points[0],
			upright = kind === 'bamboo';
		const length = Math.abs(y - points[points.length - 1][1]);
		const w = (upright ? 19 : 10.3) / Math.sqrt(length + 0.33);
		const base = spring(w * 1.62),
			tip = spring(w);
		const gain = upright ? 0.36 : 0.67 + Math.min(0.44, length * 0.18);
		const phase = x * 0.8 + z * 1.64 + first * 0.011;
		let lastU = 0,
			lastV = 0;

		return (dt: number, time: number, spin: number, tiltX: number, tiltZ: number) => {
			// Horizontal velocity of this support = angular velocity × radius.
			// Saturate the impulse from a very fast fling or a camera reset.
			const dx = spin * z + tiltX * (y - pivot.y) + panX;
			const dz = -spin * (x - pivot.x) + tiltZ * (y - pivot.y) + panZ;
			const speed = gain / Math.sqrt(14 * 14 + dx * dx + dz * dz);
			const u = dx * speed,
				v = dz * speed;
			const energy = Math.max(base.step(dt, u, v, u - lastU, v - lastV), tip.step(dt, u, v, u - lastU, v - lastV));
			lastU = u;
			lastV = v;

			const airX = 0.038 * Math.sin(time * 1.61 + phase) + 0.012 * Math.sin(time * 2.47 - z);
			const airZ = 0.024 * Math.cos(time * 1.32 + phase);
			let ox = 0,
				oy = 0,
				oz = 0;
			for (let i = 1; i < points.length; i++) {
				const a = points[i - 1],
					b = points[i],
					t = i / (points.length - 1);
				// Stiffer at the attachment. The tip continues to travel after
				// the base has already reversed, sending a bend down the stem.
				const stiff = (1 - t) * 0.64 * t;
				const ax = base.x * stiff + tip.x * t + gain * airX * t;
				const az = base.z * stiff + tip.z * t + gain * airZ * t;
				// Rotate the rest segment in its bending plane, then accumulate.
				// This preserves the length of every segment, even in a hard turn.
				const r = Math.sqrt(ax * ax + az * az);
				if (r > 1e-7) {
					const angle = r / Math.sqrt(1 + 1.65 * r * r);
					const sin = Math.sin(angle) * (upright ? 1 : -1),
						cos = Math.cos(angle) - 1;
					const along = ((b[0] - a[0]) * ax + (b[2] - a[2]) * az) / r,
						dy = b[1] - a[1];
					const shift = (sin * dy + cos * along) / r;
					ox += ax * shift;
					oy += dy * cos - sin * along;
					oz += az * shift;
				}
				const k = (first + i) * 4;
				offsets[k] = ox;
				offsets[k + 1] = oy;
				offsets[k + 2] = oz;
				offsets[k + 3] = Math.min(1, energy * t * 2);
			}
			return energy;
		};
	});

	const loose = spring(8);
	let lastU = 0,
		lastV = 0;
	function update(dt: number, time: number, turn: Turn) {
		if (dt <= 0) return false;
		panX = turn.panX / dt;
		panZ = turn.panZ / dt;
		const spin = -turn.yaw / dt,
			tilt = turn.pitch / dt;
		const tiltX = tilt * Math.sin(turn.bearing),
			tiltZ = tilt * Math.cos(turn.bearing);
		let motion = 0;
		for (const step of plants) motion = Math.max(motion, step(dt, time, spin, tiltX, tiltZ));
		// The detached leaf is on the canal side of the tree.
		const u = Math.tanh((spin * 2.4 + tiltX + panX) / 14),
			v = Math.tanh((spin * 4 + tiltZ + panZ) / 14);
		loose.step(dt, u, v, u - lastU, v - lastV);
		lastU = u;
		lastV = v;
		drift.set(loose.x, 0, loose.z);
		texture.needsUpdate = true;
		return motion > 0.012;
	}
	return { texture, drift, update };
}
