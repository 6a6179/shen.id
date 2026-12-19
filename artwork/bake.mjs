import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, readFileSync, openSync, closeSync } from 'node:fs';
import sharp from 'sharp';
import { makeHouse, lamps } from '../src/house/index.ts';
import { WIDTH } from '../src/house/model.ts';
import { monogramSvg } from '../src/house/monogram.ts';

const output = 'output/house';
mkdirSync(output, { recursive: true });
const model = await makeHouse();
const height = model.height;
const bytes = (typed) => Buffer.from(typed.buffer);
const counts = (...values) => bytes(new Int32Array(values));
const data = [counts(WIDTH, height, lamps.length), bytes(new Float32Array(lamps.flat())), counts(model.batches.size)];

for (const [name, batch] of model.batches) {
	const n = batch.positions.length / 3;
	console.log(name, n, 'vertices,', batch.indices.length / 3, 'triangles');
	const f = new Float32Array(n * 9);
	const paint = new Uint8Array(f.buffer);
	for (let i = 0; i < n; i++) {
		for (let j = 0; j < 3; j++) {
			f[9 * i + j] = batch.positions[3 * i + j];
			f[9 * i + j + 3] = batch.normals[3 * i + j] / 127;
		}
		f[9 * i + 6] = batch.uv[2 * i];
		f[9 * i + 7] = batch.uv[2 * i + 1];
		for (let j = 0; j < 4; j++) paint[36 * i + 32 + j] = batch.paint[4 * i + j];
	}
	const casts = ['house', 'head', 'tail', 'blades'].includes(name);
	data.push(counts(n, batch.indices.length, Number(casts)), bytes(f), bytes(new Uint32Array(batch.indices)));
}

writeFileSync(output + '/mesh.bin', Buffer.concat(data));
execFileSync(process.env.CXX || 'c++', ['-O3', '-std=c++17', '-pthread', 'artwork/bake.cpp', '-o', output + '/bake']);
const input = openSync(output + '/mesh.bin', 'r'),
	raw = openSync(output + '/atlas.rgb', 'w');
console.time('Lighting');
execFileSync(output + '/bake', [process.argv[2] || '176'], { stdio: [input, raw, 'inherit'] });
closeSync(input);
closeSync(raw);
console.timeEnd('Lighting');
const pixels = readFileSync(output + '/atlas.rgb');
const info = await sharp(pixels, { raw: { width: WIDTH, height: height * 2, channels: 3 } })
	.webp({ quality: 91, smartSubsample: true, effort: 5 })
	.toFile('public/light.webp');
console.log(info.size, 'bytes');

writeFileSync('public/favicon.svg', monogramSvg());
