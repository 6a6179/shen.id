import { ShaderMaterial, type Texture, Vector2, type Vector3, Vector4 } from 'three';

const vertexShader = /* glsl */ `
	attribute vec4 paint;
	attribute vec2 detailUV;
	uniform sampler2D stems;
	uniform vec3 drift;
	uniform vec2 atlasSize;
	uniform float time;
	// Antialiasing can cover only a corner of a pixel. Interpolate inside the
	// triangle so a thin edge never reads a neighbouring light map rectangle.
	centroid varying vec2 chart;
	varying vec4 pigment;
	centroid varying vec3 N, P;
	varying float elevation;
	varying vec2 woodUV;
	void main() {
		P = position;
		N = normal;
		pigment = vec4(paint.rgb, floor(paint.w * 255. + .5));
		chart = uv / atlasSize;
		woodUV = detailUV;
		if (detailUV.x < 0.) {
			int joint = int(-detailUV.x) - 1;
			int stride = textureSize(stems, 0).x;
			vec4 bend = texelFetch(stems, ivec2(joint % stride, joint / stride), 0);
			P += bend.xyz;
			float reach = detailUV.y;
			if (reach > 0.) {
				// Blade bases stay pinned, with faster flutter at the tips.
				float phase = 3.7 * position.y + 2.1 * position.x + position.z;
				float gust = sin(phase + 2.3*time);
				float ripple = sin(phase * 2.6 - 5.9*time);
				P.xz += reach * (.23 * drift.xz + vec2(.085*gust, .048*ripple));
				P.y += reach * (.063 + .15*bend.w) * ripple;
			}
		}
		if (pigment.a == 4.) {
			float lengthBelowCap = (P.y>3. ? 4.704:1.644)-P.y;
			P.x += .083 * sin(time * 1.685 + 2.3*P.z) * max(lengthBelowCap,0.);
		}
		elevation = (modelMatrix * vec4(P,1.)).y;
		gl_Position = projectionMatrix * modelViewMatrix * vec4(P,1.);
	}
`;

