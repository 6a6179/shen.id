// Offline diffuse light baker. The packed face charts come from the Three.js model.
// Build with bake.mjs. No browser or native dependencies other than a C++17 compiler.
#include <algorithm>
#include <atomic>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <thread>
#include <vector>

using namespace std;
struct V {
	float x = 0, y = 0, z = 0;
	float operator[](int i) const { return i == 0 ? x : i == 1 ? y : z; }
	V operator+(V v) const { return {x + v.x, y + v.y, z + v.z}; }
	V operator-(V v) const { return {x - v.x, y - v.y, z - v.z}; }
	V operator*(float s) const { return {x * s, y * s, z * s}; }
	V operator*(V v) const { return {x * v.x, y * v.y, z * v.z}; }
	V cross(V b) const { return {y * b.z - z * b.y, z * b.x - x * b.z, x * b.y - y * b.x}; }
	float dot(V v) const { return x * v.x + y * v.y + z * v.z; }
	float length() const { return sqrtf(dot(*this)); }
	V unit() const { return *this * (1.f / max(.000001f, length())); }
};
struct Bounds {
	V lo{1e6f, 1e6f, 1e6f}, hi{-1e6f, -1e6f, -1e6f};
	void add(V p) {
		lo = {min(lo.x, p.x), min(lo.y, p.y), min(lo.z, p.z)};
		hi = {max(hi.x, p.x), max(hi.y, p.y), max(hi.z, p.z)};
	}
	bool hit(V p, V inv, float end) const {
		V a = (lo - p) * inv, b = (hi - p) * inv;
		float near = max(max(min(a.x, b.x), min(a.y, b.y)), min(a.z, b.z));
		float far = min(min(max(a.x, b.x), max(a.y, b.y)), max(a.z, b.z));
		return near <= end && far >= max(near, 0.f);
	}
};

struct Triangle {
	V a, u, v, center, paint;
	float distance(V p, V d) const {
		V h = d.cross(v), s = p - a;
		float det = u.dot(h);
		if (abs(det) < 1e-10f)
			return -1;
		float f = 1.f / det, b = s.dot(h) * f;
		if (b < 0 || b > 1)
			return -1;
		V q = s.cross(u);
		float c = d.dot(q) * f;
		if (c < 0 || b + c > 1)
			return -1;
		return v.dot(q) * f;
	}
};
struct Node {
	Bounds box;
	int first = 0, count = 0, left = 0, right = 0, axis = 0;
};
vector<Node> tree;
vector<Triangle> faces;

// Median split along the longest centroid axis. Leaves index contiguous triangles.
int build(int first, int last) {
	int k = (int)tree.size();
	Node node;
	Bounds mid;
	for (int i = first; i < last; i++) {
		auto &f = faces[i];
		node.box.add(f.a);
		node.box.add(f.a + f.u);
		node.box.add(f.a + f.v);
		mid.add(f.center);
	}
	tree.push_back(node);
	if (last - first <= 6) {
		tree[k].first = first;
		tree[k].count = last - first;
	} else {
		V s = mid.hi - mid.lo;
		int axis = s.x > s.y ? (s.x > s.z ? 0 : 2) : (s.y > s.z ? 1 : 2);
		int cut = (first + last) / 2;
		nth_element(faces.begin() + first, faces.begin() + cut, faces.begin() + last,
					[axis](auto &a, auto &b) { return a.center[axis] < b.center[axis]; });
		tree[k].axis = axis;
		tree[k].left = build(first, cut);
		tree[k].right = build(cut, last);
	}
	return k;
}

struct Hit {
	float t;
	int face = -1;
};
Hit trace(V p, V d, float end, bool any = false) {
	V inv{1 / (d.x + 1e-16f), 1 / (d.y + 1e-16f), 1 / (d.z + 1e-16f)};
	Hit h{end};
	int stack[64] = {0}, top = 1;
	while (top) {
		auto &node = tree[stack[--top]];
		if (!node.box.hit(p, inv, h.t))
			continue;
		if (!node.count) {
			bool flip = d[node.axis] < 0;
			stack[top++] = flip ? node.left : node.right;
			stack[top++] = flip ? node.right : node.left;
			continue;
		}
		for (int i = node.first; i < node.first + node.count; i++) {
			float t = faces[i].distance(p, d);
			if (t > .0004f && t < h.t) {
				h = {t, i};
				if (any)
					return h;
			}
		}
	}
	return h;
}

