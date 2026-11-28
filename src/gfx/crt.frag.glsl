#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uNoise;
uniform float uSignal;
uniform float uBurst;
uniform vec3 uPalette[3];
uniform float uReduced;
uniform vec2 uRes;
out vec4 fragColor;

void main() {
  vec2 uv = vUv;
  float d = length(uv - 0.5);
  uv = 0.5 + (uv - 0.5) * (1.0 + 0.018 * d * d * (1.0 - uSignal));
  vec3 col = texture(uNoise, clamp(uv, 0.0, 1.0)).rgb;
  float scan = 0.975 + 0.025 * sin(vUv.y * uRes.y * 2.0);
  col *= mix(1.0, scan, (1.0 - uSignal) * (1.0 - uReduced));
  fragColor = vec4(col, 1.0);
}
