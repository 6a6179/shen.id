import { Euler, type Mesh, Vector3, type Vector4 } from 'three';
import { course, shoal } from './carp.ts';
import { spine, tilt } from './journal.ts';

export function details(parts: Map<string, Mesh>, emphasis: Vector4) {
	const cursor = parts.get('cursor')!;
	const command = parts.get('command')!;
	const letter = parts.get('letter')!;
	const meter = parts.get('meter')!;
	const blades = parts.get('blades')!;
	const head = parts.get('head')!;
	const tail = parts.get('tail')!;
	const sleep = parts.get('sleep')!;
	const eyes = parts.get('eyes')!;
	const page = parts.get('page')!;
	const fold = new Vector3(...spine);
	const hinge = new Vector3(0, 0, 1).applyEuler(new Euler(...tilt, 'YXZ'));
	// Recenter moving pieces on their hinges, preserving the baked texture coordinates.
	function pivot(mesh: Mesh, x: number, y: number, z: number) {
		mesh.geometry.translate(-x, -y, -z);
		mesh.position.set(x, y, z);
	}
	pivot(blades, -2.994, 1.434, -1.297);
	pivot(meter, -0.516, 4.303, 0.929);
	const axle = new Vector3(0, 0, 1).applyEuler(new Euler(-0.158, 0.344, 0, 'YXZ'));
	pivot(tail, -1.769, 0.648, 2.039);
	for (const mesh of [head, sleep, eyes]) pivot(mesh, -1.105, 0.728, 2.023);

	const fish = shoal.map(({ phase }, i) => {
		const body = parts.get('carp' + i)!,
			fin = parts.get('fin' + i)!;
		const { x, z } = course(phase);
		pivot(body, x, -0.096, z);
		pivot(fin, x - 0.215, -0.096, z);
		body.add(fin);
		fin.position.set(-0.215, 0, 0);
		return { body, fin, phase };
	});

	let awake = 0,
		lift = 0,
		fan = 0;
	function update(dt: number, seconds: number, night: number, still: boolean, focus?: string) {
		for (const { body, fin, phase } of fish) {
			const { x, z, yaw } = course(phase + seconds * 0.21);
			body.position.set(x, -0.096, z);
			body.rotation.y = yaw + 0.044 * Math.sin(seconds * 4 + phase);
			fin.rotation.y = 0.37 * Math.sin(seconds * 4 + phase - 1.01);
		}
		const approach = (x: number, active: boolean) => {
			const delta = Number(active) - x;
			return still || Math.abs(delta) < 0.002 ? Number(active) : x + delta * (1 - Math.exp(-dt * 14));
		};
		emphasis.x = approach(emphasis.x, focus === 'github');
		emphasis.y = approach(emphasis.y, focus === 'ipa-copy');
		emphasis.z = approach(emphasis.z, focus === 'contact-open');
		emphasis.w = approach(emphasis.w, focus === 'blog');
		// Turn the loose sheet around its spine while keeping the light-map coordinates in place.
		const angle = 0.62 * emphasis.w + 0.29 * Math.sin(Math.PI * emphasis.w);
		page.quaternion.setFromAxisAngle(hinge, angle);
		page.position.copy(fold).applyQuaternion(page.quaternion).negate().add(fold);
		letter.visible = emphasis.z > 0.015;
		letter.position.y = -0.447 * (1 - emphasis.z);
		meter.visible = emphasis.y > 0.02;
		meter.scale.y = still ? 1 : 0.8 + 0.25 * Math.sin(seconds * 17);
		command.visible = emphasis.x > 0.34;
		awake = Math.max(0, awake - dt);
		const pose = awake > 0 ? 1 : 0;
		lift += (pose - lift) * (still ? 1 : 1 - Math.exp(-dt * 8));
		const breath = still ? 0 : Math.sin(2.52 * seconds);
		for (const mesh of [head, sleep, eyes]) {
			mesh.position.y = 0.728 + 0.106 * lift + breath * 0.008;
			mesh.rotation.x = -0.29 * lift;
			mesh.rotation.z = -0.056 * lift;
		}
		eyes.visible = lift > 0.38;
		sleep.visible = !eyes.visible;
		tail.rotation.y = still ? 0 : 0.056 * breath + 0.21 * lift * Math.sin(6 * seconds);
		tail.rotation.x = -0.25 * lift;
		cursor.visible = !command.visible && (still || seconds % 1.32 < 0.81);
		if (!still) fan = (fan + dt * 2.66 * (1 - night)) % (Math.PI * 2);
		blades.quaternion.setFromAxisAngle(axle, fan);
	}
	return {
		update,
		pet: () => {
			awake = 3.6;
		},
	};
}
