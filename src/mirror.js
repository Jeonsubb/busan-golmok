// 바다에 비치는 모습. 카메라를 물 아래로 뒤집어 작은 화면에 한 번 더 그리고, 바다 셰이더가 그 그림을 물결대로 흔들어 쓴다
import * as THREE from 'three';
const V = () => new THREE.Vector3(),
  d = V(),
  u = V(),
  p = V(),
  pl = new THREE.Plane(),
  n4 = new THREE.Vector4(),
  q = new THREE.Vector4(),
  UP = new THREE.Vector3(0, 1, 0);
export class Mirror {
  constructor(R, mat) {
    this.R = R;
    this.mat = mat;
    this.cm = new THREE.PerspectiveCamera();
    this.m = new THREE.Matrix4();
    this.t = new THREE.WebGLRenderTarget(4, 4, {
      type: THREE.HalfFloatType,
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
      samples: 2,
    });
    this.w = 0;
  }
  // hide: 거울에 안 비칠 것. k: 비치는 세기
  render(scene, cam, hide, k = 1) {
    const R = this.R,
      U = this.mat.uniforms,
      c = this.cm,
      s = R.getDrawingBufferSize(new THREE.Vector2()),
      W = Math.min(1100, s.x >> 1),
      H = Math.round((W * s.y) / s.x);
    if (this.w != W || this.h != H) {
      this.w = W;
      this.h = H;
      this.t.setSize(W, H);
    }
    cam.updateMatrixWorld();
    p.setFromMatrixPosition(cam.matrixWorld);
    cam.getWorldDirection(d);
    u.set(0, 1, 0).applyQuaternion(cam.quaternion);
    c.position.set(p.x, -p.y, p.z);
    c.up.set(u.x, -u.y, u.z).negate();
    d.set(d.x, -d.y, d.z).add(c.position);
    c.up.set(u.x, -u.y, u.z);
    c.lookAt(d);
    c.near = cam.near;
    c.far = cam.far;
    c.projectionMatrix.copy(cam.projectionMatrix);
    c.updateMatrixWorld();
    c.matrixWorldInverse.copy(c.matrixWorld).invert();
    this.m
      .set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(c.projectionMatrix)
      .multiply(c.matrixWorldInverse);
    U.uRm.value.copy(this.m);
    // 물 아래에 잠긴 것은 잘라 낸다
    pl.setFromNormalAndCoplanarPoint(UP, p.set(0, 0.02, 0)).applyMatrix4(c.matrixWorldInverse);
    n4.set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant);
    const e = c.projectionMatrix.elements;
    q.set((Math.sign(n4.x) + e[8]) / e[0], (Math.sign(n4.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
    n4.multiplyScalar(2 / n4.dot(q));
    e[2] = n4.x;
    e[6] = n4.y;
    e[10] = n4.z + 1;
    e[14] = n4.w;
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    const vis = hide.map(o => o.visible),
      a = R.shadowMap.autoUpdate,
      rt = R.getRenderTarget();
    hide.forEach(o => (o.visible = false));
    R.shadowMap.autoUpdate = false;
    U.uRk.value = 0;
    U.uRf.value = null;
    R.setRenderTarget(this.t);
    R.clear();
    R.render(scene, c);
    R.setRenderTarget(rt);
    R.shadowMap.autoUpdate = a;
    hide.forEach((o, i) => (o.visible = vis[i]));
    U.uRf.value = this.t.texture;
    U.uRk.value = k;
  }
  off() {
    const U = this.mat.uniforms;
    if (U.uRk.value || U.uRf.value) {
      U.uRk.value = 0;
      U.uRf.value = null;
    }
  }
}
