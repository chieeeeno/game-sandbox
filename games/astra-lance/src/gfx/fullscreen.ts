/** 画面全体（または描画先全体）に 1 枚の絵を描くための道具。 */
import { BufferAttribute, BufferGeometry, Mesh, NoBlending, OrthographicCamera, Scene, ShaderMaterial } from 'three';
import type { Blending, IUniform, WebGLRenderer, WebGLRenderTarget } from 'three';

/** 描画先全体を覆う三角形。すべての全画面描画で使い回す。 */
const TRIANGLE = new BufferGeometry();
TRIANGLE.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));

/** 全画面描画に共通の頂点の計算。 */
const VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = position.xy * 0.5 + 0.5;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }`;

/** 描画先全体に 1 枚の絵を描く。 */
export class FullscreenPass {
  /** 絵の計算。 */
  readonly material: ShaderMaterial;
  /** 描画用の場面。 */
  private readonly scene = new Scene();
  /** 描画用のカメラ。位置は使わない。 */
  private readonly camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);

  /**
   * @param fragmentShader 画素ごとの計算
   * @param uniforms 計算に渡す値
   * @param blending 重ね方
   */
  constructor(fragmentShader: string, uniforms: Record<string, IUniform>, blending: Blending = NoBlending) {
    this.material = new ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader,
      uniforms,
      blending,
      depthTest: false,
      depthWrite: false,
      transparent: blending !== NoBlending,
    });
    const mesh = new Mesh(TRIANGLE, this.material);
    mesh.frustumCulled = false;
    this.scene.add(mesh);
  }

  /**
   * 描画する。
   * @param renderer 描画装置
   * @param target 描画先（null なら画面）
   */
  render(renderer: WebGLRenderer, target: WebGLRenderTarget | null): void {
    renderer.setRenderTarget(target);
    renderer.render(this.scene, this.camera);
  }

  /** 使い終わった資源を解放する。 */
  dispose(): void {
    this.material.dispose();
  }
}
