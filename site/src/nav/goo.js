// The nav's goo: one signed-distance field (bar + drips + falling drops + hover blob, smoothly
// unioned) shaded as soft 2.5D: bevel lighting, a gloss highlight, pin 3's gradient rim, an outer
// glow and a drop shadow. WebGL2, one full-screen triangle. Returns null where WebGL2 is missing.
export const MAX_DRIPS = 40;
export const MAX_DROPS = 32;

const VS = `#version 300 es
in vec2 a; void main(){ gl_Position = vec4(a, 0.0, 1.0); }`;

const FS = `#version 300 es
precision highp float;
uniform vec2 uRes; uniform float uDpr;
uniform vec4 uBar; uniform float uRadius;
uniform int uNDrip; uniform vec4 uDrip[${MAX_DRIPS}];
uniform int uNDrop; uniform vec4 uDrop[${MAX_DROPS}];
uniform vec3 uBlob; uniform float uMood, uTamper, uTime;
out vec4 o;

float sdBox(vec2 p, vec2 c, vec2 h, float r){ vec2 q = abs(p - c) - h + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
float smin(float a, float b, float k){ float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }
float sdSeg(vec2 p, vec2 a, vec2 b, float r){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h) - r; }

float scene(vec2 p){
  vec2 c = (uBar.xy + uBar.zw) * 0.5, h = (uBar.zw - uBar.xy) * 0.5;
  float d = sdBox(p, c, h, uRadius);
  for (int i = 0; i < ${MAX_DRIPS}; i++) {
    if (i >= uNDrip) break;
    vec4 q = uDrip[i];
    // cull only beyond the glow and shadow range (70px), or the cut shows as a seam
    if (q.z < 0.6 || abs(p.x - q.x) > q.w * 2.0 + 70.0 || p.y < q.y - 70.0 || p.y > q.y + q.z + q.w * 2.0 + 70.0) continue;
    float g = clamp(q.z / 70.0, 0.0, 1.0);
    float neck = q.w * mix(0.62, 0.3, g);
    float bulb = q.w * mix(0.55, 0.95, clamp(q.z / 40.0, 0.0, 1.0));
    float dd = smin(sdSeg(p, vec2(q.x, q.y - 6.0), vec2(q.x, q.y + q.z), neck), length(p - vec2(q.x, q.y + q.z)) - bulb, 7.0);
    d = smin(d, dd, 11.0);
  }
  for (int i = 0; i < ${MAX_DROPS}; i++) {
    if (i >= uNDrop) break;
    vec4 q = uDrop[i];
    if (abs(p.x - q.x) > q.z * 2.0 + 70.0 || abs(p.y - q.y) > q.z * q.w * 2.0 + 70.0) continue;
    vec2 e = p - q.xy; e.y /= q.w;
    d = smin(d, (length(e) - q.z) * mix(1.0, q.w, 0.5), 9.0);
  }
  if (uBlob.z > 0.5) d = smin(d, length(p - uBlob.xy) - uBlob.z, 16.0);
  return d;
}

void main(){
  vec2 p = vec2(gl_FragCoord.x, uRes.y * uDpr - gl_FragCoord.y) / uDpr;
  float d = scene(p);
  if (d > 60.0) { o = vec4(0.0); return; }
  float e = 0.6;
  float gx = (scene(p + vec2(e, 0.0)) - d) / e;
  float gy = (scene(p + vec2(0.0, e)) - d) / e;
  vec2 g = vec2(gx, gy);
  float aa = 0.55 + 0.6 / uDpr;

  // pin 1's sheet: pale grey-blue, going greyer down the drips (cream after Revive)
  vec3 surf = mix(vec3(0.776, 0.827, 0.863), vec3(1.0, 0.961, 0.898), uMood);
  surf *= mix(1.0, mix(0.74, 0.88, uMood), smoothstep(uBar.w - 4.0, uBar.w + 90.0, p.y));
  surf = mix(surf, vec3(0.60, 0.66, 0.74), (1.0 - uMood) * smoothstep(uBar.w + 6.0, uBar.w + 160.0, p.y) * 0.4);
  float t = clamp(p.x / uRes.x, 0.0, 1.0);
  vec3 r1 = mix(vec3(0.639, 0.361, 1.0), vec3(1.0, 0.624, 0.110), uMood);
  vec3 r2 = mix(vec3(0.357, 0.843, 1.0), vec3(1.0, 0.420, 0.300), uMood);
  vec3 r3 = mix(vec3(0.722, 1.0, 0.235), vec3(1.0, 0.176, 0.459), uMood);
  vec3 rim = t < 0.5 ? mix(r1, r2, t * 2.0) : mix(r2, r3, t * 2.0 - 1.0);
  rim = mix(rim, vec3(1.0, 0.31, 0.85), uTamper);

  // soft 2.5D: a rounded bevel, lit from the top left
  float bev = 10.0;
  float edge = 1.0 - smoothstep(0.0, bev, -d);
  vec3 n = normalize(vec3(g * edge * 1.7, 1.0));
  vec3 L = normalize(vec3(-0.35, -0.85, 0.6));
  float dif = clamp(dot(n, L), 0.0, 1.0);
  float spec = pow(max(dot(n, normalize(L + vec3(0.0, 0.0, 1.0))), 0.0), 46.0);
  vec3 col = surf * (0.8 + 0.3 * dif) + spec * mix(0.42, 0.55, uMood);
  float rimBand = 1.0 - smoothstep(1.1, 2.9, abs(d + 1.5));
  col = mix(col, rim, rimBand * 0.95);
  col += rim * 0.05 * (1.0 - smoothstep(0.0, 22.0, -d));

  float fill = 1.0 - smoothstep(-aa, aa, d);
  float out1 = 1.0 - fill;
  float glow = out1 * exp(-max(d, 0.0) / 5.0) * mix(0.42, 0.32, uMood);
  float sd = d - 10.0 * gy;
  float shadow = out1 * (1.0 - smoothstep(-4.0, 26.0, sd)) * mix(0.42, 0.18, uMood);

  vec3 c = vec3(0.0); float a = shadow;
  c = rim * glow + c * (1.0 - glow); a = glow + a * (1.0 - glow);
  c = col * fill + c * (1.0 - fill); a = fill + a * (1.0 - fill);
  o = vec4(c, a);
}`;