const fragmentShader = /* glsl */ `
	uniform sampler2D atlas;
	uniform sampler2D silk;
	uniform float night;
	uniform vec4 emphasis;
	uniform float time;
	centroid varying vec2 chart;
	varying vec4 pigment;
	centroid varying vec3 N, P;
	varying float elevation;
	varying vec2 woodUV;

	float hash(vec2 p) {
		vec3 p3 = fract(vec3(p.xyx) * .1031);
		p3 += dot(p3, p3.yzx + 33.33);
		return fract((p3.x + p3.y) * p3.z);
	}
	float noise(vec2 p) {
		vec2 i = floor(p), f = fract(p);
		f = f*f*(3.-2.*f);
		return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
		           mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);
	}
	// Let subpixel grain converge to its mean as the view turns edge-on.
	float grainNoise(vec2 uv) {
		vec2 footprint = fwidth(uv);
		float fade = smoothstep(.55, 1.55, max(footprint.x, footprint.y));
		return mix(noise(uv), .5, fade);
	}
	void main() {
		// The reflected camera only sees objects above the waterline.
		if(cameraPosition.y < 0. && elevation < -.024) discard;
		vec3 day = texture2D(atlas,chart).rgb * 1.9921875;
		vec3 dark = texture2D(atlas,chart+vec2(0.,.5)).rgb * 1.9921875;
		float kind = floor(pigment.a + .5);
		if (kind == 11.) {
			float fade = smoothstep(0.,1.,min(13.-abs(P.x),12.-abs(P.z)));
			float a = mix(.695 * day.r*day.r,.99 * dark.r*dark.r,night) * fade;
			gl_FragColor = vec4(mix(vec3(.318,.243,.197),vec3(.001,.008,.028),night),a);
			return;
		}
		// Tint the daylight at sunset without tinting the lanterns or the computer.
		float sunset = smoothstep(0.,.36,night) * (1. - smoothstep(.36,.82,night));
		vec3 sunlight = day*day * (1. + sunset * vec3(.28,-.13,-.40));
		vec3 light = mix(sunlight, dark*dark,night);
		if (emphasis.x > 0.) light += vec3(.31,.88,.82)*emphasis.x*max(0.,1.-distance(P,vec3(1.58,4.81,.42)));
		if (emphasis.y > 0.) light += vec3(.93,.52,.31)*emphasis.y*max(0.,1.-distance(P,vec3(-.49,4.14,1.15)));
		if (emphasis.z > 0.) light += vec3(1.,.62,.31)*emphasis.z*max(0.,1.-distance(P,vec3(3.79,1.36,2.42)));
		if (emphasis.w > 0.) light += vec3(.98,.65,.33)*emphasis.w*max(0.,1.-distance(P,vec3(-2.86,.81,.91)));
		vec3 color = pigment.rgb;
		vec3 normal = normalize(N);
		vec3 eye = normalize(cameraPosition-P);
		float spec = 0.;
		if (kind == 1.) {
			vec2 uv = woodUV * vec2(2.4,54.);
			uv.y += 2.9*noise(woodUV * vec2(1.8,6.));
			color *= .904 + .176*grainNoise(uv) + .029*grainNoise(uv*3.);
		} else if (kind == 2. || kind == 7.) {
			vec3 h = normalize(eye + normalize(vec3(-.84,.82,1.)));
			spec = pow(max(0.,dot(normal,h)),kind == 7. ? 16.:32.)*.31;
			spec += .1 * pow(1.-max(0.,dot(normal,eye)),3.);
		} else if (kind == 3.) {
			light += vec3(.083,.076,.068) * (1.-night) + .012;
		} else if (kind == 12.) {
			// Rain and lime give the plaster a cool, mottled patina near the tile.
			vec2 wall=vec2(abs(normal.x) > .8 ? P.z : P.x,P.y);
			float wash=noise(wall*2.9)+.55*noise(wall*13.2);
			float streak=noise(wall*vec2(24.,1.65));
			float stone=smoothstep(5.05,6.48,P.y) + (1.-smoothstep(.54,1.56,P.y));
			color *= 1.006-.024*wash-.14*stone*streak;
		} else if (kind == 4. || kind == 8.) {
			color *= .95 + .09 * grainNoise(woodUV * 92.);
		}
		vec3 rgb = color*color * light;
		if (kind == 5.) {
			float center = max(0.,dot(normal,eye));
			rgb = color*color * mix(vec3(.93,.83,.61),vec3(2.8,2.64,1.96),center*center);
		}
		if (kind == 6.) {
			// Rice paper is translucent. Vary the warmth across each bank of screens.
			bool side = abs(normal.x) > .8;
			float dx = side ? P.z+.3 : P.x+1.86;
			float dy = P.y - (P.y>3. ? 4.52 : 1.82);
			float pool = exp(-1.42*(dx*dx*.72+dy*dy));
			float fibers = .96 + .04*grainNoise(woodUV*82.) + .065*noise(woodUV*5.);
			vec3 paper = (.93+light*.126) * color * color * vec3(.95,1.04,1.23);
			paper *= .84+.16*pool+.16*dy;
			vec3 amber = mix(vec3(.64,.18,.04),vec3(2.2,1.11,.363),pool);
			rgb = mix(paper,amber+.15*light,night) * fibers;
		}
		if (kind == 13.) {
			// Ink on translucent silk, lit from within after sunset.
			vec3 dye = texture2D(silk, woodUV).rgb;
			vec2 off = (woodUV - vec2(.52, .46)) * vec2(2.2, 2.);
			float pool = exp(-1.65 * dot(off, off));
			vec3 lit = mix(vec3(.48,.145,.033),vec3(1.72,.91,.28),pool);
			vec3 wash = mix(vec3(.42,.435,.48) + .56 * light, lit + .14 * light, night);
			rgb = dye * dye * wash * (.943 + .074 * grainNoise(woodUV * 175.));
		}
		if (kind == 9.) rgb += color*color * (1.2 + .12*sin(220.*P.y-time*1.8));
		if(kind==10.){
			// Red silk is brightest through the centre. The caps shade its poles.
			float facing = max(0.,dot(normal,eye));
			float hot = pow(facing,2.42) * (1.-normal.y*normal.y);
			if(color.g < .3){
				vec3 skin = mix(vec3(.31,.006,.006),vec3(.965,.039,.012),facing);
				rgb = skin*(.545+.16*light) + vec3(.31,.041,.006)*hot;
				rgb += night*(skin*.47+vec3(.78,.199,.023)*hot);
			} else rgb += color*color*(.3+night*(1.05+1.2*facing));
		}
		rgb += spec * sqrt(light);
		// A soft shoulder retains color in the paper screens and glazed ceramics.
		rgb = sqrt(max(vec3(0.),rgb));
		vec3 hi = max(rgb-.85,0.);
		rgb = min(rgb,vec3(.85)) + .15*(1.-exp(-hi/.15));
		rgb = rgb * .993 + vec3(.025,.018,.016) + (hash(gl_FragCoord.xy)-.5)/255.;
		gl_FragColor = vec4(rgb,1.);
	}
`;

export function houseMaterial(atlas: Texture, stems: Texture, drift: Vector3, silk: Texture) {
	const image = atlas.image as HTMLImageElement;
	return new ShaderMaterial({
		vertexShader,
		fragmentShader,
		uniforms: {
			time: { value: 0 },
			night: { value: 0 },
			emphasis: { value: new Vector4(0, 0, 0, 0) },
			stems: { value: stems },
			drift: { value: drift },
			atlas: { value: atlas },
			silk: { value: silk },
			atlasSize: { value: new Vector2(image.width, image.height) },
		},
	});
}
