// 발밑 그늘. 달빛이 건물에 가린 골목에서도 사람과 물건이 땅에 붙어 보이게 한다
import * as THREE from 'three';
import { clamp } from './util.js';
export class Foot {
  constructor(A, max) {
    this.A = A;
    this.max = max;
    this.n = 0;
    const g = new THREE.PlaneGeometry(2, 2);
    g.rotateX(-Math.PI / 2);
    this.k = new THREE.InstancedBufferAttribute(new Float32Array(max), 1);
    g.setAttribute('aK', this.k);
    this.m = new THREE.InstancedMesh(
      g,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -8,
        vertexShader:
          'attribute float aK;varying vec2 v;varying float k;void main(){v=uv*2.-1.;k=aK;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
        fragmentShader:
          'varying vec2 v;varying float k;void main(){gl_FragColor=vec4(.02,.016,.035,k*(1.-smoothstep(.12,1.,length(v))));}',
      }),
      max,
    );
    this.m.frustumCulled = false;
    this.m.renderOrder = 1;
    this.m.count = 0;
    A.scene.add(this.m);
  }
  clear() {
    this.n = 0;
    return this;
  }
  // y를 주면 단 위에 선 사람처럼 땅보다 높은 자리에 깐다
  add(x, z, r, q = r, a = 0, k = 0.55, y = null) {
    if (this.n >= this.max) return this;
    const A = this.A,
      g = A.T(x, z) + 0.05,
      up = y != null && y > g + 0.08,
      e = 0.3,
      X = up ? 0 : clamp((A.T(x + e, z) - A.T(x - e, z)) / 0.6, -0.8, 0.8),
      Z = up ? 0 : clamp((A.T(x, z + e) - A.T(x, z - e)) / 0.6, -0.8, 0.8),
      c = Math.cos(a),
      s = Math.sin(a),
      M = this.m.instanceMatrix.array,
      i = this.n * 16;
    M[i] = c * r;
    M[i + 1] = (X * c - Z * s) * r;
    M[i + 2] = -s * r;
    M[i + 3] = 0;
    M[i + 4] = -X;
    M[i + 5] = 1;
    M[i + 6] = -Z;
    M[i + 7] = 0;
    M[i + 8] = s * q;
    M[i + 9] = (X * s + Z * c) * q;
    M[i + 10] = c * q;
    M[i + 11] = 0;
    M[i + 12] = x;
    M[i + 13] = (up ? y : g) + 0.018;
    M[i + 14] = z;
    M[i + 15] = 1;
    this.k.array[this.n++] = k;
    return this;
  }
  done() {
    this.m.count = this.n;
    this.m.instanceMatrix.needsUpdate = this.k.needsUpdate = true;
  }
}
