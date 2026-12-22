/** ステージ 2 の景色。青い惑星の軌道上で撃ち合う、両軍の艦隊。 */
import { Color, Euler, Group, Mesh, Quaternion, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { clamp, easeOutCubic, Random } from '../../core/math';
import { RailFrame } from '../../core/rail';
import type { Rail } from '../../core/rail';
import { boxObstacle } from '../../game/collision';
import type { Obstacle } from '../../game/collision';
import type { Effects } from '../../game/effects';
import { BREAKING_CRUISER, DREADNOUGHT } from '../../game/stages/stage2';
import { BeamStyle } from '../beams';
import { splitGeometry } from '../builder';
import type { Graphics } from '../graphics';
import { HullMaterial } from '../materials';
import { buildWarship } from '../ships';
import type { Warship, WarshipSpec } from '../ships';
import { Skirmish } from './skirmish';
import type { Combatant } from './skirmish';
import type { Atmosphere, SceneState, StageScene } from './types';

/** ステージ 2 の空・明かり・色調。 */
export const FLEET_ATMOSPHERE: Atmosphere = {
  sky: {
    nebula: {
      space: 0x03060f,
      gas: 0x142a58,
      accent: 0x2b1a4c,
      core: 0x6f8fd8,
      density: 0.42,
      stars: 1.1,
      band: new Vector3(-0.3, 0.8, 0.5),
      seed: 8.1,
      brightness: 0.8,
    },
    sunDirection: new Vector3(0.62, 0.34, -0.5),
    sunColor: 0xfff4e6,
    sunSize: 0.42,
    planets: [
      {
        kind: 'terra',
        direction: new Vector3(-0.12, -0.86, -0.5),
        size: 0.8,
        seed: 4.4,
        colors: [0x0b2f5c, 0x3c5a34, 0x9c8258],
        atmosphere: 0x5fb0ff,
        haze: 1,
        spin: 0.0016,
        tilt: 0.4,
      },
      {
        kind: 'moon',
        direction: new Vector3(-0.52, 0.32, -0.79),
        size: 0.075,
        seed: 2.2,
        colors: [0xb9b6b0, 0x7d7a76, 0x5d5a56],
        atmosphere: 0x9fb4c8,
        haze: 0.05,
      },
    ],
  },
  lighting: {
    sun: 3.8,
    upper: 0x9ab0d8,
    lower: 0x4f86c8,
    ambient: 1.25,
    reflection: 1.3,
    fog: 0x0a1526,
    fogDensity: 0.00022,
  },
  grade: { exposure: 1.02, saturation: 1.08, contrast: 1.07, bloom: 0.9, tint: [0.98, 1, 1.04], dust: 0x9fc4ff },
};

/** 並べる艦の指定。 */
interface FleetEntry {
  /** レール上の距離。 */
  readonly distance: number;
  /** 左右の位置。 */
  readonly x: number;
  /** 上下の位置。 */
  readonly y: number;
  /** 味方か。 */
  readonly ally: boolean;
  /** 艦の大きさの倍率。 */
  readonly scale: number;
  /** 進む向きに対する左右の角度（ラジアン）。 */
  readonly yaw: number;
}

/** 噴射炎の色。 */
const ALLY_FLAME = new Color(0.4, 1, 2.2);
/** 敵の噴射炎の色。 */
const ENEMY_FLAME = new Color(2.4, 0.4, 0.3);

/** 艦隊戦の景色。 */
export class OrbitalFleetScene implements StageScene {
  /** @inheritdoc */
  readonly group = new Group();
  /** @inheritdoc */
  readonly obstacles: Obstacle[] = [];
  /** 遠くの撃ち合い。 */
  private readonly skirmish: Skirmish;
  /** 艦の噴射口（ワールド座標）。 */
  private readonly engines: { readonly at: Vector3; readonly to: Vector3; readonly radius: number; readonly ally: boolean }[] = [];
  /** 解放が必要なもの。 */
  private readonly disposables: { dispose(): void }[] = [];
  /** 折れる巡洋艦の前後。 */
  private readonly halves: Mesh[] = [];
  /** 折れる巡洋艦の当たり判定（前後）。 */
  private readonly halfBoxes: Obstacle[] = [];
  /** 巡洋艦の状態。 */
  private cruiser: 'intact' | 'burning' | 'broken' = 'intact';
  /** 巡洋艦の状態が変わってからの時間（秒）。 */
  private cruiserTime = 0;
  /** 次の小さな爆発までの時間（秒）。 */
  private blastWait = 0;
  /** 折れる巡洋艦が置かれた場所での、レールの向き。 */
  private readonly cruiserFrame = new RailFrame();
  /** ばらつきを作る乱数。 */
  private readonly random = new Random(606);
  /** 計算用の一時領域。 */
  private readonly temp = new Vector3();

  /**
   * @param gfx 描画
   * @param rail レール
   * @param effects 爆発などの演出
   */
  constructor(
    private readonly gfx: Graphics,
    private readonly rail: Rail,
    private readonly effects: () => Effects,
  ) {
    const detail = gfx.profile.density;
    const cruiserSpec = (ally: boolean, seed: number): WarshipSpec => ({
      faction: ally ? 'ally' : 'enemy',
      length: 300,
      width: 76,
      height: 54,
      seed,
      detail: Math.round(320 * detail),
    });
    const models = {
      allyA: buildWarship(cruiserSpec(true, 11)),
      allyB: buildWarship(cruiserSpec(true, 12)),
      enemyA: buildWarship(cruiserSpec(false, 21)),
      enemyB: buildWarship(cruiserSpec(false, 22)),
    };
    const allyMaterial = this.material(26, 0xcfe8ff, 0x8fc4ff);
    const enemyMaterial = this.material(26, 0xffa878, 0xff7a5c);

    const fleet: FleetEntry[] = [
      { distance: 520, x: -150, y: 34, ally: true, scale: 1, yaw: 0.08 },
      { distance: 820, x: 210, y: -46, ally: true, scale: 1.1, yaw: -0.05 },
      { distance: 1250, x: 330, y: 120, ally: false, scale: 1.2, yaw: 2.7 },
      { distance: 1500, x: -420, y: -60, ally: false, scale: 1.3, yaw: 0.5 },
      { distance: 2180, x: 92, y: 26, ally: true, scale: 0.95, yaw: 0.03 },
      { distance: 2300, x: -98, y: -22, ally: true, scale: 1, yaw: -0.03 },
      { distance: 2700, x: 360, y: -150, ally: false, scale: 1.4, yaw: 2.9 },
      { distance: 3000, x: -380, y: 150, ally: false, scale: 1.2, yaw: 0.3 },
      { distance: 4300, x: -420, y: 40, ally: true, scale: 1.5, yaw: 0.2 },
      { distance: 4900, x: 460, y: 130, ally: false, scale: 1.5, yaw: 2.6 },
      { distance: 5900, x: -300, y: -110, ally: true, scale: 1.2, yaw: 0.1 },
      { distance: 6200, x: 300, y: 90, ally: false, scale: 1.3, yaw: 2.8 },
      { distance: 6900, x: -340, y: 130, ally: false, scale: 1.4, yaw: 0.6 },
      { distance: 7200, x: 380, y: -80, ally: true, scale: 1.3, yaw: -0.2 },
    ];
    const combatants: Combatant[] = [];
    fleet.forEach((entry, i) => {
      const model = entry.ally ? (i % 2 ? models.allyA : models.allyB) : i % 2 ? models.enemyA : models.enemyB;
      const mesh = this.placeShip(model, entry.ally ? allyMaterial : enemyMaterial, entry);
      combatants.push({ position: mesh.position, size: 300 * entry.scale, ally: entry.ally });
    });
    this.skirmish = new Skirmish(gfx, combatants, 0.32);
    this.buildDreadnought(detail);
    this.buildBreakingCruiser(detail);
  }

  /**
   * 艦に使う質感を作る。
   * @param tile 模様の大きさ
   * @param windowColor 窓明かりの色
   * @param rim 縁の光の色
   * @returns 質感
   */
  private material(tile: number, windowColor: number, rim: number): HullMaterial {
    const material = new HullMaterial(this.gfx.textures, {
      tile,
      windows: 2.6,
      windowColor,
      rim,
      rimPower: 0.4,
      bump: this.gfx.profile.bump,
    });
    this.disposables.push(material);
    return material;
  }

  /**
   * 艦を 1 隻置く。
   * @param model 艦の形
   * @param material 質感
   * @param entry 置き方
   * @returns 表示物
   */
  private placeShip(model: Warship, material: HullMaterial, entry: FleetEntry): Mesh {
    const mesh = new Mesh(model.geometry, material);
    const frame = this.rail.sample(entry.distance, new RailFrame());
    this.rail.toWorld(entry.distance, entry.x, entry.y, mesh.position);
    mesh.quaternion.copy(frame.quaternion).multiply(new Quaternion().setFromEuler(new Euler(0, entry.yaw, 0)));
    mesh.scale.setScalar(entry.scale);
    mesh.receiveShadow = true;
    mesh.updateMatrixWorld();
    this.group.add(mesh);
    this.disposables.push(model.geometry);
    for (const engine of model.engines) {
      const at = new Vector3(...engine.at).applyMatrix4(mesh.matrixWorld);
      const to = new Vector3(engine.at[0], engine.at[1], engine.at[2] + engine.radius * 9).applyMatrix4(mesh.matrixWorld);
      this.engines.push({ at, to, radius: engine.radius * entry.scale, ally: entry.ally });
    }
    return mesh;
  }

  /**
   * 甲板の上を飛び抜ける敵戦艦を置く。
   * @param detail 細かい部品の量
   */
  private buildDreadnought(detail: number): void {
    const { distance, x, y, length, width, height } = DREADNOUGHT;
    const model = buildWarship({ faction: 'enemy', length, width, height, seed: 77, detail: Math.round(1500 * detail) });
    // 船首を自機の方へ向ける
    const mesh = this.placeShip(model, this.material(34, 0xffa060, 0xff7a5c), { distance, x, y, ally: false, scale: 1, yaw: Math.PI });
    mesh.castShadow = true;
    const box = (cx: number, cy: number, cz: number, hx: number, hy: number, hz: number): void => {
      const center = new Vector3(cx, cy, cz).applyMatrix4(mesh.matrixWorld);
      this.obstacles.push(boxObstacle(center, new Vector3(hx, hy, hz), mesh.quaternion, 22));
    };
    // 艦橋の土台・中段・上段
    const towerZ = 0.27 * length;
    box(0, 0.36 * height, towerZ, 0.19 * width, 0.09 * height, 0.12 * length);
    box(0, 0.48 * height, towerZ + 10, 0.13 * width, 0.08 * height, 0.08 * length);
    box(0, 0.62 * height, towerZ + 20, 0.09 * width, 0.1 * height, 0.05 * length);
    // 甲板
    box(0, 0.04 * height, 0.3 * length, 0.46 * width, 0.24 * height, 0.18 * length);
    box(0, -0.02 * height, 0, 0.36 * width, 0.2 * height, 0.14 * length);
  }

  /**
   * 目の前で折れる巡洋艦を、前後に分けて置く。
   * @param detail 細かい部品の量
   */
  private buildBreakingCruiser(detail: number): void {
    const { distance, length } = BREAKING_CRUISER;
    const model = buildWarship({ faction: 'enemy', length, width: 96, height: 70, seed: 33, detail: Math.round(520 * detail) });
    const material = this.material(26, 0xffa060, 0xff7a5c);
    const frame = this.rail.sample(distance, this.cruiserFrame);
    // 行く手をふさぐよう、横向きに置く
    const turn = frame.quaternion.clone().multiply(new Quaternion().setFromEuler(new Euler(0, Math.PI / 2, 0)));
    for (const half of splitGeometry(model.geometry, 0) as [BufferGeometry, BufferGeometry]) {
      const mesh = new Mesh(half, material);
      mesh.quaternion.copy(turn);
      mesh.position.copy(frame.position);
      mesh.castShadow = mesh.receiveShadow = true;
      this.halves.push(mesh);
      this.group.add(mesh);
      this.disposables.push(half);
      const box = boxObstacle(frame.position, new Vector3(36, 24, length * 0.23), turn, 26);
      this.halfBoxes.push(box);
      this.obstacles.push(box);
    }
    model.geometry.dispose();
    this.placeHalves(0);
  }

  /**
   * 折れた巡洋艦の前後を、離れ具合に合わせて置く。
   * @param gap 離れ具合（0〜1）
   */
  private placeHalves(gap: number): void {
    const { right, up, position, quaternion } = this.cruiserFrame;
    this.halves.forEach((mesh, i) => {
      // 前半分は左へ、後ろ半分は右へ離れながら傾いていく
      const side = i === 0 ? -1 : 1;
      mesh.position
        .copy(position)
        .addScaledVector(right, side * gap * 82)
        .addScaledVector(up, side * gap * 20);
      mesh.quaternion
        .copy(quaternion)
        .multiply(new Quaternion().setFromEuler(new Euler(side * gap * 0.16, Math.PI / 2 + gap * 0.26, side * gap * 0.3, 'YXZ')));
      const box = this.halfBoxes[i] as Obstacle;
      box.quaternion.copy(mesh.quaternion);
      box.center.set(0, 0, side * BREAKING_CRUISER.length * 0.255).applyQuaternion(mesh.quaternion).add(mesh.position);
    });
  }

  /** @inheritdoc */
  update(state: SceneState): void {
    const { dt, player, distance } = state;
    this.skirmish.update(dt, player);
    const { beams } = this.gfx;
    for (const engine of this.engines) {
      if (engine.at.distanceToSquared(player) > 1500 ** 2) continue;
      beams.add(engine.at, engine.to, engine.radius * 1.35, engine.ally ? ALLY_FLAME : ENEMY_FLAME, 1, BeamStyle.flame);
    }
    if (this.cruiser === 'intact' || distance > BREAKING_CRUISER.distance + 400) return;
    this.cruiserTime += dt;
    this.blastWait -= dt;
    if (this.blastWait <= 0) {
      this.blastWait = this.cruiser === 'burning' ? 0.16 : 0.3;
      const half = this.halves[this.random.int(0, 1)] as Mesh;
      const reach = this.cruiser === 'burning' ? 90 : 200;
      this.temp.set(this.random.range(-34, 34), this.random.range(-22, 22), this.random.range(-reach, reach) * 0.9);
      if ((half === this.halves[0]) === this.temp.z > 0) this.temp.z *= -1;
      this.effects().explosion(this.temp.applyQuaternion(half.quaternion).add(half.position), this.random.range(9, 20));
    }
    if (this.cruiser === 'broken') this.placeHalves(easeOutCubic(clamp(this.cruiserTime / 5.5, 0, 1)));
  }

  /** @inheritdoc */
  cue(name: string): void {
    if (name === 'ignite') {
      this.cruiser = 'burning';
      this.cruiserTime = 0;
    } else if (name === 'break') {
      this.cruiser = 'broken';
      this.cruiserTime = 0;
      this.effects().explosion(this.cruiserFrame.position, 62);
      this.effects().shake(0.7, this.cruiserFrame.position);
    }
  }

  /** @inheritdoc */
  reset(distance: number): void {
    // 折れた後の地点からやり直すときは、離れた状態にしておく
    const passed = distance > BREAKING_CRUISER.breakAt;
    this.cruiser = passed ? 'broken' : 'intact';
    this.cruiserTime = passed ? 99 : 0;
    this.placeHalves(passed ? 1 : 0);
  }

  /** @inheritdoc */
  dispose(): void {
    for (const item of this.disposables) item.dispose();
  }
}
