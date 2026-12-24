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

  /**
   * 自機のすぐ後ろに並ばせる。帰還の演出で使う。
   * @param time 経過時間（秒）
   * @param position 自機の位置
   * @param quaternion 自機の向き
   */
  escort(time: number, position: Vector3, quaternion: Quaternion): void {
    this.group.visible = true;
    this.models.forEach((model, i) => {
      const side = i === 0 ? 1 : -1;
      model.position
        .set(side * (14 + Math.sin(time * 0.8 + i) * 0.7), -2 + i * 2.2 + Math.cos(time * 1.1 + i * 2) * 0.6, 9 + i * 4)
        .applyQuaternion(quaternion)
        .add(position);
      model.quaternion.copy(quaternion);
      this.drawFlames(model, 0);
    });
  }

  /**
   * 噴射炎を描く。
   * @param model 機体
   * @param boost 加速の度合い（0〜1）
   */
  private drawFlames(model: Group, boost: number): void {
    for (const engine of [1, -1]) {
      const x = PLAYER_ENGINE[0] * engine;
      this.a.set(x, PLAYER_ENGINE[1], PLAYER_ENGINE[2]).applyQuaternion(model.quaternion).add(model.position);
      this.b.set(x, PLAYER_ENGINE[1], PLAYER_ENGINE[2] + 5 + boost * 8).applyQuaternion(model.quaternion).add(model.position);
      this.gfx.beams.add(this.a, this.b, 0.6, FLAME, 1 + boost, BeamStyle.flame);
    }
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
      this.drawFlames(model, slide);
    });
  }
}
