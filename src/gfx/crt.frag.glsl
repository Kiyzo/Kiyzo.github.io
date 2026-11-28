#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uNoise;
uniform float uSignal;
uniform float uBurst;
uniform vec3 uPalette[3];
uniform float uReduced;
uniform vec2 uRes;
uniform float uTime;
out vec4 fragColor;

const vec3 AMBER = vec3(1.0, 0.416, 0.0);

float hash11(float p) {
  return fract(sin(p * 12.9898) * 43758.5453);
}

void main() {
  float amp = (1.0 - clamp(uSignal, 0.0, 1.0)) * (1.0 - uReduced);
  vec2 centered = vUv * 2.0 - 1.0;
  float radius2 = dot(centered, centered);

  // Barrel distortion: at most 0.03 of the half-extent.
  vec2 uv = vUv + centered * (0.03 * radius2) * amp;
  uv += vec2(0.002 * sin(vUv.y * 90.0 + uTime * 4.0) * uBurst, 0.0);

  // Chromatic split: at most 2 px at full distortion.
  float chroma = (1.6 / max(uRes.x, 1.0)) * amp * (1.0 + 2.0 * uBurst);
  vec3 col;
  col.r = texture(uNoise, clamp(uv + vec2(chroma, 0.0), 0.0, 1.0)).r;
  col.g = texture(uNoise, clamp(uv, 0.0, 1.0)).g;
  col.b = texture(uNoise, clamp(uv - vec2(chroma, 0.0), 0.0, 1.0)).b;

  float scan = 0.94 + 0.06 * sin(vUv.y * uRes.y * 1.6);
  col *= mix(1.0, scan, amp);

  // Tracking band and rare dropout, both small-area and scaled by signal/reduced.
  float band = exp(-pow((vUv.y - fract(uTime * 0.11)) * 18.0, 2.0));
  col += vec3(0.07, 0.08, 0.11) * band * amp;
  float dropout = step(0.992, hash11(floor(uTime * 3.0))) *
                  step(abs(vUv.y - fract(uTime * 0.63)), 0.010);
  col *= 1.0 - dropout * 0.55 * amp;

  // Single narrow burst band: no full-screen brightness jump.
  float burstBand = uBurst * exp(-pow((vUv.y - 0.5) * 14.0, 2.0));
  col += AMBER * burstBand * 0.10;

  col *= 1.0 - 0.32 * radius2;
  col = mix(col, col * (uPalette[1] * 4.0 + 0.4), 0.12);
  fragColor = vec4(col, 1.0);
}