struct Vertex {
	V p, n;
	float u, v;
	uint8_t paint[4];
};
struct Texel {
	V p, n;
	int type = -1;
};
struct Lamp {
	V p;
	float power, radius;
	V color;
};
vector<Lamp> lamps;
vector<Texel> atlas;
int width, height, quality;

// Rasterize positions and smooth normals at the lightmap texel centers.
void triangle(Vertex a, Vertex b, Vertex c, bool casts) {
	V u = b.p - a.p, v = c.p - a.p;
	bool visible = u.cross(v).length() >= .0000001f;
	int type = a.paint[3];
	if (casts && visible && type != 11 && type != 5 && type != 10) {
		V color = V{float(a.paint[0]), float(a.paint[1]), float(a.paint[2])} * (1 / 255.f);
		faces.push_back({a.p, u, v, (a.p + b.p + c.p) * (1 / 3.f), color * color});
	}
	float dx = b.u - a.u, dy = b.v - a.v, ex = c.u - a.u, ey = c.v - a.v, det = dx * ey - dy * ex;
	if (abs(det) < .000001f)
		return;
	int l = int(min({a.u, b.u, c.u})), r = int(max({a.u, b.u, c.u}));
	int t = int(min({a.v, b.v, c.v})), d = int(max({a.v, b.v, c.v}));
	for (int j = t; j <= d; j++)
		for (int i = l; i <= r; i++) {
			float x = i + .5f - a.u, y = j + .5f - a.v;
			float s = (x * ey - y * ex) / det, z = (y * dx - x * dy) / det;
			if (s < -.0002f || z < -.0002f || s + z > 1.0002f)
				continue;
			V p = a.p + u * s + v * z, n = (a.n + (b.n - a.n) * s + (c.n - a.n) * z).unit();
			// Nudge boundary samples into the face so adjoining walls don't leak.
			V inside = (u + v) * (1 / 3.f) - u * s - v * z;
			p = p + inside * min(.006f, .002f / (inside.length() + 1e-5f));
			atlas[j * width + i] = {p + n * .003f, n, type};
		}
}

const V sun = V{-.76f, .94f, .84f}.unit();
const V moon = V{.68f, .86f, -.45f}.unit();
// Sample a circular light source perpendicular to the incoming light, even
// where the receiving surface bends. Only ambient rays follow the surface.
struct Disk {
	V u, v;
	explicit Disk(V axis) {
		u = axis.cross(abs(axis.y) < .9f ? V{0, 1, 0} : V{0, 0, 1}).unit();
		v = axis.cross(u);
	}
	V point(float x, float y) const { return u * x + v * y; }
};
const Disk solar(sun), lunar(moon);

void samples(vector<V> &rays, int count) {
	if ((int)rays.size() == count)
		return;
	rays.resize(count);
	for (int k = 0; k < count; k++) {
		float r = sqrtf((k + .5f) / count), a = k * 2.39996323f;
		rays[k] = {r * cosf(a), r * sinf(a), sqrtf(1 - r * r)};
	}
}

struct Sample {
	V day, night;
};

