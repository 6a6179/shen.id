import { AdditiveBlending, BufferAttribute, BufferGeometry, Mesh, ShaderMaterial, type IUniform } from 'three';

// Camera-facing light scatter, depth tested against the room and batched in one draw.
export function lanterns(night: IUniform<number>) {
	const p: number[] = [],
		uv: number[] = [],
		colors: number[] = [];
	const sources = [
		// x, y, z, spread, distance to the front of the bulb, red, green, blue
		[-1.98, 2.378, 0.348, 1.31, 0.4, 1, 0.465, 0.127],
		[-2.03, 4.94, 0.315, 1.63, 0.46, 1, 0.513, 0.163],
		[2.14, 2.46, -0.38, 0.81, 0.096, 0.91, 0.503, 0.162],
		[1.583, 4.895, 0.419, 0.925, 0.191, 0.193, 0.735, 0.793],
		[2.678, 4.703, 0.009, 0.607, 0.084, 1, 0.541, 0.153],
		[-3.606, 5.221, 1.909, 1.34, 0.428, 1, 0.136, 0.036],
		[3.606, 5.221, 1.909, 1.34, 0.428, 1, 0.136, 0.036],
		[0.174, 2.1, -2.937, 1.189, 0.315, 1, 0.159, 0.053],
	];
	for (const [x, y, z, r, depth, red, green, blue] of sources) {
		for (const [u, v] of [
			[-1, -1],
			[1, -1],
			[1, 1],
			[1, 1],
			[-1, 1],
			[-1, -1],
		]) {
			p.push(x, y, z);
			uv.push(u * r, v * r, depth, r);
			colors.push(red, green, blue);
		}
	}
	const geo = new BufferGeometry();
	geo.setAttribute('position', new BufferAttribute(new Float32Array(p), 3));
	geo.setAttribute('corner', new BufferAttribute(new Float32Array(uv), 4));
	geo.setAttribute('hue', new BufferAttribute(new Float32Array(colors), 3));
	const mesh = new Mesh(
		geo,
		new ShaderMaterial({
			transparent: true,
			depthWrite: false,
			blending: AdditiveBlending,
			uniforms: { night },
			vertexShader: `
			attribute vec4 corner;
			attribute vec3 hue;
			varying vec2 pos;
			varying vec3 tint;
			void main() {
				tint = hue;
				pos = corner.xy / corner.w;
				vec4 p = modelViewMatrix * vec4(position,1.);
				p.xyz += corner.xyz;
				gl_Position = projectionMatrix * p;
			}
		`,
			fragmentShader: `
			varying vec2 pos;
			varying vec3 tint;
			uniform float night;
			void main() {
				float r = dot(pos,pos);
				float halo = exp(-6.5*r)*.33+exp(-20.*r)*.49;
				gl_FragColor = vec4(tint,halo*mix(.104,.57,night));
			}
		`,
		}),
	);
	mesh.renderOrder = 1;
	return mesh;
}
