/** 通路をふさぐ仕掛け。見た目と当たり判定を、同じ動きで更新する。 */
import { Color, Group, Mesh, Quaternion, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { clamp, easeOutCubic } from '../core/math';
import { RailFrame } from '../core/rail';
import type { Rail } from '../core/rail';
import { boxObstacle } from '../game/collision';
import type { Obstacle } from '../game/collision';
import type { BeamOutput } from '../game/bosses/laser';
import type { HazardKind, HazardSpec } from '../game/stages/stage3';
import { BeamStyle } from './beams';
import { MeshBuilder } from './builder';
import { HullMaterial } from './materials';
import type { SharedTextures } from './textures';

/** 警告の縞の色。 */
const STRIPE = { yellow: 0xe0a326, black: 0x1a1c21, steel: 0x7d8594, dark: 0x343a45, lamp: 0xff5a30 } as const;
/** レーザーの色。 */
const LASER = new Color(3, 0.4, 0.35);

/** 仕掛けの動く部分。 */
interface MovingPart {
  /** 表示物。レーザーのように光だけのものは null。 */
  readonly mesh: Mesh | null;
  /** 当たり判定。 */
  readonly obstacle: Obstacle;
  /** 仕掛けの中心を基準にした位置。 */
  readonly local: Vector3;
  /** 仕掛けの中心を基準にした回転。 */
  readonly turn: Quaternion;
}

/** 部品ごとの半分の大きさ。 */
const HALF: Readonly<Record<HazardKind, Vector3>> = {
  beam: new Vector3(34, 3.4, 3),
  gate: new Vector3(22, 26, 2.4),
  rotor: new Vector3(32, 2.6, 2.6),
  laser: new Vector3(32, 0.7, 0.7),
  piston: new Vector3(6.5, 15, 5),
};

/**
 * 仕掛けの部品の形を作る。縞模様で危険だと分かるようにする。
 * @param kind 種類
 * @returns 形状
 */
export function buildHazardPart(kind: Exclude<HazardKind, 'laser'>): BufferGeometry {
  const { x, y, z } = HALF[kind];
  const b = new MeshBuilder();
  if (kind === 'gate') {
    b.hull([{ z: -z, w: x * 2, h: y * 2 }, { z, w: x * 2, h: y * 2 }], 0.03, { color: STRIPE.steel });
    // 合わせ目の側（-X）に縞と明かりを付ける
    for (let i = -5; i <= 5; i++) {
      b.box(3.4, 2.6, z * 2.2, { at: [-x + 2.2, i * 4.7, 0], rotate: [0, 0, 0.6], color: i % 2 ? STRIPE.yellow : STRIPE.black });
    }
    b.box(0.5, y * 1.9, z * 2.4, { at: [-x, 0, 0], color: STRIPE.lamp, glow: 5 });
    for (const side of [-1, 1]) {
      b.box(x * 1.1, 1.6, z * 2.8, { at: [x * 0.3, side * y * 0.45, 0], color: STRIPE.dark });
      b.box(x * 0.6, y * 0.5, z * 2.6, { at: [x * 0.2, side * y * 0.12, 0], color: STRIPE.dark });
    }
    return b.build();
  }
  const long = kind === 'piston' ? 'y' : 'x';
  b.box(x * 2, y * 2, z * 2, { color: STRIPE.steel });
  const length = long === 'x' ? x : y;
  const pieces = Math.round(length / 3.2);
  for (let i = -pieces + 1; i < pieces; i++) {
    const at = (i / pieces) * length;
    const color = i % 2 ? STRIPE.yellow : STRIPE.black;
    if (long === 'x') b.box(length / pieces, y * 2.12, z * 2.12, { at: [at, 0, 0], color });
    else b.box(x * 2.06, length / pieces, z * 2.06, { at: [0, at, 0], color });
  }
  if (long === 'x') {
    b.box(x * 2, 0.4, 0.6, { at: [0, 0, z * 1.1], color: STRIPE.lamp, glow: 4 });
  } else {
    // 先端の押しつぶす部分
    b.box(x * 2.3, 3, z * 2.3, { at: [0, -y + 1.4, 0], color: STRIPE.dark });
    b.box(x * 2.36, 0.5, z * 2.36, { at: [0, -y + 3.2, 0], color: STRIPE.lamp, glow: 5 });
  }
  if (kind === 'rotor') {
    b.tube(5.4, 5.4, 8, 16, { color: STRIPE.dark });
    b.ring(5.6, 0.5, 24, { at: [0, 0, 4], color: STRIPE.lamp, glow: 4 });
  }
  return b.build();
}

/** 通路をふさぐ仕掛け 1 つ。 */
export class Hazard {
  /** 場面に置く表示物。 */
  readonly group = new Group();
  /** 動く部分。 */
  readonly parts: MovingPart[] = [];
  /** 置かれた場所のレールの枠。 */
  private readonly frame = new RailFrame();
  /** 計算用の一時領域。 */
  private readonly a = new Vector3();
  /** 計算用の一時領域。 */
  private readonly b = new Vector3();

  /**
   * @param spec 仕掛けの指定
   * @param rail レール
   * @param geometry 部品の形状。レーザーでは null
   * @param material 質感
   */
  constructor(
    readonly spec: HazardSpec,
    rail: Rail,
    geometry: BufferGeometry | null,
    material: HullMaterial,
  ) {
    rail.sample(spec.distance, this.frame);
    const count = spec.kind === 'gate' || spec.kind === 'piston' || spec.kind === 'laser' ? 2 : 1;
    for (let i = 0; i < count; i++) {
      const mesh = geometry ? new Mesh(geometry, material) : null;
      if (mesh) {
        mesh.castShadow = mesh.receiveShadow = true;
        this.group.add(mesh);
      }
      this.parts.push({
        mesh,
        obstacle: boxObstacle(this.frame.position, HALF[spec.kind], new Quaternion(), 20),
        local: new Vector3(),
        turn: new Quaternion(),
      });
    }
    this.update(0, Number.NEGATIVE_INFINITY, null);
  }

  /**
   * 1 フレーム分動かす。
   * @param time 経過時間（秒）
   * @param distance 自機のレール上の距離
   * @param beams 光の帯を足す先。描かないときは null
   */
  update(time: number, distance: number, beams: BeamOutput | null): void {
    const { spec, frame } = this;
    const ahead = spec.distance - distance;
    const spin = AXIS.set(0, 0, 1);
    this.parts.forEach((part, i) => {
      const side = i === 0 ? 1 : -1;
      const { local, turn } = part;
      switch (spec.kind) {
        case 'beam':
          turn.setFromAxisAngle(spin, spec.angle);
          local.set(0, spec.offset, 0).applyQuaternion(turn);
          break;
        case 'rotor':
          turn.setFromAxisAngle(spin, spec.angle + time * 1.05);
          local.set(0, 0, 0);
          break;
        case 'gate': {
          // 近づくにつれて閉まり、通れるすき間だけを残して止まる
          const closing = easeOutCubic(clamp(1 - (ahead - 110) / 330, 0, 1));
          const gap = 21 - closing * 9.5;
          turn.setFromAxisAngle(spin, spec.angle + (side < 0 ? Math.PI : 0));
          local.set(spec.offset + side * (gap + HALF.gate.x), 0, 0).applyAxisAngle(spin, spec.angle);
          break;
        }
        case 'laser':
          // 3 段のうち、offset の段だけが空いている
          turn.setFromAxisAngle(spin, spec.angle);
          local.set(0, ([-1, 0, 1].filter((row) => row !== spec.offset)[i] as number) * 8.5, 0).applyQuaternion(turn);
          break;
        case 'piston': {
          const reach = 0.5 + 0.5 * Math.sin(time * 1.7 + (side > 0 ? 0 : Math.PI));
          turn.setFromAxisAngle(spin, spec.angle + (side < 0 ? Math.PI : 0));
          local.set(side * 10, 30 - reach * 15, 0).applyQuaternion(turn);
          break;
        }
      }
      const { obstacle, mesh } = part;
      obstacle.center.copy(local).applyQuaternion(frame.quaternion).add(frame.position);
      obstacle.quaternion.copy(frame.quaternion).multiply(turn);
      if (mesh) {
        mesh.position.copy(obstacle.center);
        mesh.quaternion.copy(obstacle.quaternion);
      } else if (beams && ahead > -20 && ahead < 700) {
        this.a.set(-HALF.laser.x, 0, 0).applyQuaternion(obstacle.quaternion).add(obstacle.center);
        this.b.set(HALF.laser.x, 0, 0).applyQuaternion(obstacle.quaternion).add(obstacle.center);
        beams.add(this.a, this.b, 1.7, LASER, 1.1, BeamStyle.laser);
      }
    });
    this.group.visible = ahead > -60 && ahead < 900;
  }
}

/** 前後の軸。 */
const AXIS = new Vector3(0, 0, 1);

/** 仕掛けの一式。 */
export class HazardCourse {
  /** 場面に置く表示物。 */
  readonly group = new Group();
  /** すべての仕掛け。 */
  readonly hazards: Hazard[];
  /** すべての当たり判定。 */
  readonly obstacles: Obstacle[];
  /** 質感。 */
  private readonly material: HullMaterial;
  /** 種類ごとの形状。 */
  private readonly geometries = new Map<HazardKind, BufferGeometry>();

  /**
   * @param textures 使い回す模様
   * @param rail レール
   * @param specs 仕掛けの一覧
   */
  constructor(textures: SharedTextures, rail: Rail, specs: readonly HazardSpec[]) {
    this.material = new HullMaterial(textures, { tile: 14, panel: 0.45, bump: false, rim: 0xffb070, rimPower: 0.5 });
    this.hazards = specs.map((spec) => {
      const { kind } = spec;
      let geometry = this.geometries.get(kind) ?? null;
      if (!geometry && kind !== 'laser') {
        geometry = buildHazardPart(kind);
        this.geometries.set(kind, geometry);
      }
      return new Hazard(spec, rail, geometry, this.material);
    });
    this.group.add(...this.hazards.map((hazard) => hazard.group));
    this.obstacles = this.hazards.flatMap((hazard) => hazard.parts.map((part) => part.obstacle));
  }

  /** 仕掛けを働かせるか。止めている間は、見えず、当たりもしない。 */
  set enabled(value: boolean) {
    this.group.visible = value;
    for (const obstacle of this.obstacles) obstacle.enabled = value;
  }

  /**
   * 1 フレーム分動かす。
   * @param time 経過時間（秒）
   * @param distance 自機のレール上の距離
   * @param beams 光の帯を足す先
   */
  update(time: number, distance: number, beams: BeamOutput): void {
    if (!this.group.visible) return;
    for (const hazard of this.hazards) hazard.update(time, distance, beams);
  }

  /** 使い終わった資源を解放する。 */
  dispose(): void {
    for (const geometry of this.geometries.values()) geometry.dispose();
    this.material.dispose();
  }
}