Sample light(Texel texel, int index) {
	auto [p, n, type] = texel;
	if (type < 0)
		return {};
	const Disk surface(n);
	int count = quality;
	if (type == 11 || type == 12)
		count *= 2;
	// Limewash faces the sky under narrow eaves. Soften the penumbra cast
	// by the overlapping tiles on the plaster while keeping small props crisp.
	const float sunRadius = type == 11 ? .18f : type == 12 ? .094f : .056f;
	uint32_t seed = uint32_t(index) * 2246822519u;
	float angle = float(seed ^ (seed >> 16)) * 1.46291808e-9f;
	float co = cosf(angle), si = sinf(angle);
	thread_local vector<V> rays, lampRays;
	samples(rays, count);

	float sky = 0, ground = 0, open = 0, key = 0, rim = 0;
	V bounce;
	for (int k = 0; k < count; k++) {
		auto [x, y, z] = rays[k];
		float u = x * co - y * si, v = x * si + y * co;
		V dir = n * z + surface.point(u, v);
		auto hit = trace(p, dir, 12);
		if (hit.face < 0) {
			sky += clamp(.55f + dir.y * .76f, 0.f, 1.f);
			ground += clamp(.45f - dir.y * .76f, 0.f, 1.f);
			open += 1;
		} else {
			float visibility = hit.t / (hit.t + .48f);
			open += visibility;
			bounce = bounce + faces[hit.face].paint * (.28f + .72f * visibility);
			sky += visibility * .13f;
		}
		if (n.dot(sun) > 0 && trace(p, sun + solar.point(u, v) * sunRadius, 18, true).face < 0)
			key += 1;
		if (n.dot(moon) > 0 && type != 11 && trace(p, moon + lunar.point(u, v) * .12f, 18, true).face < 0)
			rim += 1;
	}
	float f = 1.f / count;
	key *= f;
	open *= f;
	sky *= f;
	ground *= f;
	rim *= f;
	bounce = bounce * f;
	if (type == 11) {
		float shadow = clamp((1 - open) * 2.34f + (1 - key) * .265f, 0.f, 1.f);
		return {{shadow, shadow, shadow}, V{1, 1, 1} * min(1.f, (1 - open) * 2.75f)};
	}
	V lit;
	int steps = max(1, count / 3);
	samples(lampRays, steps);
	for (auto &lamp : lamps) {
		V delta = lamp.p - p;
		float distance = delta.length();
		V dir = delta.unit();
		float P = lamp.power * (.16f + .84f * max(0.f, n.dot(dir))) / (distance * distance + .15f);
		if (P < .012f || distance > 4.6f)
			continue;
		// Fade the weakest contribution before the cutoff to avoid a hard ring.
		P *= clamp((4.6f - distance) / .72f, 0.f, 1.f) * clamp((P - .012f) / .012f, 0.f, 1.f);
		const Disk emitter(dir);
		float visible = 0;
		for (auto [x, y, z] : lampRays) {
			V offset = emitter.point(x * co - y * si, x * si + y * co);
			if (trace(p, delta + offset * lamp.radius, .99f, true).face < 0)
				visible++;
		}
		lit = lit + lamp.color * (P * (.057f + .943f * visible / steps));
	}
	float ao = .18f + .82f * open;
	V day = (V{.178f, .17f, .206f} + V{.56f, .69f, .87f} * sky + V{.5f, .36f, .29f} * ground +
			 V{.79f, .63f, .48f} * bounce) *
				ao +
			V{1.387f, 1.168f, .94f} * (key * max(0.f, n.dot(sun)));
	V night = V{.055f, .093f, .213f} * ((.38f + .62f * sky) * ao) +
			  V{.152f, .242f, .436f} * (rim * max(0.f, n.dot(moon)));
	return {day + lit * .151f, night + lit + V{.126f, .06f, .042f} * bounce * ao};
}

template <typename T> void read(T *ptr, size_t n = 1) {
	if (fread(ptr, sizeof(T), n, stdin) != n) {
		fprintf(stderr, "Short input\n");
		exit(1);
	}
}

int main(int argc, char **argv) {
	quality = argc > 1 ? max(1, atoi(argv[1])) : 32;
	read(&width);
	read(&height);
	atlas.resize(width * height);
	int num;
	read(&num);
	lamps.resize(num);
	read(lamps.data(), num);
	int batches;
	read(&batches);
	while (batches--) {
		int n, m, casts;
		read(&n);
		read(&m);
		read(&casts);
		vector<Vertex> verts(n);
		vector<int> idx(m);
		read(verts.data(), n);
		read(idx.data(), m);
		for (int i = 0; i < m; i += 3)
			triangle(verts[idx[i]], verts[idx[i + 1]], verts[idx[i + 2]], casts);
	}
	build(0, (int)faces.size());
	fprintf(stderr, "%zu faces • %dx%d • %d samples\n", faces.size(), width, height, quality);
	atomic<int> row{0};
	vector<thread> workers;
	vector<uint8_t> image(width * height * 6);
	const int threads = max(1, int(thread::hardware_concurrency()) - 2);
	for (int t = 0; t < threads; t++) {
		workers.emplace_back([&] {
			for (int j = row++; j < height; j = row++)
				for (int i = j * width; i < (j + 1) * width; i++) {
					Sample s = light(atlas[i], i);
					for (int k = 0; k < 3; k++) {
						auto store = [](float v) { return uint8_t(min(255.f, roundf(128 * sqrtf(max(0.f, v))))); };
						image[i * 3 + k] = store(s.day[k]);
						image[(width * height + i) * 3 + k] = store(s.night[k]);
					}
				}
		});
	}
	for (auto &worker : workers)
		worker.join();
	fwrite(image.data(), 1, image.size(), stdout);
}
