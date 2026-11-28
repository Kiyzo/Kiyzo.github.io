import { canBurst, envelope } from '../core/burst';
import type { Palette } from '../core/presets';
import type { PerfMode, RendererMode, SignalState } from '../core/types';
import noiseFrag from './noise.frag.glsl?raw';
import crtFrag from './crt.frag.glsl?raw';
import quadVert from './quad.vert.glsl?raw';
import { baseQuality, nextQuality, type Quality } from './quality';

const VERT1 = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

// WebGL1 fallback: same visual language, no dynamic loops or integer uniforms.
const FRAG1 = `
precision mediump float;
varying vec2 vUv;
uniform vec2 uRes;
uniform float uTime;
float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
void main() {
  vec2 uv = vUv;
  float h = hash21(floor(uv * 240.0) + vec2(floor(uTime * 10.0)));
  vec2 drift = vec2(uTime * 0.18, uTime * 0.12);
  vec2 i = floor(uv * 3.2 + drift), f = fract(uv * 3.2 + drift);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash21(i), b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0)), d = hash21(i + vec2(1.0, 1.0));
  float perlin = mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  float shade = 0.45 * h + 0.55 * perlin;
  vec3 col = mix(vec3(0.027, 0.031, 0.043), vec3(0.10, 0.12, 0.17), smoothstep(0.2, 0.9, shade));
  float star = step(0.995, hash21(floor(uv * 90.0) + floor(uTime)));
  col += vec3(1.0, 0.416, 0.0) * star * 0.45;
  gl_FragColor = vec4(col, 1.0);
}`;

interface ProgramA {
  program: WebGLProgram;
  uRes: WebGLUniformLocation | null;
  uTime: WebGLUniformLocation | null;
  uWeight: WebGLUniformLocation | null;
  uScale: WebGLUniformLocation | null;
  uOffset: WebGLUniformLocation | null;
  uLayers: WebGLUniformLocation | null;
}

interface ProgramB {
  program: WebGLProgram;
  uNoise: WebGLUniformLocation | null;
  uSignal: WebGLUniformLocation | null;
  uBurst: WebGLUniformLocation | null;
  uPalette: WebGLUniformLocation | null;
  uReduced: WebGLUniformLocation | null;
  uRes: WebGLUniformLocation | null;
  uTime: WebGLUniformLocation | null;
}

interface Resources {
  a: ProgramA;
  b: ProgramB;
  fbo: WebGLFramebuffer;
  texture: WebGLTexture;
}

export interface Renderer {
  mode(): RendererMode;
  fps(): number;
  layers(): number;
  qualityLabel(): 'AUTO' | 'LOW';
  setPalette(palette: Palette): void;
  pulse(): void;
  resize(): void;
  render(timeSec: number, state: SignalState): void;
  burst(): void;
  dispose(): void;
}

function compile(gl: WebGL2RenderingContext | WebGLRenderingContext, type: number, source: string): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function link(gl: WebGL2RenderingContext | WebGLRenderingContext, vs: string, fs: string): WebGLProgram | null {
  const v = compile(gl, gl.VERTEX_SHADER, vs);
  const f = compile(gl, gl.FRAGMENT_SHADER, fs);
  if (!v || !f) return null;
  const program = gl.createProgram();
  if (!program) return null;
  gl.attachShader(program, v);
  gl.attachShader(program, f);
  gl.linkProgram(program);
  gl.deleteShader(v);
  gl.deleteShader(f);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  return program;
}

