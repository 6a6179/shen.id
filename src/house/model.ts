import { BufferAttribute, BufferGeometry, Euler, Matrix4, Quaternion, Vector3 } from 'three';

export type Point = [number, number, number];
export type Stem = { kind: 'willow' | 'bamboo'; points: Point[]; first: number };
export type Profile = [radius: number, height: number][];
export const PI = Math.PI;
export const WIDTH = 2048;

// High byte selects a finish in the shader. The other three hold the paint in sRGB.
export const wood = (c: number) => c | 0x1000000;
export const metal = (c: number) => c | 0x2000000;
export const leaf = (c: number) => c | 0x3000000;
export const linen = (c: number) => c | 0x4000000;
export const bulb = (c: number) => c | 0x5000000;
export const glass = (c: number) => c | 0x6000000;
export const tile = (c: number) => c | 0x7000000;
export const fabric = (c: number) => c | 0x8000000;
export const phosphor = (c: number) => c | 0x9000000;
export const glow = (c: number) => c | 0xa000000;
export const shadow = 0xbffffff;
export const limewash = (c: number) => c | 0xc000000;

export function tone(color: number, f: number) {
	const channel = (k: number) => Math.min(255, Math.round(((color >> k) & 255) * f));
	return (color & 0xff000000) | (channel(16) << 16) | (channel(8) << 8) | channel(0);
}

export function random(seed: number) {
	return (lo = 0, hi = 1) => {
		seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
		return lo + ((hi - lo) * seed) / 4294967296;
	};
}

const up = new Vector3(0, 1, 0);
const V = (p: Point) => new Vector3(...p);
const length = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const add = (a: Point, b: Point): Point => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a: Point, b: Point): Point => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a: Point, s: number): Point => [a[0] * s, a[1] * s, a[2] * s];
const axis = (i: number, size: number): Point => [i === 0 ? size : 0, i === 1 ? size : 0, i === 2 ? size : 0];

class Batch {
	positions: number[] = [];
	normals: number[] = [];
	paint: number[] = [];
	uv: number[] = [];
	detailUV: number[] = [];
	indices: number[] = [];

	geometry() {
		const geo = new BufferGeometry();
		geo.setAttribute('position', new BufferAttribute(new Float32Array(this.positions), 3));
		geo.setAttribute('normal', new BufferAttribute(new Int8Array(this.normals), 3, true));
		geo.setAttribute('paint', new BufferAttribute(new Uint8Array(this.paint), 4, true));
		geo.setAttribute('uv', new BufferAttribute(new Float32Array(this.uv), 2));
		geo.setAttribute('detailUV', new BufferAttribute(new Float32Array(this.detailUV), 2));
		geo.setIndex(this.indices);
		return geo;
	}
}

// The same construction runs in Node for the light bake and in the browser.
// Charts are sorted by height. Once a row is filled, start a shorter one below it.
export class Model {
	batches = new Map<string, Batch>();
	private transform = new Matrix4();
	private charts: { width: number; height: number; buffer: number[]; start: number; end: number }[] = [];
	private batch = new Batch();
	private detail = 36;
	height = 0;
	readonly stems: Stem[] = [];
	jointCount = 1; // Zero is the fixed anchor shared by free-standing leaves.

	constructor() {
		this.batches.set('house', this.batch);
	}

	pack() {
		let x = WIDTH,
			y = 0;
		for (const chart of this.charts.sort((a, b) => b.height - a.height)) {
			if (x + chart.width > WIDTH) {
				x = 0;
				y = this.height;
				this.height += chart.height;
			}
			for (let k = chart.start; k < chart.end; k += 2) {
				chart.buffer[k] += x;
				chart.buffer[k + 1] += y;
			}
			x += chart.width;
		}
		// Keep the day/night boundary aligned to a pair of WebP pixel rows.
		this.height += this.height % 2;
		this.charts.length = 0;
	}

	part(name: string, draw: () => void) {
		const previous = this.batch;
		this.batch = this.batches.get(name) ?? new Batch();
		this.batches.set(name, this.batch);
		draw();
		this.batch = previous;
	}

	resolution(texels: number, draw: () => void) {
		const previous = this.detail;
		this.detail = texels;
		draw();
		this.detail = previous;
	}

