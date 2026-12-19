import {
	Matrix4,
	Mesh,
	OrthographicCamera,
	PlaneGeometry,
	ShaderMaterial,
	Vector2,
	Vector3,
	Vector4,
	WebGLRenderTarget,
	type Scene,
	type WebGLRenderer,
	type IUniform,
} from 'three';
import { target } from '../scripts/guide';

const level = -0.024;
const vertexShader = /* glsl */ `
	varying vec2 world;
	varying vec2 screen;
	void main(){
		world = (modelMatrix * vec4(position,1.)).xz;
		gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
		screen = vec2(.5) + gl_Position.xy * vec2(.5,-.5);
	}
`;

const fragmentShader = /* glsl */ `
	uniform sampler2D reflection;
	uniform float time;
	uniform float night;
	uniform vec2 pixel;
	uniform vec3 landing;
	varying vec2 world;
	varying vec2 screen;

	float hash(vec2 p) {
		vec3 v=fract(p.xyx*.1031);
		v += dot(v,v.yzx+33.33);
		return fract((v.x+v.y)*v.z);
	}
	float noise(vec2 p) {
		vec2 i=floor(p), f=fract(p);
		f=f*f*(3.-2.*f);
		return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
			mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);
	}
	void main(){
		float t = time*.49;
		vec2 p=world*vec2(3.6,12.);
		float swell=noise(p*.5+vec2(-t*.35,t*.81));
		float wave=noise(p+vec2(t,-t*.71)+swell*1.71);
		float fine=noise(p*2.2-vec2(t*.51,t)+wave*1.2);
		vec2 uv=screen+pixel*vec2((wave-.5)*6., (swell-.5)*5.+(fine-.5)*4.);
		// A falling leaf sends two small concentric ripples across the reflection.
		float radius = distance(world,landing.xy);
		float wavefront = radius-landing.z*.366;
		float ring = (1.-smoothstep(.0,.028,abs(wavefront)))
			+.51*(1.-smoothstep(.0,.023,abs(wavefront+.074)));
		ring *= smoothstep(0.,.17,landing.z)*(1.-smoothstep(.43,1.428,landing.z));
		uv.y += pixel.y*ring*1.42;
		vec4 m=texture2D(reflection,uv);
		vec3 sky=mix(vec3(.76,.868,.87),vec3(.16,.248,.368),night);
		vec3 reflected=m.rgb+sky*(1.-m.a);
		vec3 jade=mix(vec3(.12,.427,.425),vec3(.029,.134,.202),night);
		float edge=smoothstep(2.56,3.27,world.y);
		vec3 water=jade*(.55+.25*edge+.41*wave);
		water=mix(water,reflected,.43+.12*swell);
		float glint=smoothstep(.745,.956,.57*fine+.43*wave);
		water += mix(vec3(.57,.68,.64),vec3(.29,.39,.47),night)*glint;
		water+=ring*mix(.42,.19,night);
		gl_FragColor=vec4(water,.57+.22*glint+.112*ring);
	}
`;