export function createRenderer(canvas: HTMLCanvasElement): Renderer {
  let gl2: WebGL2RenderingContext | null = null;
  let gl1: WebGLRenderingContext | null = null;
  let resources: Resources | null = null;
  let quad: WebGLBuffer | null = null;
  let quadLoc = 0;
  let rtWidth = 1;
  let rtHeight = 1;
  let cssWidth = 1;
  let cssHeight = 1;
  let emaFps = 60;
  let emaFrameMs = 16.7;
  let lastFrame = 0;
  let lastBurst = -10_000;
  let burstStart = -10_000;
  let pulseStart = -10_000;
  let palette: Palette = [[0.027, 0.031, 0.043], [0.10, 0.12, 0.17], [1, 0.416, 0]];
  let lost = false;
  let disposed = false;
  let frames = 0;
  let staticDrawn = false;
  let lastPerf: PerfMode = 'auto';
  let lastMobile = window.matchMedia('(max-width: 640px)').matches;
  let quality: Quality = baseQuality(window.matchMedia('(max-width: 640px)').matches, 'auto');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

  const mode = (): RendererMode => (gl2 ? 'webgl2' : gl1 ? 'webgl1' : 'css');

  function makeResources(gl: WebGL2RenderingContext): Resources | null {
    const pa = link(gl, quadVert, noiseFrag);
    const pb = link(gl, quadVert, crtFrag);
    if (!pa || !pb) return null;
    const texture = gl.createTexture();
    const fbo = gl.createFramebuffer();
    if (!texture || !fbo) return null;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return {
      a: {
        program: pa,
        uRes: gl.getUniformLocation(pa, 'uRes'),
        uTime: gl.getUniformLocation(pa, 'uTime'),
        uWeight: gl.getUniformLocation(pa, 'uWeight'),
        uScale: gl.getUniformLocation(pa, 'uScale'),
        uOffset: gl.getUniformLocation(pa, 'uOffset'),
        uLayers: gl.getUniformLocation(pa, 'uLayers'),
      },
      b: {
        program: pb,
        uNoise: gl.getUniformLocation(pb, 'uNoise'),
        uSignal: gl.getUniformLocation(pb, 'uSignal'),
        uBurst: gl.getUniformLocation(pb, 'uBurst'),
        uPalette: gl.getUniformLocation(pb, 'uPalette[0]'),
        uReduced: gl.getUniformLocation(pb, 'uReduced'),
        uRes: gl.getUniformLocation(pb, 'uRes'),
        uTime: gl.getUniformLocation(pb, 'uTime'),
      },
      fbo,
      texture,
    };
  }

  function init(): void {
    resources = null;
    quad = null;
    let context: WebGL2RenderingContext | WebGLRenderingContext | null = null;
    try {
      context = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
      if (context) gl2 = context as WebGL2RenderingContext;
      else {
        context = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false });
        if (context) gl1 = context as WebGLRenderingContext;
      }
    } catch {
      context = null;
    }
    if (!context) {
      document.documentElement.classList.add('no-webgl');
      return;
    }
    document.documentElement.classList.remove('no-webgl');
    if (gl2) {
      resources = makeResources(gl2);
      if (!resources) {
        gl2 = null;
        gl1 = context as unknown as WebGLRenderingContext;
      }
    }
    if (gl1) {
      const program = link(gl1, VERT1, FRAG1);
      quad = gl1.createBuffer();
      if (program && quad) {
        gl1.bindBuffer(gl1.ARRAY_BUFFER, quad);
        gl1.bufferData(gl1.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl1.STATIC_DRAW);
        quadLoc = gl1.getAttribLocation(program, 'aPos');
        resources = {
          a: { program, uRes: gl1.getUniformLocation(program, 'uRes'), uTime: gl1.getUniformLocation(program, 'uTime'), uWeight: null, uScale: null, uOffset: null, uLayers: null },
          b: { program, uNoise: null, uSignal: null, uBurst: null, uPalette: null, uReduced: null, uRes: null, uTime: null },
          fbo: null as unknown as WebGLFramebuffer,
          texture: null as unknown as WebGLTexture,
        };
      } else {
        gl1 = null;
      }
    }
    resize();
  }

  function resize(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    cssWidth = Math.max(1, canvas.clientWidth || window.innerWidth);
    cssHeight = Math.max(1, canvas.clientHeight || window.innerHeight);
    const w = Math.max(2, Math.round(cssWidth * dpr));
    const h = Math.max(2, Math.round(cssHeight * dpr));
    canvas.width = w;
    canvas.height = h;
    rtWidth = Math.max(2, Math.round(w * quality.rtScale));
    rtHeight = Math.max(2, Math.round(h * quality.rtScale));
    const gl = gl2 ?? gl1;
    if (!gl || !resources) return;
    if (gl2) {
      gl2.bindTexture(gl2.TEXTURE_2D, resources.texture);
      gl2.texImage2D(gl2.TEXTURE_2D, 0, gl2.RGBA, rtWidth, rtHeight, 0, gl2.RGBA, gl2.UNSIGNED_BYTE, null);
      gl2.bindFramebuffer(gl2.FRAMEBUFFER, resources.fbo);
      gl2.framebufferTexture2D(gl2.FRAMEBUFFER, gl2.COLOR_ATTACHMENT0, gl2.TEXTURE_2D, resources.texture, 0);
      gl2.bindFramebuffer(gl2.FRAMEBUFFER, null);
    }
  }

  function setU(gl: WebGLRenderingContext | WebGL2RenderingContext, loc: WebGLUniformLocation | null, value: number): void {
    if (loc) gl.uniform1f(loc, value);
  }

  function render(timeSec: number, state: SignalState): void {
    const now = performance.now();
    if (lastFrame > 0 && now > lastFrame) {
      const delta = now - lastFrame;
      emaFrameMs = emaFrameMs * 0.9 + delta * 0.1;
      emaFps = emaFps * 0.9 + Math.min(240, 1000 / delta) * 0.1;
    }
    lastFrame = now;
    const mobile = window.matchMedia('(max-width: 640px)').matches;
    if (mobile !== lastMobile) {
      lastMobile = mobile;
      quality = baseQuality(mobile, state.perf);
      staticDrawn = false;
      resize();
    }
    if (state.perf !== lastPerf) {
      lastPerf = state.perf;
      quality = baseQuality(mobile, state.perf);
      staticDrawn = false;
      resize();
    }
    if (++frames % 30 === 0) {
      const next = nextQuality(quality, emaFrameMs, mobile, state.perf);
      if (next.rtScale !== quality.rtScale) {
        quality = next;
        resize();
      } else {
        quality = next;
      }
    }
    if (lost || disposed) return;
    const gl = gl2 ?? gl1;
    if (!gl || !resources) return;
    if (canvas.width !== Math.max(2, Math.round(cssWidth * Math.min(window.devicePixelRatio || 1, 1.5)))) resize();
    if (!quality.staticFrame) staticDrawn = false;
    if (quality.staticFrame && staticDrawn) return;
    staticDrawn = quality.staticFrame;

    const signal = Math.max(0, Math.min(1, state.signal / 100));
    const burst = Math.max(envelope(now, burstStart), envelope(now, pulseStart) * 0.6);
    const reducedValue = reduced.matches ? 1 : 0;
    const renderTime = reduced.matches ? 0 : timeSec;

    if (gl2) {
      const { a, b } = resources;
      gl2.bindFramebuffer(gl2.FRAMEBUFFER, resources.fbo);
      gl2.viewport(0, 0, rtWidth, rtHeight);
      gl2.useProgram(a.program);
      if (a.uRes) gl2.uniform2f(a.uRes, rtWidth, rtHeight);
      setU(gl2, a.uTime, renderTime);
      if (a.uWeight) gl2.uniform3f(a.uWeight, state.weights.random, state.weights.perlin, state.weights.voronoi);
      if (a.uScale) gl2.uniform3f(a.uScale, state.scale[0] * state.overlay, state.scale[1] * state.overlay, state.scale[2] * state.overlay);
      if (a.uOffset) gl2.uniform2f(a.uOffset, state.offset[0], state.offset[1]);
      if (a.uLayers) gl2.uniform1i(a.uLayers, quality.layers);
      gl2.drawArrays(gl2.TRIANGLES, 0, 3);

      gl2.bindFramebuffer(gl2.FRAMEBUFFER, null);
      gl2.viewport(0, 0, canvas.width, canvas.height);
      gl2.useProgram(b.program);
      gl2.activeTexture(gl2.TEXTURE0);
      gl2.bindTexture(gl2.TEXTURE_2D, resources.texture);
      if (b.uNoise) gl2.uniform1i(b.uNoise, 0);
      setU(gl2, b.uSignal, signal);
      setU(gl2, b.uBurst, burst * (1 - reducedValue));
      if (b.uPalette) {
        gl2.uniform3fv(b.uPalette, new Float32Array([
          palette[0][0], palette[0][1], palette[0][2],
          palette[1][0], palette[1][1], palette[1][2],
          palette[2][0], palette[2][1], palette[2][2],
        ]));
      }
      setU(gl2, b.uReduced, reducedValue);
      if (b.uRes) gl2.uniform2f(b.uRes, canvas.width, canvas.height);
      setU(gl2, b.uTime, renderTime);
      gl2.drawArrays(gl2.TRIANGLES, 0, 3);
    } else if (gl1) {
      gl1.viewport(0, 0, canvas.width, canvas.height);
      gl1.useProgram(resources.a.program);
      gl1.bindBuffer(gl1.ARRAY_BUFFER, quad);
      gl1.enableVertexAttribArray(quadLoc);
      gl1.vertexAttribPointer(quadLoc, 2, gl1.FLOAT, false, 0, 0);
      if (resources.a.uRes) gl1.uniform2f(resources.a.uRes, canvas.width, canvas.height);
      setU(gl1, resources.a.uTime, renderTime);
      gl1.drawArrays(gl1.TRIANGLE_STRIP, 0, 4);
    }
  }

  function onLost(event: Event): void {
    event.preventDefault();
    lost = true;
    resources = null;
  }

  function onRestored(): void {
    lost = false;
    init();
  }

  canvas.addEventListener('webglcontextlost', onLost, false);
  canvas.addEventListener('webglcontextrestored', onRestored, false);
  window.addEventListener('resize', resize, { passive: true });
  init();

  return {
    mode,
    fps: () => emaFps,
    layers: () => quality.layers,
    qualityLabel: () => quality.label,
    setPalette: (next: Palette) => {
      palette = next;
    },
    pulse: () => {
      if (reduced.matches) return;
      pulseStart = performance.now();
    },
    resize,
    render,
    burst: () => {
      const now = performance.now();
      if (!canBurst(now, lastBurst, reduced.matches)) return;
      lastBurst = now;
      burstStart = now;
    },
    dispose: () => {
      disposed = true;
      canvas.removeEventListener('webglcontextlost', onLost, false);
      canvas.removeEventListener('webglcontextrestored', onRestored, false);
      window.removeEventListener('resize', resize);
    },
  };
}