	at(x: number, y: number, z: number, rotation: number | Point | Quaternion, draw: () => void) {
		const previous = this.transform;
		const local =
			rotation instanceof Quaternion
				? new Matrix4().makeRotationFromQuaternion(rotation)
				: typeof rotation === 'number'
					? new Matrix4().makeRotationY(rotation)
					: new Matrix4().makeRotationFromEuler(new Euler(...rotation, 'YXZ'));
		this.transform = local.setPosition(x, y, z).premultiply(previous);
		draw();
		this.transform = previous;
	}

	// The second UV channel carries wood grain on rigid meshes. Plants use it
	// for a negative joint index and the distance from the base of a blade.
	// This keeps the same mesh, draw call and baked light map.
	stem(kind: Stem['kind'], points: Point[]) {
		const first = this.jointCount;
		this.jointCount += points.length;
		this.stems.push({ kind, first, points });
		return (joint: number, draw: () => void, span = false) => {
			const { positions, detailUV } = this.batch;
			const start = positions.length / 3;
			draw();
			for (let i = start; i < positions.length / 3; i++) {
				const y = positions[3 * i + 1];
				// Each strip connects two rings. Side shoots and leaves move
				// with just their socket, even if they cross the next ring.
				const base = span && Math.abs(y - points[joint - 1][1]) < Math.abs(y - points[joint][1]);
				if (detailUV[2 * i] >= 0) detailUV[2 * i + 1] = 0;
				detailUV[2 * i] = -(first + joint - Number(base) + 1);
			}
		};
	}

	blade(c: number, base: Point, left: Point, tip: Point, right: Point) {
		this.quad(leaf(c), base, left, tip, right, true);
		const uv = this.batch.detailUV,
			reach = length(base, tip);
		// Patch vertices are stored in row order: base, left, right, tip.
		const i = uv.length - 8;
		for (let k = 0; k < 4; k++) {
			uv[i + 2 * k] = -1;
			uv[i + 2 * k + 1] = k === 3 ? reach : k ? reach * 0.5 : 0;
		}
	}

	// Each patch owns its texel centers. Linear filtering never crosses into the next chart.
	private patch(
		c: number,
		w: number,
		h: number,
		nx: number,
		ny: number,
		sample: (i: number, j: number) => [Point, Point],
		double = false,
		lip = 0,
	) {
		const size = (s: number, n: number) => Math.max(n, Math.round(s * this.detail + 1e-5)) + 1;
		const a = size(w, nx),
			b = size(h, ny);
		const rotated = b > a;
		const width = Math.max(a, b),
			height = Math.min(a, b);
		const out = this.batch;
		const first = out.positions.length / 3;
		const start = out.uv.length;
		const m = this.transform.elements;
		const offset = (first * 0.754877666) % 10;
		const distance = (i: number, n: number, span: number) => {
			if (!lip || i === 0 || i === n) return (i * span) / n;
			return i === 1 ? lip : span - lip;
		};
		const coord = (i: number, n: number, pixels: number, span: number) => {
			if (!lip) return ((pixels - 1) * i) / n;
			const edge = Math.max(1, Math.floor(((pixels - 1) * lip) / span));
			return [0, edge, pixels - 1 - edge, pixels - 1][i];
		};
		for (let j = 0; j <= ny; j++) {
			for (let i = 0; i <= nx; i++) {
				const [[x, y, z], [xN, yN, zN]] = sample(i / nx, j / ny);
				out.positions.push(
					m[0] * x + m[4] * y + m[8] * z + m[12],
					m[1] * x + m[5] * y + m[9] * z + m[13],
					m[2] * x + m[6] * y + m[10] * z + m[14],
				);
				out.normals.push(
					Math.round(127 * (m[0] * xN + m[4] * yN + m[8] * zN)),
					Math.round(127 * (m[1] * xN + m[5] * yN + m[9] * zN)),
					Math.round(127 * (m[2] * xN + m[6] * yN + m[10] * zN)),
				);
				out.paint.push((c >> 16) & 255, (c >> 8) & 255, c & 255, c >> 24);
				const u = coord(i, nx, a, w),
					v = coord(j, ny, b, h);
				out.uv.push(0.5 + (rotated ? v : u), 0.5 + (rotated ? u : v));
				const s = distance(i, nx, w),
					t = distance(j, ny, h);
				out.detailUV.push((w > h ? s : t) + offset, (w > h ? t : s) + offset);
				if (i && j) {
					const k = first + i + j * (nx + 1);
					out.indices.push(k - nx - 2, k - nx - 1, k, k, k - 1, k - nx - 2);
					if (double) out.indices.push(k, k - nx - 1, k - nx - 2, k - nx - 2, k - 1, k);
				}
			}
		}
		this.charts.push({ width, height, buffer: out.uv, start, end: out.uv.length });
	}

