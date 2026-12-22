/** 僚機。出撃の直後に並んで飛び、しばらくすると左右に分かれていく。 */
import { Color, Group, Mesh, Quaternion, Vector3 } from 'three';
import type { ColorRepresentation } from 'three';
import { clamp, easeInOutCubic } from '../core/math';
import { RailFrame } from '../core/rail';
import type { Rail } from '../core/rail';
import { BeamStyle } from './beams';
import type { Graphics } from './graphics';
import { HullMaterial } from './materials';
import { buildPlayerBody, buildPlayerWing, PLAYER_ENGINE, PLAYER_WING_ROOT } from './ships';

/** 噴射炎の色。 */
const FLAME = new Color(0.35, 0.8, 1.5);

/**
 * 僚機の機体を組み立てる。
 * @param gfx 描画
 * @param tint 機体に掛ける色
 * @returns 表示物
 */
export function createWingmanModel(gfx: Graphics, tint: ColorRepresentation): Group {
  const material = new HullMaterial(gfx.textures, { color: tint, tile: 9, panel: 0.6, bump: false, rim: 0x9fd0ff, rimPower: 0.5 });
  const model = new Group();
  model.add(new Mesh(buildPlayerBody(), material));
  const wing = buildPlayerWing();
  for (const side of [1, -1]) {
    const mesh = new Mesh(wing, material);
    mesh.scale.x = side;
    mesh.position.set(PLAYER_WING_ROOT[0] * side, PLAYER_WING_ROOT[1], PLAYER_WING_ROOT[2]);
    model.add(mesh);
  }
  model.traverse((node) => (node.castShadow = true));
  return model;
}

/** 2 機の僚機。 */
export class Wingmen {
  /** 場面に置く表示物。 */
  readonly group = new Group();
  /** 機体（右、左の順）。 */
  private readonly models: Group[];
  /** 分かれ始めてからの時間（秒）。まだなら負の値。 */
  private leaving = -1;
  /** 計算用の一時領域。 */
  private readonly frame = new RailFrame();
  /** 計算用の一時領域。 */
  private readonly a = new Vector3();
  /** 計算用の一時領域。 */
  private readonly b = new Vector3();
  /** 計算用の一時領域。 */
  private readonly turn = new Quaternion();
  /** 前後の軸。 */
  private readonly axis = new Vector3(0, 0, 1);

  /**
   * @param gfx 描画
   */
  constructor(private readonly gfx: Graphics) {
    this.models = [createWingmanModel(gfx, 0xffe2c4), createWingmanModel(gfx, 0xcfe8c9)];
    this.group.add(...this.models);
  }

  /** 編隊に戻す。 */
  reset(): void {
    this.leaving = -1;
    this.group.visible = true;
  }

  /** 左右に分かれさせる。 */
  leave(): void {
    if (this.leaving < 0) this.leaving = 0;
  }

  /** 表示を消す。 */
  hide(): void {
    this.group.visible = false;
  }

  /**
   * レールに沿って並んで飛ばす。
   * @param dt 経過秒数
   * @param time 経過時間（秒）
   * @param rail レール
   * @param distance 自機のレール上の距離
   */
  update(dt: number, time: number, rail: Rail, distance: number): void {
    if (!this.group.visible) return;
    if (this.leaving >= 0) this.leaving += dt;
    const away = clamp(this.leaving / 2.6, 0, 1);
    if (away >= 1) {
      this.group.visible = false;
      return;
    }
    const slide = easeInOutCubic(away);
    this.models.forEach((model, i) => {
      const side = i === 0 ? 1 : -1;
      const x = side * (15 + slide * 120) + Math.sin(time * 0.9 + i * 2) * 0.8;
      const y = -1.5 + i * 2.4 + Math.cos(time * 1.1 + i) * 0.6 + slide * 34;
      const z = distance + 13 - i * 5 + slide * 90;
      rail.sample(z, this.frame);
      rail.toWorld(z, x, y, model.position);
      this.turn.setFromAxisAngle(this.axis, -side * Math.sin(Math.min(1, away * 2.4) * Math.PI * 0.5) * 1.1 * (away > 0 ? 1 : 0));
      model.quaternion.copy(this.frame.quaternion).multiply(this.turn);
      for (const engine of [1, -1]) {
        this.a.set(PLAYER_ENGINE[0] * engine, PLAYER_ENGINE[1], PLAYER_ENGINE[2]).applyQuaternion(model.quaternion).add(model.position);
        this.b.set(PLAYER_ENGINE[0] * engine, PLAYER_ENGINE[1], PLAYER_ENGINE[2] + 5 + slide * 8).applyQuaternion(model.quaternion).add(model.position);
        this.gfx.beams.add(this.a, this.b, 0.6, FLAME, 1 + slide, BeamStyle.flame);
      }
    });
  }
}