// The mirrored camera uses an inverted vertical frustum, including the offsets
// for a panned view. Only the strip occupied by the canal needs to be shaded.
export function addWater(
	scene: Scene,
	renderer: WebGLRenderer,
	uniforms: { night: IUniform<number>; time: IUniform<number>; emphasis: IUniform<Vector4> },
	air: Vector3,
) {
	const reflection = new WebGLRenderTarget(1, 1);
	const mirror = new OrthographicCamera();
	const pixel = new Vector2(),
		landing = new Vector3();
	const fallingLeaf = scene.getObjectByName('fallingLeaf') as Mesh;
	fallingLeaf.geometry.translate(3.55, -1.824, -3.299);
	function drift(time: number) {
		const period = 8.19;
		const count = Math.floor(time / period);
		const age = time - count * period;
		const t = Math.min(age / 4.86, 1);
		const sway = Math.sin(t * Math.PI);
		const contact = age - 4.86;
		landing.set(-3.61 + 0.528 * Math.sin(count * 2.4), 3.48 + 0.142 * Math.cos(count * 2.4), contact);
		fallingLeaf.visible = age > 0 && contact < 2.56;
		if (!fallingLeaf.visible) return;
		fallingLeaf.position.set(
			-5.837 + (landing.x + 5.837) * t + 0.421 * sway * Math.sin(age * 2.8) + Math.max(contact, 0) * 0.071,
			level + 0.011 + (1 - t) * 4.476 + 0.112 * sway * Math.cos(age * 5.6),
			1.112 + (landing.y - 1.112) * t + 0.14 * sway * Math.sin(age * 3.149),
		);
		// Ease back to the recorded water contact so the ripple starts at the leaf.
		fallingLeaf.position.addScaledVector(air, 1.45 * sway);
		fallingLeaf.rotation.set(sway * Math.cos(age * 4.86), age * 0.38 + count, sway * Math.sin(age * 5.76));
		fallingLeaf.scale.setScalar(Math.min(1, age * 2.5, 2.56 - contact));
	}

	const surface = new Mesh(
		new PlaneGeometry(11.46, 1.636),
		new ShaderMaterial({
			uniforms: {
				landing: { value: landing },
				time: uniforms.time,
				night: uniforms.night,
				pixel: { value: pixel },
				reflection: { value: reflection.texture },
			},
			vertexShader,
			fragmentShader,
			transparent: true,
			depthWrite: false,
		}),
	);
	surface.rotation.x = -Math.PI / 2;
	surface.position.set(-0.421, level, 3.394);
	surface.renderOrder = 1;
	scene.add(surface);
	const lastView = new Matrix4(),
		lastProjection = new Matrix4(),
		lastFocus = new Vector4();
	const size = new Vector2(),
		point = new Vector3();
	let lastLight = -1;

	let settling = false;
	function update(camera: OrthographicCamera, swinging: boolean) {
		drift(uniforms.time.value);
		camera.updateMatrixWorld();
		renderer.getDrawingBufferSize(size);
		const scale = Math.min(0.64, 956 / size.x, 840 / size.y);
		const w = Math.max(1, Math.round(size.x * scale)),
			h = Math.max(1, Math.round(size.y * scale));
		// Small surface ripples run independently. The expensive pass is shared
		// by all idle frames until the camera, lighting, or viewport changes.
		if (
			!swinging &&
			!settling &&
			w === reflection.width &&
			h === reflection.height &&
			lastLight === uniforms.night.value &&
			lastFocus.equals(uniforms.emphasis.value) &&
			lastView.equals(camera.matrixWorld) &&
			lastProjection.equals(camera.projectionMatrix)
		)
			return;
		settling = swinging;
		lastView.copy(camera.matrixWorld);
		lastProjection.copy(camera.projectionMatrix);
		lastFocus.copy(uniforms.emphasis.value);
		lastLight = uniforms.night.value;
		reflection.setSize(w, h);
		pixel.set(1 / w, 1 / h);
		mirror.copy(camera);
		mirror.position.y = level * 2 - camera.position.y;
		mirror.lookAt(target.x, level * 2 - target.y, 0);
		mirror.top = -camera.bottom;
		mirror.bottom = -camera.top;
		mirror.updateProjectionMatrix();
		mirror.updateMatrixWorld();
		let low = h,
			high = 0;
		for (const x of [-6.151, 5.309])
			for (const z of [2.576, 4.212]) {
				const y = (point.set(x, level, z).project(mirror).y + 1) * h * 0.5;
				low = Math.min(low, Math.floor(y) - 7);
				high = Math.max(high, Math.ceil(y) + 7);
			}
		if (high <= 0 || low >= h) return;
		reflection.scissorTest = true;
		reflection.scissor.set(0, Math.max(0, low), w, Math.min(h, high) - Math.max(0, low));
		const falling = fallingLeaf.visible;
		fallingLeaf.visible = false;
		surface.visible = false;
		renderer.setRenderTarget(reflection);
		renderer.render(scene, mirror);
		renderer.setRenderTarget(null);
		surface.visible = true;
		fallingLeaf.visible = falling;
	}
	return {
		update,
		dispose: () => {
			reflection.dispose();
			surface.geometry.dispose();
			surface.material.dispose();
		},
	};
}
