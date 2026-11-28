#version 300 es
precision highp float;
in vec2 vUv;
uniform vec2 uRes;
uniform float uTime;
uniform vec3 uWeight;
uniform vec3 uScale;
uniform vec2 uOffset;
out vec4 fragColor;

void main() {
  vec2 p = (gl_FragCoord.xy / uRes) * uScale.xy + uOffset;
  float h = fract(sin(dot(floor(p * 90.0), vec2(12.9898, 78.233))) * 43758.5453);
  vec3 col = vec3(0.027, 0.031, 0.043) + h * 0.024;
  fragColor = vec4(col, 1.0);
}