	quad(c: number, a: Point, b: Point, d: Point, e: Point, double = false) {
		const n = V(sub(b, a))
			.cross(V(sub(e, a)))
			.normalize()
			.toArray() as Point;
		this.patch(
			c,
			Math.max(length(a, b), length(e, d)),
			Math.max(length(a, e), length(b, d)),
			1,
			1,
			(i, j) => [j ? (i ? d : e) : i ? b : a, n],
			double,
		);
	}

	// Normalized, edge-to-edge UVs for the painted garden screen.
	silkPanel(width: number, height: number, z: number) {
		const x = width / 2, y = height / 2;
		this.quad(0xdffffff, [-x, -y, z], [x, -y, z], [x, y, z], [-x, y, z]);
		const uv = this.batch.detailUV;
		uv.splice(uv.length - 8, 8, 0, 0, 1, 0, 0, 1, 1, 1);
	}

	box(c: number, x: number, y: number, z: number, w: number, h: number, d: number, bevel = 0) {
		const center: Point = [x, y, z],
			dims = [w, h, d];
		const r = Math.max(0, Math.min(bevel, w * 0.49, h * 0.49, d * 0.49));
		for (let side = 0; side < 6; side++) {
			const k = side % 3,
				sign = side < 3 ? 1 : -1;
			const u = (k + 1) % 3,
				v = (k + 2) % 3;
			const U = dims[u],
				W = dims[v];
			const n = axis(k, sign),
				mid = add(center, mul(n, dims[k] * 0.5));
			if (!r) {
				this.patch(c, U, W, 1, 1, (i, j) => {
					const p: Point = [...mid];
					p[u] += sign * U * (i - 0.5);
					p[v] += W * (j - 0.5);
					return [p, n];
				});
			} else {
				// Rounded edges keep the broad faces flat, with a small highlight on the lip.
				const edge = (s: number, t: number) => (t < 0.5 ? -s / 2 + r : s / 2 - r);
				this.patch(
					c,
					U,
					W,
					3,
					3,
					(i, j) => {
						const dir: Point = [...n];
						dir[u] = sign * (i === 0 ? -1 : i === 1 ? 1 : 0);
						dir[v] = j === 0 ? -1 : j === 1 ? 1 : 0;
						const normal = mul(dir, 1 / Math.hypot(...dir));
						const p = add(center, mul(normal, r));
						p[k] += sign * (dims[k] / 2 - r);
						p[u] += sign * edge(U, i);
						p[v] += edge(W, j);
						return [p, normal];
					},
					false,
					r,
				);
			}
		}
	}

	// Turn a profile around the local Y axis. Negative z keeps winding outward.
	lathe(c: number, x: number, y: number, z: number, profile: Profile, steps = 16, sweep = 2 * PI, start = 0) {
		const radius = Math.max(...profile.map((p) => p[0]));
		let h = 0;
		const normals: Point[] = profile.map(([r, t], i) => {
			const a = profile[Math.max(0, i - 1)],
				b = profile[Math.min(profile.length - 1, i + 1)];
			if (i) h += Math.hypot(r - a[0], t - a[1]);
			const dr = b[0] - a[0],
				dt = b[1] - a[1],
				length = Math.hypot(dr, dt) || 1;
			return r < 0.00001 ? [0, i ? 1 : -1, 0] : [dt / length, -dr / length, 0];
		});
		this.patch(c, sweep * radius, h, steps, profile.length - 1, (i, j) => {
			const k = Math.round(j * (profile.length - 1));
			const [r, t] = profile[k],
				[a, b] = normals[k];
			const cos = Math.cos(start + i * sweep),
				sin = Math.sin(start + i * sweep);
			return [
				[x + r * cos, y + t, z - r * sin],
				[a * cos, b, -a * sin],
			];
		});
	}

	// Concentric squares map to concentric rings. A single continuous grid
	// carries shadows across this face instead of stretching them to a pole.
	disc(c: number, radius: number, z: number, segments: number) {
		const n = segments / 4;
		this.patch(c, 2 * radius, 2 * radius, n, n, (i, j) => {
			const x = 2 * i - 1, y = 2 * j - 1;
			if (!x && !y) return [[0, 0, z], [0, 0, 1]];
			const horizontal = Math.abs(x) >= Math.abs(y);
			const r = radius * (horizontal ? x : y);
			const angle = (PI / 4) * (horizontal ? y / x : 2 - x / y);
			return [[r * Math.cos(angle), r * Math.sin(angle), z], [0, 0, 1]];
		});
	}