export class Goo {
  static create(canvas) {
    const gl = canvas.getContext("webgl2", { premultipliedAlpha: true, alpha: true, antialias: false, powerPreference: "high-performance" });
    if (!gl) return null;
    try { return new Goo(canvas, gl); } catch (e) { console.warn("goo shader failed", e); return null; }
  }
  constructor(canvas, gl) {
    this.canvas = canvas; this.gl = gl;
    const sh = (type, src) => {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    };
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
    gl.useProgram(pr);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, "a"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    this.u = {};
    for (const n of ["uRes", "uDpr", "uBar", "uRadius", "uNDrip", "uDrip", "uNDrop", "uDrop", "uBlob", "uMood", "uTamper", "uTime"]) this.u[n] = gl.getUniformLocation(pr, n);
    gl.clearColor(0, 0, 0, 0);
    this.w = 0; this.h = 0; this.dpr = 1;
  }
  resize(w, h, dpr) {
    if (w === this.w && h === this.h && dpr === this.dpr) return;
    this.w = w; this.h = h; this.dpr = dpr;
    this.canvas.width = Math.round(w * dpr); this.canvas.height = Math.round(h * dpr);
    this.canvas.style.width = w + "px"; this.canvas.style.height = h + "px";
    this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
  }
  render(s) {
    const { gl, u } = this;
    gl.uniform2f(u.uRes, this.w, this.h); gl.uniform1f(u.uDpr, this.dpr);
    gl.uniform4f(u.uBar, s.bar[0], s.bar[1], s.bar[2], s.bar[3]); gl.uniform1f(u.uRadius, s.radius);
    gl.uniform1i(u.uNDrip, s.nDrip); gl.uniform4fv(u.uDrip, s.drips);
    gl.uniform1i(u.uNDrop, s.nDrop); gl.uniform4fv(u.uDrop, s.drops);
    gl.uniform3f(u.uBlob, s.blob[0], s.blob[1], s.blob[2]);
    gl.uniform1f(u.uMood, s.mood); gl.uniform1f(u.uTamper, s.tamper); gl.uniform1f(u.uTime, s.time);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
