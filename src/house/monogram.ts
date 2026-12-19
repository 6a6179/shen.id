// Porch cat. The same 100-unit drawing supplies the site, favicon and raised enamel sign.
type XY = [number, number];
type Segment = XY | [...XY, ...XY] | [...XY, ...XY, ...XY];
export const glaze = { fur: 0x292320, ginger: 0xe64b20, eyes: 0xfff4dd };
type Shape = { color: keyof typeof glaze; points: [XY, ...Segment[]] };

export const shapes: Shape[] = [
	{
		color: 'fur',
		points: [
			[5, 13],
			[5, 8, 8, 10],
			[15, 15],
			[19, 14, 22, 15],
			[28, 10],
			[30, 9, 30, 15],
			[42, 13, 49, 20, 48, 32],
			[44, 65],
			[42, 84, 34, 92, 21, 92],
			[10, 92, 4, 84, 4, 76],
			[4, 69, 7, 63, 12, 61],
			[17, 60, 18, 65],
			[19, 67, 17, 71],
			[14, 78, 18, 81, 22, 81],
			[28, 81, 30, 76, 31, 67],
			[35, 36],
			[21, 36],
			[22, 42, 15, 43, 14, 37],
			[7, 36, 5, 32, 5, 26],
		],
	},
	{
		color: 'ginger',
		points: [
			[20, 15],
			[28, 10],
			[30, 8, 31, 15],
			[43, 13, 49, 20, 48, 32],
			[47, 41],
			[41, 38, 35, 40],
			[35, 36],
			[31, 36],
			[36, 29, 32, 19, 20, 15],
		],
	},
	{
		color: 'ginger',
		points: [
			[5, 78],
			[3, 69, 7, 63, 12, 61],
			[17, 60, 18, 65],
			[19, 68, 17, 71],
			[15, 74, 17, 78],
		],
	},
	{
		color: 'eyes',
		points: [
			[8, 25],
			[11, 28, 15, 25],
			[14, 30, 9, 30, 8, 25],
		],
	},
	{
		color: 'eyes',
		points: [
			[18, 25],
			[22, 28, 25, 25],
			[24, 30, 19, 30, 18, 25],
		],
	},
	{
		color: 'fur',
		points: [
			[91, 35],
			[87, 35],
			[86, 25, 82, 19, 73, 19],
			[67, 19, 63, 23, 63, 29],
			[63, 44, 95, 46, 95, 67],
			[95, 82, 83, 91, 68, 91],
			[60, 91, 53, 89, 47, 85],
			[51, 66],
			[55, 66],
			[55, 80, 62, 86, 70, 86],
			[79, 86, 83, 81, 83, 74],
			[83, 58, 51, 56, 51, 34],
			[51, 22, 61, 14, 74, 14],
			[82, 14, 89, 16, 93, 19],
		],
	},
];

export const paths = shapes.map(({ color, points: [start, ...segments] }) => {
	const curves = segments.map((p) => (p.length === 2 ? 'L' : p.length === 4 ? 'Q' : 'C') + p.join(' '));
	return { color, d: 'M' + start.join(' ') + curves.join('') + 'Z' };
});

export function monogramSvg() {
	const body = paths.map(({ color, d }) => `  <path class="${color}" d="${d}"/>`).join('\n');
	const palette = Object.entries(glaze).map(([name, hex]) => `.${name}{fill:#${hex.toString(16)}}`).join('');
	return `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 100 100">
  <style>${palette}@media(prefers-color-scheme:dark){.fur{fill:#fff1dc}.eyes{fill:#292320}}@media(max-width:24px){.eyes{display:none}}</style>
${body}
</svg>
`;
}