	tube(c: number, x: number, y: number, z: number, r: number, h: number, steps = 12, rt = r) {
		const slope = (r - rt) / h,
			s = 1 / Math.sqrt(1 + slope * slope);
		this.patch(c, 2 * PI * Math.max(rt, r), h, steps, 1, (i, j) => {
			const a = Math.cos(i * 2 * PI),
				b = -Math.sin(i * 2 * PI);
			return [
				[x + a * (j ? rt : r), y + h * (j - 0.5), z + b * (j ? rt : r)],
				[a * s, s * slope, b * s],
			];
		});
		for (const side of [-1, 1]) {
			const radius = side === 1 ? rt : r;
			if (!radius) continue;
			this.patch(c, radius * PI, radius, steps, 1, (i, j) => {
				const a = i * 2 * PI,
					d = j ? 0 : radius;
				return [
					[x + Math.cos(a) * d, y + side * h * 0.5, z - Math.sin(a) * d * side],
					[0, side, 0],
				];
			});
		}
	}

	ball(c: number, x: number, y: number, z: number, rx: number, ry = rx, rz = rx, steps = 12, rings = 8) {
		this.patch(c, 2 * PI * Math.max(rx, rz), PI * ry, steps, rings, (i, j) => {
			const theta = i * 2 * PI,
				phi = (j - 0.5) * PI;
			const a = Math.cos(theta) * Math.cos(phi),
				b = Math.sin(phi),
				d = -Math.sin(theta) * Math.cos(phi);
			const s = 1 / Math.hypot(a / rx, b / ry, d / rz);
			return [
				[x + a * rx, y + b * ry, z + d * rz],
				[(a / rx) * s, (b / ry) * s, (d / rz) * s],
			];
		});
	}

	between(a: Point, b: Point, draw: (size: number) => void) {
		const dir = V(sub(b, a));
		const size = dir.length();
		if (size < 0.00001) return;
		const q = new Quaternion().setFromUnitVectors(up, dir.normalize());
		this.at(...mul(add(a, b), 0.5), q, () => draw(size));
	}

	rod(c: number, a: Point, b: Point, r: number, rt = r, steps = 8) {
		this.between(a, b, (h) => this.tube(c, 0, 0, 0, r, h, steps, rt));
	}

	wire(c: number, points: Point[], r: number, steps = 6) {
		if (points.length < 3) {
			if (points.length === 2) this.rod(c, points[0], points[1], r, r, steps);
			return;
		}
		// Sweep a single ring through each bend. Capped rods would leave two
		// overlapping faces at every joint of a handle or a length of cable.
		const path = points.map(V);
		const last = path.length - 1;
		const closed = path[0].distanceTo(path[last]) < 1e-6;
		const segments = path.slice(1).map((p, i) => p.clone().sub(path[i]));
		const span = segments.reduce((sum, v) => sum + v.length(), 0);
		for (const v of segments) v.normalize();
		const side = segments[0].clone().cross(segments[1]);
		if (side.lengthSq() < 1e-8)
			side.crossVectors(segments[0], Math.abs(segments[0].y) < 0.9 ? up : new Vector3(1, 0, 0));
		const rings = path.map((p, i) => {
			const a = segments[i - 1] ?? segments[closed ? last - 1 : 0];
			const b = segments[i] ?? segments[closed ? 0 : last - 1];
			const axis = a.clone().add(b).normalize();
			side.addScaledVector(axis, -axis.dot(side)).normalize();
			return { p, u: side.clone(), v: axis.clone().cross(side), axis };
		});
		if (closed) rings[last] = rings[0];
		const rows = closed ? last : last + 2;
		this.patch(c, 2 * PI * r, span, steps, rows, (i, j) => {
			const k = Math.round(j * rows) - (closed ? 0 : 1);
			if (k < 0) return [points[0], rings[0].axis.clone().negate().toArray()];
			if (k > last) return [points[last], rings[last].axis.toArray()];
			const { p, u, v } = rings[k];
			const angle = i * 2 * PI;
			const n = u.clone().multiplyScalar(Math.cos(angle)).addScaledVector(v, Math.sin(angle));
			return [p.clone().addScaledVector(n, r).toArray(), n.toArray()];
		});
	}
}
