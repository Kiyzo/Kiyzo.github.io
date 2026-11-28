#version 300 es
precision highp float;
in vec2 vUv;
uniform vec2 uRes;
uniform float uTime;
uniform vec3 uWeight;
uniform vec3 uScale;
uniform vec2 uOffset;
uniform int uLayers;
out vec4 fragColor;

const vec3 VOID_COLOR = vec3(0.027, 0.031, 0.043);
const vec3 MID_COLOR = vec3(0.10, 0.12, 0.17);
const vec3 AMBER = vec3(1.0, 0.416, 0.0);
const float TAU = 6.28318530718;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

vec2 gradient(vec2 cell) {
  float a = hash21(cell) * TAU;
  return vec2(cos(a), sin(a));
}

// Gradient (Perlin) noise with quintic fade.
float perlin(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float a = dot(gradient(i + vec2(0.0, 0.0)), f - vec2(0.0, 0.0));
  float b = dot(gradient(i + vec2(1.0, 0.0)), f - vec2(1.0, 0.0));
  float c = dot(gradient(i + vec2(0.0, 1.0)), f - vec2(0.0, 1.0));
  float d = dot(gradient(i + vec2(1.0, 1.0)), f - vec2(1.0, 1.0));
  return 0.5 + 0.7 * mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

// 3x3 cell search: O(1) per pixel, points drift with sin(uTime).
float voronoi(vec2 p, float t) {
  vec2 n = floor(p);
  vec2 f = fract(p);
  float best = 8.0;
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 g = vec2(float(i), float(j));
      vec2 seed = vec2(hash21(n + g), hash21(n + g + 37.0));
      vec2 point = 0.5 + 0.5 * sin(t * 0.35 + TAU * seed);
      vec2 r = g + point - f;
      best = min(best, dot(r, r));
    }
  }
  return sqrt(best);
}

void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  vec3 weights = uWeight / max(uWeight.x + uWeight.y + uWeight.z, 0.001);
  vec3 sum = vec3(0.0);
  float total = 0.0;

  // Layer types are fixed: 0 = Random, 1 = Perlin, 2 = Voronoi.
  for (int layer = 0; layer < 3; layer++) {
    if (layer >= uLayers) break;
    vec2 p = uv * (uScale[layer] * (1.0 + 0.25 * float(layer))) + uOffset
             + vec2(float(layer) * 13.7, float(layer) * 7.3);
    float value;
    if (layer == 0) {
      // Film-grain style refresh at 10 Hz so the Random layer is visibly alive.
      value = hash21(floor(p * 240.0) + vec2(floor(uTime * 10.0)));
    } else if (layer == 1) {
      // Time drifts the gradient field instead of freezing it.
      value = perlin(p * 3.2 + vec2(uTime * 0.18, uTime * 0.12));
    } else {
      value = 1.0 - smoothstep(0.05, 0.95, voronoi(p * 4.5, uTime));
    }
    sum += vec3(value) * weights[layer];
    total += weights[layer];
  }

  float shade = sum.r / max(total, 0.001);
  vec3 col = mix(VOID_COLOR, MID_COLOR, smoothstep(0.22, 0.88, shade));

  // Stars: bright Voronoi cell centres, at most one twinkle step per second.
  vec2 starP = uv * 7.5 + uOffset;
  float cell = hash21(floor(starP));
  float star = pow(1.0 - voronoi(starP, uTime * 0.12), 24.0);
  star *= step(0.82, cell);
  float twinkle = 0.92 + 0.08 * sin(floor(uTime) * TAU + cell * TAU);
  col += AMBER * star * 0.6 * twinkle;

  fragColor = vec4(col, 1.0);
}
