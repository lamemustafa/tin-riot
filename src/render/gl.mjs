// One batch of textured quads. Colours are premultiplied, so `add` can slide a sprite from solid to pure light.
const VERT = `#version 300 es
layout(location=0) in vec2 corner;
layout(location=1) in vec4 box;    // centre x, centre y, width, height
layout(location=2) in vec4 uv;
layout(location=3) in vec4 tint;
layout(location=4) in vec4 extra;  // turn, add, flash, texture
uniform vec4 view;                 // x, y, scale x, scale y
out vec2 vUv; out vec4 vTint; out vec3 vExtra;
void main(){
  float c=cos(extra.x), s=sin(extra.x);
  vec2 p=corner*box.zw; p=vec2(p.x*c-p.y*s,p.x*s+p.y*c)+box.xy;
  gl_Position=vec4((p-view.xy)*view.zw,0.,1.);
  vUv=mix(uv.xy,uv.zw,corner+.5); vTint=tint; vExtra=extra.yzw;
}`
const FRAG = `#version 300 es
precision mediump float;
uniform sampler2D t0,t1,t2;
in vec2 vUv; in vec4 vTint; in vec3 vExtra; out vec4 o;
void main(){
  vec4 c = vExtra.z<.5 ? texture(t0,vUv) : vExtra.z<1.5 ? texture(t1,vUv) : texture(t2,vUv);
  c.rgb = mix(c.rgb, vec3(c.a), vExtra.y) * vTint.rgb;
  c *= vTint.a;
  o = vec4(c.rgb, c.a*(1.-vExtra.x));
}`
const FLOATS = 16, MAX = 6000

export function createGl(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance', preserveDrawingBuffer: false })
  if (!gl) return null
  const data = new Float32Array(MAX * FLOATS)
  let program, view, buffer, count = 0, draws = 0, sprites = 0
  const textures = []

  function setup() {
    const make = (type, source) => { const s = gl.createShader(type); gl.shaderSource(s, source); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s)); return s }
    program = gl.createProgram()
    gl.attachShader(program, make(gl.VERTEX_SHADER, VERT)); gl.attachShader(program, make(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(program); gl.useProgram(program)
    ;['t0', 't1', 't2'].forEach((n, i) => gl.uniform1i(gl.getUniformLocation(program, n), i))
    view = gl.getUniformLocation(program, 'view')
    gl.bindVertexArray(gl.createVertexArray())
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-0.5, -0.5, 0.5, -0.5, -0.5, 0.5, 0.5, 0.5]), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    buffer = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW)
    for (let i = 0; i < 4; i++) { gl.enableVertexAttribArray(i + 1); gl.vertexAttribPointer(i + 1, 4, gl.FLOAT, false, FLOATS * 4, i * 16); gl.vertexAttribDivisor(i + 1, 1) }
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
    textures.forEach((t, i) => t && load(i, t.source, t.smooth))
  }
  function load(slot, source, smooth = true) {
    if (textures[slot]?.texture && !gl.isContextLost()) gl.deleteTexture(textures[slot].texture)
    const texture = gl.createTexture()
    gl.activeTexture(gl.TEXTURE0 + slot); gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    if (smooth) { gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR) } else gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    textures[slot] = { source, smooth, texture }
  }
  function flush() {
    if (!count) return
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, count * FLOATS)
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count)
    draws++; sprites += count; count = 0
  }
  setup()
  canvas.addEventListener('webglcontextlost', (e) => e.preventDefault())
  canvas.addEventListener('webglcontextrestored', setup)

  return {
    max: gl.getParameter(gl.MAX_TEXTURE_SIZE),
    ok: () => !gl.isContextLost(),
    load,
    get stats() { return { draws, sprites } },
    begin(w, h, r, g, b) { draws = 0; sprites = 0; gl.viewport(0, 0, w, h); gl.clearColor(r, g, b, 1); gl.clear(gl.COLOR_BUFFER_BIT) },
    // Camera centre and how many units fit across and down.
    look(x, y, w, h) { flush(); gl.uniform4f(view, x, y, 2 / w, -2 / h) },
    quad(tex, u0, v0, u1, v1, x, y, w, h, turn, r, g, b, a, add, flash) {
      if (count === MAX) flush()
      const o = count++ * FLOATS
      data[o] = x; data[o + 1] = y; data[o + 2] = w; data[o + 3] = h
      data[o + 4] = u0; data[o + 5] = v0; data[o + 6] = u1; data[o + 7] = v1
      data[o + 8] = r; data[o + 9] = g; data[o + 10] = b; data[o + 11] = a
      data[o + 12] = turn; data[o + 13] = add; data[o + 14] = flash; data[o + 15] = tex
    },
    end: flush,
  }
}
