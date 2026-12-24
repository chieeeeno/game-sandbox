/** ステージ 1 の景色。輪を持つ巨大なガス惑星と、その周りの小惑星帯。 */
import { Color, Group, InstancedMesh, Matrix4, Mesh, Quaternion, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { Random } from '../../core/math';
import { Rail, RailFrame } from '../../core/rail';
import { sphereObstacle } from '../../game/collision';
import type { Obstacle } from '../../game/collision';
import { CAVE_FROM, CAVE_TO, TURRET_ROCKS } from '../../game/stages/stage1';
import { MeshBuilder } from '../builder';
import type { Graphics } from '../graphics';
import { HullMaterial, RockMaterial } from '../materials';
import { createCaveGeometry, RockField, scatterRocks } from '../rocks';
import type { RockPlacement } from '../rocks';
import type { Atmosphere, SceneState, StageScene } from './types';

/** ステージ 1 の空・明かり・色調。 */
export const ASTEROID_ATMOSPHERE: Atmosphere = {
  sky: {
    nebula: {
      space: 0x04060d,
      gas: 0x0a2f3d,
      accent: 0x3d1d12,
      core: 0xc98a52,
      density: 0.5,
      stars: 1,
      band: new Vector3(0.35, 1, 0.25),
      seed: 3.4,
      brightness: 0.85,
    },
    sunDirection: new Vector3(-0.72, 0.4, -0.42),
    sunColor: 0xffe9c8,
    sunSize: 0.5,
    planets: [
      {
        kind: 'gas',
        direction: new Vector3(0.52, 0.06, -0.85),
        size: 0.4,
        seed: 2.3,
        colors: [0xc98d55, 0xecd2a4, 0x8a4a2c],
        atmosphere: 0xffc98a,
        haze: 0.75,
        spin: 0.0035,
        tilt: 0.38,
        ring: { inner: 1.35, outer: 2.6, color: 0xdcc29a },
      },
      {
        kind: 'moon',
        direction: new Vector3(-0.42, 0.24, -0.87),
        size: 0.035,
        seed: 6.1,
        colors: [0xa9a096, 0x6f675f, 0x5d564f],
        atmosphere: 0x9fb4c8,
        haze: 0.12,
      },
    ],
  },
  lighting: {
    sun: 3.6,
    upper: 0x9ab7cc,
    lower: 0xb07b4c,
    ambient: 1.5,
    reflection: 1.3,
    fog: 0x1c1a1c,
    fogDensity: 0.00036,
  },
  grade: { exposure: 1.05, saturation: 1.1, contrast: 1.06, bloom: 0.9, tint: [1.02, 1, 0.97], dust: 0xc7b79c },
};

/**
 * 通り道に浮かぶ岩を、間を空けて置く。
 * @param rail レール
 * @returns 岩の一覧
 */
export function placeCorridorRocks(rail: Rail): RockPlacement[] {
  const random = new Random(404);
  const rocks: RockPlacement[] = [];
  const add = (from: number, to: number, gap: number): void => {
    for (let distance = from; distance < to; distance += gap * random.range(0.8, 1.3)) {
      const radius = random.range(4.5, 8.5);
      const position = rail.toWorld(distance, random.range(-18, 18), random.range(-10, 10), new Vector3());
      rocks.push({ position, radius, distance, spin: random.range(0.15, 0.6) * random.sign() });
    }
  };
  add(900, 2000, 118);
  add(2350, 3560, 92);
  add(4800, 6900, 98);
  return rocks;
}

/**
 * 洞窟の壁に生える光る結晶の形を作る。
 * @returns 形状
 */
function buildCrystal(): BufferGeometry {
  const b = new MeshBuilder();
  const random = new Random(12);
  for (let i = 0; i < 6; i++) {
    const length = random.range(1.4, 4.2);
    const width = length * random.range(0.13, 0.2);
    b.group([random.range(-0.7, 0.7), 0, random.range(-0.7, 0.7)], [random.range(-0.55, 0.55), random.range(0, 6), random.range(-0.55, 0.55)], 1, () => {
      b.group([0, 0, 0], [Math.PI / 2, 0, 0], 1, () => {
        b.tube(0.02, width, length * 0.35, 6, { at: [0, 0, -length * 0.825], color: 0x4fd2ff, glow: 0.9 });
        b.tube(width, width * 0.8, length * 0.65, 6, { at: [0, 0, -length * 0.325], color: 0x1f86c9, glow: 0.45 });
      });
    });
  }
  return b.build();
}

/** 小惑星帯の景色。 */
export class AsteroidBeltScene implements StageScene {
  /** @inheritdoc */
  readonly group = new Group();
  /** @inheritdoc */
  readonly obstacles: Obstacle[] = [];
  /** 岩。 */
  private readonly rocks: RockField;
  /** 解放が必要なもの。 */
  private readonly disposables: { dispose(): void }[] = [];

  /**
   * @param gfx 描画
   * @param rail レール
   * @param arenaRadius ボス戦の戦域の半径
   */
  constructor(gfx: Graphics, rail: Rail, arenaRadius: number) {
    const { density, bump } = gfx.profile;
    const corridor = placeCorridorRocks(rail);
    const turretRocks = TURRET_ROCKS.map(
      (rock): RockPlacement => ({
        position: rail.toWorld(rock.distance, rock.x, rock.y, new Vector3()),
        radius: rock.radius,
        distance: rock.distance,
        spin: 0,
      }),
    );
    const near = scatterRocks(rail, {
      seed: 10,
      from: 300,
      to: 3500,
      count: Math.round(330 * density),
      clearance: 28,
      spread: 420,
      minRadius: 2,
      maxRadius: 27,
    });
    const later = scatterRocks(rail, {
      seed: 11,
      from: 4700,
      to: 7300,
      count: Math.round(330 * density),
      clearance: 28,
      spread: 440,
      minRadius: 2,
      maxRadius: 32,
    });
    const giants = scatterRocks(rail, {
      seed: 12,
      from: 500,
      to: 7600,
      count: Math.round(26 * density),
      clearance: 230,
      spread: 1300,
      minRadius: 45,
      maxRadius: 150,
    });
    this.rocks = new RockField(
      gfx.textures,
      [...corridor, ...turretRocks, ...near, ...later, ...giants, ...this.surroundCave(rail), ...this.arenaRocks(rail, arenaRadius)],
      0xa39483,
      bump,
      density,
    );
    this.group.add(this.rocks.group);
    for (const rock of [...corridor, ...turretRocks]) this.obstacles.push(sphereObstacle(rock.position, rock.radius * 0.9));

    const cave = createCaveGeometry(rail, CAVE_FROM, CAVE_TO, 34);
    const caveMaterial = new RockMaterial(gfx.textures, {
      color: 0x8c7f76,
      tile: 34,
      bump,
      vein: 0x2fc4ff,
      veinGlow: 1.6,
    });
    const caveMesh = new Mesh(cave, caveMaterial);
    caveMesh.receiveShadow = true;
    this.group.add(caveMesh);
    this.disposables.push(cave, caveMaterial);
    this.addCrystals(gfx, rail);
  }

  /**
   * 洞窟の外側を大きな岩で包み、1 つの巨大な小惑星に見せる。
   * @param rail レール
   * @returns 岩の一覧
   */
  private surroundCave(rail: Rail): RockPlacement[] {
    const random = new Random(77);
    const rocks: RockPlacement[] = [];
    for (let distance = CAVE_FROM + 70; distance < CAVE_TO - 40; distance += 95) {
      for (let i = 0; i < 6; i++) {
        const radius = random.range(78, 112);
        const angle = (i / 6) * Math.PI * 2 + random.range(-0.2, 0.2) + distance;
        const away = 44 + radius * 1.22;
        rocks.push({
          position: rail.toWorld(distance, Math.cos(angle) * away, Math.sin(angle) * away * 0.95, new Vector3()),
          radius,
          distance,
          spin: 0,
        });
      }
    }
    // 入口と出口の縁を岩で隠す
    for (const distance of [CAVE_FROM + 6, CAVE_TO - 6]) {
      for (let i = 0; i < 13; i++) {
        const radius = random.range(17, 28);
        const angle = (i / 13) * Math.PI * 2;
        const away = 60 + radius;
        rocks.push({
          position: rail.toWorld(distance, Math.cos(angle) * away * 1.08, Math.sin(angle) * away * 0.92, new Vector3()),
          radius,
          distance,
          spin: 0,
        });
      }
    }
    return rocks;
  }

  /**
   * ボス戦の戦域に岩を浮かべる。
   * @param rail レール
   * @param radius 戦域の半径
   * @returns 岩の一覧
   */
  private arenaRocks(rail: Rail, radius: number): RockPlacement[] {
    const random = new Random(909);
    const center = rail.toWorld(rail.length, 0, 0, new Vector3());
    const rocks: RockPlacement[] = [];
    for (let i = 0; i < 46; i++) {
      const direction = new Vector3(random.range(-1, 1), random.range(-0.55, 0.55), random.range(-1, 1)).normalize();
      const away = random.range(0.42, 1.7) * radius;
      const size = away > radius ? random.range(24, 80) : random.range(9, 26);
      const position = direction.multiplyScalar(away).add(center);
      rocks.push({ position, radius: size, distance: rail.length, spin: 0 });
      this.obstacles.push(sphereObstacle(position, size * 0.9));
    }
    return rocks;
  }

  /**
   * 洞窟の壁に、光る結晶を散らす。
   * @param gfx 描画
   * @param rail レール
   */
  private addCrystals(gfx: Graphics, rail: Rail): void {
    const count = Math.round(110 * gfx.profile.density);
    const random = new Random(5150);
    const geometry = buildCrystal();
    const material = new HullMaterial(gfx.textures, { panel: 0, bump: false, roughness: 0.18, glow: 1, rim: 0x6fe4ff, rimPower: 0.9 });
    const mesh = new InstancedMesh(geometry, material, count);
    const frame = new RailFrame();
    const matrix = new Matrix4();
    const up = new Vector3(0, 1, 0);
    const inward = new Vector3();
    const rotation = new Quaternion();
    const scale = new Vector3();
    const position = new Vector3();
    const tint = new Color();
    for (let i = 0; i < count; i++) {
      const distance = random.range(CAVE_FROM + 40, CAVE_TO - 30);
      const angle = random.range(0, Math.PI * 2);
      rail.sample(distance, frame);
      const x = Math.cos(angle) * 37;
      const y = Math.sin(angle) * 29;
      rail.toWorld(distance, x, y, position);
      inward.copy(frame.position).sub(position).normalize();
      rotation.setFromUnitVectors(up, inward);
      matrix.compose(position, rotation, scale.setScalar(random.range(1.2, 3.4)));
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, tint.setHSL(random.range(0.48, 0.6), 0.8, 0.7));
    }
    mesh.frustumCulled = false;
    this.group.add(mesh);
    this.disposables.push(geometry, material, mesh);
  }

  /** @inheritdoc */
  update(state: SceneState): void {
    this.rocks.update(state.time, state.distance);
  }

  /** @inheritdoc */
  cue(): void {
    // このステージには、進行に合わせて動く景色がない
  }

  /** @inheritdoc */
  reset(): void {
    // 動く景色がないので、戻すものもない
  }

  /** @inheritdoc */
  dispose(): void {
    this.rocks.dispose();
    for (const item of this.disposables) item.dispose();
  }
}
