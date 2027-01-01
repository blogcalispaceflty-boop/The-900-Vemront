// ---------------------------------------------------------------------------
// THE 900 — photographic finish: soft contact shading (SSAO) + film grade
// ---------------------------------------------------------------------------
import * as THREE from './vendor/three.module.js';

const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

export class Finish {
  constructor(renderer) {
    this.r = renderer; this.scale = 1; this.n = 0;
    const o = { type: THREE.HalfFloatType, samples: 4 };
    this.rt = new THREE.WebGLRenderTarget(4, 4, o);
    this.rt.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    this.ao = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false });
    this.cam = new THREE.Camera(); this.scene = new THREE.Scene();
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.scene.add(this.quad);
    this.aoMat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: VS,
      uniforms: { tD: { value: this.rt.depthTexture }, iP: { value: new THREE.Matrix4() }, P: { value: new THREE.Matrix4() },
        px: { value: new THREE.Vector2() }, rad: { value: 1.1 }, power: { value: 1.5 } },
      fragmentShader: `
        varying vec2 vUv; uniform sampler2D tD; uniform mat4 iP, P; uniform vec2 px; uniform float rad, power;
        vec3 vp(vec2 u){ vec4 p = iP * vec4(vec3(u, texture2D(tD, u).r) * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
        void main(){
          float d = texture2D(tD, vUv).r; if (d > 0.99999) { gl_FragColor = vec4(1.0); return; }
          vec3 p = vp(vUv);
          vec3 l = p - vp(vUv - vec2(px.x, 0.)), r = vp(vUv + vec2(px.x, 0.)) - p;
          vec3 b = p - vp(vUv - vec2(0., px.y)), t = vp(vUv + vec2(0., px.y)) - p;
          vec3 n = normalize(cross(abs(l.z) < abs(r.z) ? l : r, abs(b.z) < abs(t.z) ? b : t));
          float rr = clamp(rad * P[1][1] * 0.5 / -p.z, px.y * 2.0, 0.12);
          float asp = px.x / px.y;
          float phi = 6.2831 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
          float s = 0.0;
          for (int i = 0; i < 11; i++) {
            float a = (float(i) + 0.5) / 11.0, th = a * 6.2831 * 3.0 + phi;
            vec3 v = vp(vUv + vec2(cos(th) * asp, sin(th)) * rr * a) - p;
            float vv = dot(v, v);
            s += max(0.0, dot(v, n) - 0.012 - 0.0009 * -p.z) / (vv + 0.02) * max(0.0, 1.0 - vv / (rad * rad * 1.6));
          }
          float ao = pow(clamp(1.0 - s * 2.0 * rad / 11.0 * 0.55, 0.0, 1.0), power);
          gl_FragColor = vec4(mix(ao, 1.0, smoothstep(160.0, 320.0, -p.z)));
        }` });
    this.outMat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, transparent: true, blending: THREE.NoBlending, vertexShader: VS,
      uniforms: { tC: { value: this.rt.texture }, tA: { value: this.ao.texture }, apx: { value: new THREE.Vector2() }, tB: { value: null }, fine: { value: 0 }, time: { value: 0 }, vig: { value: 0.22 } },
      fragmentShader: `
        varying vec2 vUv; uniform sampler2D tC, tA, tB; uniform vec2 apx; uniform float time, vig, fine;
        void main(){
          vec4 c = texture2D(tC, vUv);
          float a = 0.25 * (texture2D(tA, vUv + apx * vec2(-1., -1.)).r + texture2D(tA, vUv + apx * vec2(1., -1.)).r
                          + texture2D(tA, vUv + apx * vec2(-1., 1.)).r + texture2D(tA, vUv + apx).r);
          c.rgb *= mix(vec3(0.16, 0.15, 0.17), vec3(1.0), a);
          if (fine > 0.0) c = mix(c, texture2D(tB, vUv), fine);      // the slowly built, soft-lit picture
          vec2 q = vUv - 0.5; c.rgb *= 1.0 - vig * smoothstep(0.15, 0.75, dot(q, q) * 2.0);
          gl_FragColor = vec4(c.rgb, c.a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          float gr = fract(sin(dot(gl_FragCoord.xy + time, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
          gl_FragColor.rgb += gr * 0.008 * gl_FragColor.a;
        }` });
  }
  size() {
    const s = this.r.getDrawingBufferSize(new THREE.Vector2()).multiplyScalar(this.scale).ceil();      // moving picture may be smaller than the canvas
    this.n = 0; this.outMat.uniforms.fine.value = 0;
    this.rt.setSize(s.x, s.y); const w = Math.ceil(s.x / 2), h = Math.ceil(s.y / 2); this.ao.setSize(w, h);
    this.aoMat.uniforms.px.value.set(1 / s.x, 1 / s.y); this.outMat.uniforms.apx.value.set(1 / w, 1 / h);
  }
  render(scene, camera, { radius = 1.1, power = 1.5, vignette = 0.22 } = {}) {
    const r = this.r, u = this.aoMat.uniforms;
    r.setRenderTarget(this.rt); r.render(scene, camera);
    u.iP.value.copy(camera.projectionMatrixInverse); u.P.value.copy(camera.projectionMatrix); u.rad.value = radius; u.power.value = power;
    this.quad.material = this.aoMat; r.setRenderTarget(this.ao); r.render(this.scene, this.cam);
    this.outMat.uniforms.vig.value = vignette; this.present();
  }
  present() { const r = this.r; this.outMat.uniforms.time.value = (performance.now() * 0.06) % 97; this.quad.material = this.outMat; r.setRenderTarget(null); r.render(this.scene, this.cam); }

  // ---------- still picture ----------
  // While the camera rests, the scene is drawn many times from points across the sun's disc and the sky dome and
  // averaged at full resolution: real soft shadows, natural shading under balconies, and clean edges.
  sample(scene, camera, sun, i, N) {
    const r = this.r, full = r.getDrawingBufferSize(new THREE.Vector2());
    if (!this.one || this.one.width !== full.x || this.one.height !== full.y) {
      this.one?.dispose(); this.sum?.dispose();
      this.one = new THREE.WebGLRenderTarget(full.x, full.y, { type: THREE.HalfFloatType, samples: 2 });
      this.sum = new THREE.WebGLRenderTarget(full.x, full.y, { type: THREE.HalfFloatType, depthBuffer: false }); this.outMat.uniforms.tB.value = this.sum.texture;
    }
    this.addMat ||= new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, transparent: true, vertexShader: VS, uniforms: { t: { value: null }, w: { value: 1 } },
      fragmentShader: 'varying vec2 vUv; uniform sampler2D t; uniform float w; void main(){ gl_FragColor = vec4(min(texture2D(t, vUv).rgb, vec3(24.0)), w); }' });
    if (!this.mats) { const m = new Set(); scene.traverse((o) => [].concat(o.material || []).forEach((q) => q.isMeshStandardMaterial && m.add(q))); this.mats = [...m].map((q) => [q, q.envMapIntensity]); }
    const suns = Math.max(4, Math.round(N * 0.36)), skies = N - suns, at = sun.position.clone(), c0 = sun.color.clone(), i0 = sun.intensity, to = sun.target.position, L = at.distanceTo(to), d = at.clone().sub(to).normalize();
    if (i < suns) {
      const t1 = new THREE.Vector3(0, 1, 0).cross(d).normalize(), t2 = new THREE.Vector3().crossVectors(d, t1), a = i * 2.39996, q = Math.sqrt((i + 0.5) / suns) * 0.016;
      d.addScaledVector(t1, Math.cos(a) * q).addScaledVector(t2, Math.sin(a) * q).normalize(); sun.intensity = i0 * N / suns;
    } else {
      const k = i - suns, y = Math.sqrt(1 - ((k + 0.5) / skies) * 0.97), a = k * 2.39996 + 0.7, q = Math.sqrt(1 - y * y);
      d.set(Math.cos(a) * q, Math.max(y, 0.14), Math.sin(a) * q).normalize(); sun.color.set('#b9cdea'); sun.intensity = 2.1 * N / skies;
    }
    sun.position.copy(to).addScaledVector(d, L); sun.updateMatrixWorld(); r.shadowMap.needsUpdate = true;
    for (const [m, e] of this.mats) m.envMapIntensity = e * (m.roughness > 0.4 ? 0.45 : 1);
    r.setRenderTarget(this.one); r.render(scene, camera);
    for (const [m, e] of this.mats) m.envMapIntensity = e;
    sun.position.copy(at); sun.color.copy(c0); sun.intensity = i0; sun.updateMatrixWorld();
    const ac = r.autoClear; r.autoClear = false; this.addMat.uniforms.t.value = this.one.texture; this.addMat.uniforms.w.value = 1 / (i + 1);
    this.quad.material = this.addMat; r.setRenderTarget(this.sum); r.render(this.scene, this.cam); r.autoClear = ac; r.setRenderTarget(null);
  }
  dispose() { for (const t of [this.rt, this.ao, this.one, this.sum]) t?.dispose(); }
}
