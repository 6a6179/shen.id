// Draw the banks in ink on transparent paper. The moving boat sits on a second layer.
import sharp from 'sharp';
import { fileURLToPath } from 'node:url';

const artWidth = 1600,
	artHeight = 338,
	supersample = 3,
	shore = 249;
const savePath = fileURLToPath(new URL('../public/', import.meta.url));
const clamp = (val, lo, hi) => Math.min(hi, Math.max(lo, val));
const f = (n) => Math.round(n * 100) / 100;
const pt = ([x, y]) => f(x) + ',' + f(y);

// The two exposures use the same random sequence so landmarks stay put at dusk.
for (const night of [false, true]) {
	let seed = 99486;
	const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
	const wob = () => rand() * 2 - 1;
	const palette = (a, b) => (night ? b : a);
	const ink = palette('#233e3b', '#0c1526'),
		deep = palette('#183438', '#090f20'),
		evergreen = palette('#33605a', '#15283a'),
		fog = palette('#f8f5ed', '#293853'),
		glaze = palette('#8cb0a7', '#567390'),
		shine = palette('#fff2c7', '#ffc165'),
		lit = palette('#9c835c', '#ffc266');
	let doc = '',
		defs = '';
	const push = (d) => (doc += d);
	const group = (data) => push('<g ' + data + '>');
	const end = () => push('</g>');
	function path(d, fill = ink, alpha = 1) {
		push('<path d="' + d + '" fill="' + fill + '" opacity="' + f(alpha) + '"/>');
	}
	function line(d, stroke = ink, width = 1, alpha = 1) {
		push(
			'<path d="' +
				d +
				'" fill="none" stroke="' +
				stroke +
				'" stroke-linecap="round" stroke-linejoin="round" stroke-width="' +
				f(width) +
				'" opacity="' +
				f(alpha) +
				'"/>',
		);
	}
	function ellipse(x, y, rx, ry, fill = ink, alpha = 1, rotate = 0) {
		push(
			'<ellipse cx="' +
				f(x) +
				'" cy="' +
				f(y) +
				'" rx="' +
				f(rx) +
				'" ry="' +
				f(ry) +
				'" fill="' +
				fill +
				'" opacity="' +
				f(alpha) +
				'"' +
				(rotate ? ' transform="rotate(' + f(rotate) + ' ' + f(x) + ' ' + f(y) + ')"' : '') +
				'/>',
		);
	}
	function gradient(id, stops, radial = false) {
		const kind = radial ? 'radialGradient' : 'linearGradient';
		defs +=
			'<' +
			kind +
			' id="' +
			id +
			'" ' +
			(radial ? '' : 'x1="0" y1="0" x2="0" y2="1"') +
			'>' +
			stops.map(([p, c, a]) => '<stop offset="' + p + '" stop-color="' + c + '" stop-opacity="' + a + '"/>').join('') +
			'</' +
			kind +
			'>';
		return 'url(#' + id + ')';
	}
	const glow = gradient(
		'glow',
		[
			[0, '#ffbb64', 0.88],
			[0.26, '#ffa737', 0.41],
			[1, '#ffb340', 0],
		],
		true,
	);
	const light = gradient(
		'haze',
		[
			[0, palette('#f3ab7b', '#91a6cb'), 0.31],
			[0.5, palette('#efc994', '#92c6d8'), 0.12],
			[1, palette('#f9d9a8', '#98b8d9'), 0],
		],
		true,
	);
	const sunX = 935,
		sunY = 139;
	ellipse(sunX, sunY + 50, 342, 155, light);
	ellipse(
		sunX,
		sunY,
		32,
		32,
		gradient('disc', [
			[0, palette('#df4f30', '#fff6cd'), 0.96],
			[0.95, palette('#f78153', '#ffe2b4'), 0.88],
		]),
	);
	const cloud = palette('#f9ebd8', '#344764');
	for (let n = 0; n < 10; n++) {
		const x = sunX + wob() * 120,
			y = sunY + 15 + rand() * 30;
		ellipse(x, y, 22 + rand() * 84, rand() * 1.85, cloud, 0.54);
	}
	if (night) {
		let s = seed;
		for (let i = 0; i < 92; i++) {
			const x = rand() * artWidth,
				y = rand() * 200;
			if (Math.hypot(x - sunX, y - sunY) > 60)
				ellipse(x, y, 0.32 + rand() * 0.72, 0.4 + rand() * 0.7, shine, 0.3 + rand() * 0.65);
		}
		seed = s;
	}
	// Fractured contours with ink pooling at the ridge.
	function rough(a, b, amount) {
		const dx = b[0] - a[0],
			dy = b[1] - a[1];
		if (Math.hypot(dx, dy) < 1.75 || amount < 0.09) return [a];
		const p = [a[0] + dx / 2 + wob() * 0.35 * amount, a[1] + dy / 2 + wob() * amount];
		return rough(a, p, amount * 0.54).concat(rough(p, b, amount * 0.54));
	}
	function ridge(id, points, colour, bottom, alpha, amount = 1, treeSize = 0, shading = 0.25) {
		const contour = [];
		for (let i = 0; i < points.length - 1; i++) {
			let a = points[i],
				b = points[i + 1];
			contour.push(...rough(a, b, Math.min(14, Math.hypot(b[0] - a[0], b[1] - a[1]) * 0.135) * amount));
		}
		contour.push(points.at(-1));
		const d = 'M' + contour.map(pt).join('L') + 'V' + shore + 'H' + points[0][0] + 'Z';
		const paint = gradient('r' + id, [
			[0, colour, alpha],
			[0.38, colour, alpha * 0.86],
			[0.83, bottom, alpha * 0.69],
			[1, bottom, alpha * 0.21],
		]);
		path(d, paint);
		defs += '<clipPath id="clip' + id + '"><path d="' + d + '"/></clipPath>';
		group('opacity=".995" clip-path="url(#clip' + id + ')"');
		for (let q = 0; q < contour.length; q++) {
			const [x, y] = contour[q];
			if (y > shore - 3) continue;
			const length = (shore - y) * (0.2 + 0.8 * rand());
			const tilt = wob() * 0.18 + 0.3 * Math.sin(x * 0.013);
			if (rand() < 0.41) {
				const w = 3 + rand() * 16;
				path(
					'M' +
						pt([x, y]) +
						'l' +
						pt([w, 1]) +
						'Q' +
						pt([x + w * 0.13 + length * tilt, y + length * 0.32]) +
						' ' +
						pt([x + length * tilt, y + length]) +
						'L' +
						pt([x - w, y + 9]) +
						'Z',
					rand() < 0.7 ? colour : fog,
					rand() * 0.15 * alpha * shading,
				);
			}
			if (rand() < 0.75) {
				const u = 4 + rand() * 19;
				line(
					'M' + pt([x + 3, y]) + 'l' + pt([u * tilt, u]) + 'l' + pt([u * tilt + wob() * 4, u * 0.33]),
					colour,
					rand() * 2,
					rand() * 0.3 * shading * alpha,
				);
			}
		}
		end();
		for (let q = 0; q < contour.length; q++) {
			const [x, y] = contour[q];
			if (y > shore - 3) continue;
			if (rand() < 0.53 && treeSize > 0) {
				const ht = (0.4 + 0.6 * rand()) * treeSize;
				ellipse(x, y, ht * 0.72, ht, colour, rand() * 0.42 * alpha, 15 * wob());
				if (rand() < 0.15) pine(x, y + 2, ht * 2.3, colour, 0.84 * alpha);
			}
		}
	}
	function pine(x, y, h, color = ink, a = 0.95) {
		let d = 'M' + pt([x, y]) + 'l' + pt([wob() * 0.04 * h, -h]);
		line(d, color, Math.max(0.42, h * 0.052), a);
		for (let i = 0; i < 8; i++) {
			const v = (i + 0.5) / 10,
				u = h * (0.06 + v * 0.21) * (0.78 + rand() * 0.4),
				yy = y - h + h * v;
			path(
				'M' +
					pt([x - u, yy + u * 0.34]) +
					'L' +
					pt([x - u * 0.61, yy]) +
					'L' +
					pt([x, yy - u * 0.59]) +
					'L' +
					pt([x + u * 0.7, yy + 0.42 * u * wob()]) +
					'l' +
					pt([u * 0.44, u * 0.21]) +
					'L' +
					pt([x, yy + u * 0.2]) +
					'Z',
				color,
				a * (0.7 + rand() * 0.29),
			);
		}
	}
	ridge(
		'sky',
		[
			[-8, 126],
			[70, 97],
			[142, 115],
			[208, 72],
			[270, 111],
			[321, 94],
			[378, 108],
			[437, 130],
			[483, 126],
			[563, 162],
			[624, 153],
			[713, 189],
			[789, 167],
			[818, 179],
			[879, 170],
			[930, 202],
			[993, 165],
			[1047, 163],
			[1095, 127],
			[1122, 131],
			[1200, 73],
			[1234, 91],
			[1252, 86],
			[1298, 120],
			[1360, 133],
			[1419, 103],
			[1460, 82],
			[1513, 110],
			[1572, 44],
			[1610, 57],
		],
		palette('#789993', '#6d84a4'),
		fog,
		0.26,
		1,
		0,
		0.35,
	);
	ridge(
		'frost',
		[
			[-8, 142],
			[57, 66],
			[84, 60],
			[173, 128],
			[232, 117],
			[301, 152],
			[356, 158],
			[382, 152],
			[432, 166],
			[490, 129],
			[531, 157],
			[586, 164],
			[673, 199],
			[717, 197],
			[823, 222],
			[916, 217],
			[977, 194],
			[1033, 177],
			[1083, 171],
			[1131, 152],
			[1182, 121],
			[1249, 159],
			[1306, 136],
			[1347, 107],
			[1420, 56],
			[1471, 103],
			[1511, 114],
			[1598, 76],
			[1610, 78],
		],
		palette('#588784', '#6f8daa'),
		glaze,
		0.42,
		0.95,
		1,
		0.75,
	);
	ridge(
		'cold',
		[
			[-10, 58],
			[28, 33],
			[72, 85],
			[116, 99],
			[169, 154],
			[217, 149],
			[285, 185],
			[322, 181],
			[385, 198],
			[415, 181],
			[456, 189],
			[485, 185],
			[573, 216],
			[628, 215],
			[689, 226],
			[799, 244],
			[1032, 249],
			[1098, 228],
			[1177, 211],
			[1226, 185],
			[1285, 166],
			[1369, 187],
			[1413, 119],
			[1451, 120],
			[1538, 64],
			[1578, 78],
			[1612, 92],
		],
		palette('#316e6d', '#375575'),
		glaze,
		0.59,
		1,
		1.55,
		1.12,
	);
	ridge(
		'hill',
		[
			[-12, 107],
			[43, 128],
			[70, 120],
			[133, 163],
			[176, 159],
			[234, 189],
			[290, 212],
			[352, 217],
			[451, 248],
			[865, 249],
			[978, 238],
			[1016, 216],
			[1042, 217],
			[1091, 192],
			[1134, 189],
			[1207, 220],
			[1334, 204],
			[1415, 187],
			[1495, 152],
			[1541, 160],
			[1611, 127],
		],
		palette('#30625f', '#233e59'),
		palette('#759589', '#415e77'),
		0.72,
		0.83,
		2.6,
		1.34,
	);
	for (let i = 0; i < 75; i++) {
		let x = rand() * artWidth,
			y = 179 + rand() * 74;
		ellipse(x, y, 15 + rand() * 174, 0.4 + rand() * 2.3, fog, rand() * 0.22);
	}
	function lightAt(x, y, r) {
		if (night) ellipse(x, y, r, r, glow);
	}
	function pagoda(x, y, s) {
		group('transform="translate(' + x + ' ' + y + ') scale(' + s + ')"');
		path('M-17 1L-17-13L-13-18L-9-67H9L13-18L17-13L17 1Z', evergreen);
		for (let i = 0; i < 5; i++) {
			const cy = -14 - i * 12.8,
				w = 20 - i * 2.5;
			group('transform="translate(0 ' + cy + ')"');
			path('M' + [-w * 0.62, 0] + 'v10L0 12L' + [w * 0.63, 10] + 'V0Z', ink, 0.98);
			for (let j = -1; j <= 1; j++) {
				const px = j * w * 0.36,
					py = 4 - Math.abs(j);
				lightAt(px, py + 2, 6.5);
				path('M' + [px - 1.1, py] + 'h2.2v4h-2.2Z', palette('#fbe1af', '#ffcd73'), palette(0.68, 0.94));
			}
			path(
				'M' +
					[-w - 1, -5] +
					'Q' +
					[-w * 0.94, 2] +
					' 0 -8Q' +
					[w * 0.91, 1] +
					' ' +
					[w + 1, -5] +
					'L' +
					[w - 1, 1] +
					'Q0 5 ' +
					[-w, 1] +
					'Z',
				deep,
			);
			line('M' + [-w - 1, -5] + 'L' + [-w + 1, 0] + 'M' + [w + 1, -5] + 'L' + [w - 1, 0], ink, 1.1);
			if (!i) path('M-19 11H19V14H-19Z', ink);
			end();
		}
		path('M-9-66Q-3-69 0-80Q2-70 10-66Z', deep);
		line('M0-74V-88', ink, 1.4);
		ellipse(0, -80, 1.55, 2, deep);
		end();
	}
	function bank(x0, x1, h, c, base = shore) {
		const wave = (x) => Math.max(0, Math.sin(((x - x0) / (x1 - x0)) * Math.PI));
		const pts = [];
		for (let x = x0; x < x1; x += 2.75) {
			const y =
				base -
				h * Math.pow(wave(x), 0.6) * (0.85 + rand() * 0.15 + 0.14 * Math.sin(x * 0.072) + 0.05 * Math.sin(x * 0.26)) -
				0.6 * rand();
			pts.push([x, y]);
		}
		path('M' + x0 + ',' + base + 'L' + pts.map(pt).join('L') + 'L' + x1 + ',' + base + 'Z', c);
		for (const [x, y] of pts) {
			const r = wave(x);
			if (rand() < 0.33) ellipse(x, y, 2 + rand() * 5, 0.65 + rand() * 2.8, c, 0.85);
			if (rand() < 0.21) line('M' + pt([x, y]) + 'l' + pt([1.32, -h * r * 0.56 * rand()]), c, 0.7);
			if (rand() < 0.23) ellipse(x, base + 0.2, 3 + rand() * 9, 0.61, c, 0.86);
		}
	}
	function grove(x0, x1, h, c, base = shore) {
		const range = x1 - x0;
		for (let x = x0 + 4; x < x1 - 3; x += 2 + rand() * 5.4) {
			const w = Math.sin(((x - x0) / range) * Math.PI);
			const ht = w * h * (0.45 + rand() * 0.59 + 0.16 * Math.sin(x * 0.27));
			const y = base - w * 6;
			if (rand() > 0.36) pine(x, y, ht, c, 0.96);
			else {
				line('M' + pt([x, y]) + 'l' + pt([wob() * 2, -ht]), c, 0.8 + ht * 0.03);
				for (let i = 0; i < 23; i++)
					ellipse(
						x + wob() * ht * 0.21,
						y - ht * (rand() * 0.6 + 0.34),
						rand() * 2 + 1,
						rand() * 2 + 1,
						c,
						rand() * 0.36 + 0.59,
					);
			}
		}
	}
	const farShore = palette('#3f6e68', '#192f49');
	group('opacity=".77"');
	grove(331, 570, 33, farShore, 247);
	grove(471, 646, 23, farShore, 247);
	pagoda(545, 229, 0.84);
	grove(509, 548, 35, farShore, 247);
	grove(537, 597, 28, farShore, 247);
	bank(289, 652, 15, farShore, 248.5);
	end();
	group('opacity=".91"');
	grove(-17, 210, 60, evergreen);
	grove(106, 324, 25, evergreen);
	bank(-180, 336, 22, evergreen);
	end();
	function house(x, y, s) {
		group('transform="translate(' + x + ' ' + y + ') scale(' + s + ')"');
		path('M-34 0V-31L19-35L34-30V0Z', palette('#ece1c9', '#2d4253'));
		path('M15 0V-31L26-41L37-32V0Z', palette('#b5b49b', '#1e3343'));
		path('M-47-30Q-37-28-28-46Q-2-43 26-46Q34-31 43-30L40-28L30-37L25-42L15-27Q-25-25-47-30Z', ink);
		path('M-35-50Q-31-46-23-46H19Q26-46 32-50L27-44H-28Z', deep);
		path('M-36-29H16V-26H-36ZM-36-16H16V-13H-36ZM-36-3H36V0H-36Z', deep);
		for (let j = 0; j < 4; j++) {
			const xx = -31 + j * 11;
			for (let i = 0; i < 2; i++) {
				const yy = i ? -13 : -25;
				path('M' + [xx, yy] + 'h8v10h-8Z', deep);
				if ((i + j) % 4 !== 2) {
					path('M' + [xx + 1, yy + 1] + 'h6v7h-6Z', lit);
					lightAt(xx + 4, yy + 4, 12);
					line('M' + [xx + 4, yy] + 'v8', ink, 0.93);
				}
			}
		}
		path('M23 0V-12H30V0M23-18V-25H30V-18Z', deep);
		line('M-42-28v6', ink, 0.9);
		lightAt(-42, -19, 15);
		ellipse(-42, -19, 3.5, 4, palette('#d55532', '#ff9b47'));
		end();
	}
	// On the near side the village is darker than the distant wooded banks.
	grove(1301, 1615, 51, evergreen);
	grove(1270, 1390, 41, ink);
	grove(1438, 1650, 73, ink);
	house(1359, 244, 0.9);
	house(1455, 244, 1.13);
	house(1507, 246, 0.87);
	house(1403, 245, 0.69);
	grove(1240, 1319, 30, ink);
	grove(1355, 1381, 20, ink);
	grove(1522, 1643, 48, ink);
	bank(1245, 1720, 9, ink);
	group('transform="translate(1193 249)"');
	path('M-80 0Q-62-1-52-10Q-22-34 0-34Q22-34 52-10Q62-1 80 0H23A23 23 0 0 0-23 0Z', ink);
	line('M-72-5Q-32-37 0-38Q32-37 72-5', ink, 1.1);
	for (let x = -60; x <= 60; x += 10) {
		const v = -38 + (33 * x * x) / (72 * 72);
		line('M' + [x, v + 9] + 'v-11', ink, 1.6);
		ellipse(x, v - 2, 1.36, 1.36, ink);
	}
	end();
	bank(1002, 1148, 7, ink);
	grove(1046, 1121, 10, ink);

	// Swallows cut across the gap between the hills.
	for (const [x, y, s, a] of [
		[732, 129, 0.73, -16],
		[801, 111, 0.41, 11],
		[763, 107, 0.56, 17],
		[819, 140, 0.36, 4],
	]) {
		group('transform="translate(' + x + ' ' + y + ') scale(' + s + ') rotate(' + a + ')"');
		path('M-22-10Q-6-9-1-2Q8-11 22-8Q9-7 2 3L5 10L0 4L-6 9L-3 2Q-9-6-22-10Z', palette(ink, '#b8cbd2'), 0.92);
		end();
	}
	// Shore ends
	const svg =
		'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' +
		artWidth +
		' ' +
		artHeight +
		'" width="' +
		artWidth * supersample +
		'" height="' +
		artHeight * supersample +
		'"><defs>' +
		defs +
		'</defs>' +
		doc +
		'</svg>';
	const raw = await sharp(Buffer.from(svg)).ensureAlpha().raw().toBuffer();
	const pixels = Buffer.from(raw);
	const water = night ? [42, 66, 91] : [109, 158, 156];
	const sky = night ? [26, 38, 59] : [248, 245, 237];
	const lake = night ? [26, 48, 69] : [136, 180, 169];
	const width = artWidth * supersample,
		height = artHeight * supersample;
	const noise = Array.from({ length: height }, () => wob());
	const lerp = (a, b, t) => a + (b - a) * t;
	// Soft broken reflections. Paper shows through between dry strokes at the waterline.
	for (let j = 0; j < height; j++) {
		const y = j / supersample,
			v = (y - shore) / (artHeight - shore);
		const drift = (noise[j] + (noise[j + 1] ?? 0) * 0.28 + (noise[j - 1] ?? 0) * 0.4) * (0.6 + Math.max(0, v) * 4.3);
		for (let i = 0; i < width; i++) {
			const x = i / supersample,
				p = 4 * (j * width + i);
			const tooth = wob(),
				q =
					4 *
					(clamp(j + Math.round(wob() * 1.64), 0, height - 1) * width +
						clamp(i + Math.round(tooth * 1.3), 0, width - 1));
			if (y >= shore) {
				const wr =
					Math.sin(y * 2.74 + x * 0.055) + Math.cos(y * 3.612 + x * 0.13) + 0.68 * Math.sin(y * 1.28 + x * 0.022);
				const xp = clamp(i + Math.round(supersample * (wr * (0.5 + v * 3.4) + drift)), 0, width - 1);
				const yp = clamp(
					Math.round(
						supersample * (shore - (y - shore) * 0.73 + Math.sin(x * 0.144 + y * 3.47) * (1.74 + v * 5) + wr * (1 + v * 2)),
					),
					0,
					shore * supersample - 1,
				);
				const r = 4 * (yp * width + xp);
				const shade = clamp((raw[r + 3] / 255) * (0.89 - 0.63 * v + 0.12 * wr), 0, 1);
				const clear = clamp(wr - 1.48, 0, 1);
				const sparkle = clamp(
					1 - Math.abs(x - sunX + wr * 9 + 13 * Math.cos(y * 4.5) + drift * 2) / (7 + v * 55),
					0,
					1,
				);
				const shine = clamp(sparkle * (0.32 + wr * 0.42) + clear * 0.26, 0, 1);
				const d = clamp(0.5 + 0.34 * Math.sin(x * 0.0058 - 1.2) + v * 0.56, 0.12, 1);
				for (let k = 0; k < 3; k++) {
					const reflected = lerp(lerp(sky[k], lerp(water[k], lake[k], v), d * 0.78), raw[r + k], shade);
					pixels[p + k] = clamp(
						lerp(reflected, night ? [255, 235, 192][k] : [255, 221, 183][k], shine) + tooth * 3,
						0,
						255,
					);
				}
				pixels[p + 3] = clamp((0.82 + v * 0.18) * 255, 0, 255);
			} else if (raw[p + 3] || raw[q + 3]) {
				const edge = raw[q + 3] === 0 || raw[p + 3] === 0;
				const v = 0.24 + 0.25 * wob();
				for (let k = 0; k < 3; k++) {
					pixels[p + k] = clamp(
						(edge ? (raw[p + 3] ? raw[p + k] : raw[q + k]) : lerp(raw[p + k], raw[q + k], v)) + tooth * 2.57,
						0,
						255,
					);
				}
				pixels[p + 3] = clamp(lerp(raw[p + 3], raw[q + 3], v) + tooth * 3.1, 0, 255);
			}
		}
	}
	await sharp(pixels, { raw: { width, height, channels: 4 } })
		.resize(3200)
		.webp({ quality: 88, alphaQuality: 59, effort: 5 })
		.toFile(savePath + 'river' + (night ? '-night' : '') + '.webp');
}
