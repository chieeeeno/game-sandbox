/** ステージ 3 の景色。黒い星の縁に浮かぶ要塞の、外側と内部と崩壊。 */
import { Color, Group, InstancedMesh, Matrix4, Mesh, PointLight, Quaternion, Vector3 } from 'three';
import type { BufferGeometry, PerspectiveCamera } from 'three';
import type { CameraShot } from '../../app/cameraShots';
import { clamp, fbm3, lerp, Random } from '../../core/math';
import { RailFrame } from '../../core/rail';
import type { Rail } from '../../core/rail';
import { verticalFov } from '../../game/camera';
import type { Obstacle } from '../../game/collision';
import type { Effects } from '../../game/effects';
import type { Player } from '../../game/player';
import {
  ASSAULT_HAZARDS,
  CANYON_FROM,
  ESCAPE_HAZARDS,
  ESCAPE_PORT_DISTANCE,
  PORT_DISTANCE,
  TUNNEL_TO,
} from '../../game/stages/stage3';
import { MeshBuilder } from '../builder';
import type { Graphics, LightingTheme } from '../graphics';
import { HazardCourse } from '../hazards';
import { HullMaterial } from '../materials';
import { ParticleKind } from '../particles';
import { BlackHole } from '../sky/objects';
import { Tunnel } from '../tunnel';
import type { Atmosphere, SceneState, StageScene } from './types';

/** 要塞の外側の明かり。 */
const EXTERIOR: LightingTheme = {
  sun: 2.6,
  upper: 0xd8997a,
  lower: 0x6a3f58,
  ambient: 1.25,
  reflection: 1.4,
  fog: 0x1c0b0a,
  fogDensity: 0.00016,
};

/** 内部の明かり。 */
const INTERIOR: LightingTheme = {
  sun: 0.7,
  upper: 0xa8bcd8,
  lower: 0x8a7468,
  ambient: 1.5,
  reflection: 0.9,
  fog: 0x0b1018,
  fogDensity: 0.0036,
};

/** 中枢の部屋の明かり。 */
const CORE: LightingTheme = {
  sun: 1.7,
  upper: 0xc9b4ff,
  lower: 0x7f6cb4,
  ambient: 2.7,
  reflection: 1,
  fog: 0x120a22,
  fogDensity: 0.0011,
};

/** 崩壊していく通路の明かり。 */
const COLLAPSING: LightingTheme = {
  sun: 0.7,
  upper: 0xff9a78,
  lower: 0xa03c28,
  ambient: 1.6,
  reflection: 0.8,
  fog: 0x260a05,
  fogDensity: 0.0032,
};

/** ステージ 3 の空・明かり・色調。 */
export const FORTRESS_ATMOSPHERE: Atmosphere = {
  sky: {
    nebula: {
      space: 0x070305,
      gas: 0x3a0f10,
      accent: 0x4a1c0c,
      core: 0xd86a34,
      density: 0.62,
      stars: 0.9,
      band: new Vector3(0.5, 0.8, 0.1),
      seed: 14.7,
      brightness: 0.75,
    },
    sunDirection: new Vector3(0.62, 0.42, 0.5),
    sunColor: 0xffe2cc,
    sunSize: 0,
    planets: [],
  },
  lighting: EXTERIOR,
  grade: { exposure: 1.05, saturation: 1.06, contrast: 1.08, bloom: 0.95, tint: [1.03, 0.99, 0.98], dust: 0xffb48c },
};

/** 通路の奥へ進むにつれて変わる明かりの色。 */
const ZONES = [new Color(0.62, 0.86, 1), new Color(1, 0.72, 0.42), new Color(0.82, 0.6, 1)] as const;
/** 脱出するときの、警報の色。 */
const ALARM = new Color(1, 0.42, 0.28);
/** 炎の色。 */
const FLAME = new Color(3.4, 1.15, 0.24);
/** 消えていく炎の色。 */
const EMBER = new Color(0.42, 0.06, 0.015);
/** 大爆発の色。 */
const NOVA = new Color(9, 7, 5);
/** 大爆発が消えていく色。 */
const NOVA_END = new Color(1.6, 0.5, 0.2);

/** 現在の場所。 */
type Place = 'approach' | 'inside' | 'core' | 'escape' | 'outside' | 'finale';

/** 要塞の景色。 */
export class FortressScene implements StageScene {
  /** @inheritdoc */
  readonly group = new Group();
  /** @inheritdoc */
  readonly obstacles: Obstacle[];
  /** 要塞の外側。 */
  private readonly exterior = new Group();
  /** 外側でゆっくり回る輪。 */
  private readonly halo: Mesh;
  /** 突入する通路。 */
  private readonly assault: Tunnel;
  /** 脱出する通路。 */
  private readonly exit: Tunnel;
  /** 突入するときの仕掛け。 */
  private readonly assaultCourse: HazardCourse;
  /** 脱出するときの仕掛け。 */
  private readonly exitCourse: HazardCourse;
  /** 中枢の部屋。 */
  private readonly chamber = new Group();
  /** 自機と一緒に進む明かり。 */
  private readonly lamps: PointLight[] = [];
  /** 現在の場所。 */
  private place: Place = 'approach';
  /** 現在の場所に来てからの時間（秒）。 */
  private placeTime = 0;
  /** 次の爆発までの時間（秒）。 */
  private blastWait = 0;
  /** 要塞が吹き飛んだか。 */
  private shattered = false;
  /** 外壁の塊の位置。崩壊の爆発を起こす場所に使う。 */
  private readonly blocks: Vector3[] = [];
  /** 解放が必要なもの。 */
  private readonly disposables: { dispose(): void }[] = [];
  /** ばらつきを作る乱数。 */
  private readonly random = new Random(777);
  /** 計算用の一時領域。 */
  private readonly temp = new Vector3();
  /** 計算用の一時領域。 */
  private readonly drift = new Vector3();
  /** 計算用の一時領域。 */
  private readonly frame = new RailFrame();
  /** 計算用の一時領域。 */
  private readonly color = new Color();

  /**
   * @param gfx 描画
   * @param rail 突入するときのレール
   * @param escapeRail 脱出するときのレール
   * @param center 中枢の部屋の中心
   * @param effects 爆発などの演出
   */
  constructor(
    private readonly gfx: Graphics,
    private readonly rail: Rail,
    private readonly escapeRail: Rail,
    center: Vector3,
    private readonly effects: () => Effects,
  ) {
    const { textures, profile } = gfx;
    gfx.sky.add(new BlackHole(gfx.renderer, textures.noise, new Vector3(-0.3, 0.4, -0.86), 0.62, profile.cubeSize));

    const zone = (t: number, out: Color): Color => {
      const f = clamp(t, 0, 0.999) * 2;
      const index = Math.floor(f);
      return out.lerpColors(ZONES[index] as Color, ZONES[index + 1] as Color, f - index);
    };
    this.assault = new Tunnel(textures, rail, PORT_DISTANCE, TUNNEL_TO, zone, profile.bump);
    this.exit = new Tunnel(textures, escapeRail, 260, ESCAPE_PORT_DISTANCE, (_t, out) => out.copy(ALARM), profile.bump);
    this.assaultCourse = new HazardCourse(textures, rail, ASSAULT_HAZARDS);
    this.exitCourse = new HazardCourse(textures, escapeRail, ESCAPE_HAZARDS);
    this.obstacles = [...this.assaultCourse.obstacles, ...this.exitCourse.obstacles];

    const wall = new HullMaterial(textures, {
      tile: 46,
      windows: 3.4,
      windowColor: 0xffa35c,
      color: 0x9a8f92,
      bump: profile.bump,
      rim: 0xff9560,
      rimPower: 0.16,
    });
    this.halo = this.buildExterior(wall);
    this.buildChamber(center);
    for (let i = 0; i < 2; i++) {
      const lamp = new PointLight(0xffffff, 0, 170, 1.7);
      this.lamps.push(lamp);
      this.group.add(lamp);
    }
    this.group.add(this.exterior, this.assault.group, this.exit.group, this.assaultCourse.group, this.exitCourse.group, this.chamber);
    this.disposables.push(wall, this.assault, this.exit, this.assaultCourse, this.exitCourse);
    this.move('approach');
  }

  /**
   * 要塞の外側を作る。入口を中心に、大小の塊を同心円状に積み上げる。
   * @param wall 外壁の質感
   * @returns ゆっくり回る輪
   */
  private buildExterior(wall: HullMaterial): Mesh {
    const random = new Random(4096);
    const front = this.rail.sample(PORT_DISTANCE, new RailFrame());
    const place = (x: number, y: number, depth: number): Vector3 =>
      new Vector3().copy(front.position).addScaledVector(front.right, x).addScaledVector(front.up, y).addScaledVector(front.forward, depth);
    const blocks: { position: Vector3; size: Vector3 }[] = [];
    const spacing = 46 / Math.sqrt(clamp(this.gfx.profile.density, 0.5, 1.2));
    for (let r = 92; r < 960; r += spacing) {
      const count = Math.round((Math.PI * 2 * r) / (spacing * 1.08));
      for (let i = 0; i < count; i++) {
        const angle = ((i + random.next() * 0.3) / count) * Math.PI * 2;
        // 中央が手前へふくらんだ、盾のような形にする
        const depth = shieldDepth(r);
        // 大きな区画ごとに高さをそろえ、ところどころに塔や溝を作る
        const district = fbm3(Math.cos(angle) * r * 0.006 + 9, Math.sin(angle) * r * 0.006 + 9, 3, 3);
        const trench = Math.abs(r - 430) < 20 || Math.abs(r - 760) < 20 || Math.abs(Math.sin(angle * 5)) < 9 / r;
        const tall = trench ? 6 : random.chance(0.035) ? random.range(150, 260) : Math.floor(district * 5) * 26 + random.range(0, 12);
        const size = new Vector3(spacing * random.range(0.97, 1.05), spacing * random.range(0.97, 1.05), tall + 120);
        blocks.push({ position: place(Math.cos(angle) * r, Math.sin(angle) * r, depth + 60 - tall / 2), size });
      }
    }
    // 入口の手前に続く谷
    for (let z = CANYON_FROM - PORT_DISTANCE; z < 40; z += 44) {
      for (const side of [-1, 1]) {
        for (let y = -130; y <= 130; y += 37) {
          const thick = random.range(44, 84);
          blocks.push({
            position: place(side * (50 + thick / 2 + random.range(0, 7)), y + random.range(-5, 5), z + random.range(-4, 4)),
            size: new Vector3(thick, 35, 42),
          });
        }
      }
    }
    const box = new MeshBuilder().hull([{ z: -0.5, w: 0.9, h: 0.9 }, { z: -0.42, w: 1, h: 1 }, { z: 0.5, w: 1, h: 1 }], 0.06).build();
    const mesh = new InstancedMesh(box, wall, blocks.length);
    const matrix = new Matrix4();
    const tint = new Color();
    blocks.forEach(({ position, size }, i) => {
      // 形の手前側（-Z）が、近づいてくる自機の方を向くようにする
      mesh.setMatrixAt(i, matrix.compose(position, FACING, size));
      mesh.setColorAt(i, tint.setScalar(random.range(0.62, 1.05)));
      this.blocks.push(position);
    });
    mesh.computeBoundingSphere();
    this.exterior.add(mesh);
    this.disposables.push(box, mesh);

    // 自機の方へ突き出す尖塔
    const spire = buildSpire();
    const spires = new InstancedMesh(spire, wall, 14);
    for (let i = 0; i < 14; i++) {
      const angle = (i / 14) * Math.PI * 2 + 0.2;
      const r = i % 2 ? 330 : 700;
      const scale = i % 2 ? 1 : 1.7;
      spires.setMatrixAt(i, matrix.compose(place(Math.cos(angle) * r, Math.sin(angle) * r, 40), FACING, this.temp.setScalar(scale)));
    }
    spires.computeBoundingSphere();
    this.exterior.add(spires);
    this.disposables.push(spire, spires);

    // 塊だけでは散らかって見えるので、同心円の城壁と放射状の梁で骨組みを見せる
    const frameGeometry = buildFramework();
    const framework = new Mesh(frameGeometry, wall);
    framework.position.copy(front.position);
    framework.quaternion.copy(front.quaternion);
    this.exterior.add(framework);
    this.disposables.push(frameGeometry);

    const portGeometry = buildPort();
    const port = new Mesh(portGeometry, wall);
    port.position.copy(front.position);
    port.quaternion.copy(front.quaternion);
    this.exterior.add(port);

    const haloGeometry = buildHalo();
    const halo = new Mesh(haloGeometry, wall);
    halo.position.copy(place(0, 0, -210));
    halo.quaternion.copy(front.quaternion);
    this.exterior.add(halo);
    this.disposables.push(portGeometry, haloGeometry);
    return halo;
  }

  /**
   * 中枢の部屋を作る。内側を向いた塊を球状に敷き詰める。
   * @param center 中心
   */
  private buildChamber(center: Vector3): void {
    const { textures, profile } = this.gfx;
    const material = new HullMaterial(textures, {
      tile: 34,
      windows: 1.8,
      windowColor: 0xb98cff,
      color: 0x8c8aa2,
      bump: profile.bump,
      rim: 0xa070ff,
      rimPower: 0.25,
    });
    const box = new MeshBuilder().hull([{ z: -0.5, w: 0.86, h: 0.86 }, { z: -0.4, w: 1, h: 1 }, { z: 0.5, w: 1, h: 1 }], 0.07).build();
    const count = Math.round(860 * clamp(profile.density, 0.6, 1));
    const mesh = new InstancedMesh(box, material, count);
    const random = new Random(31337);
    const matrix = new Matrix4();
    const turn = new Matrix4();
    const rotation = new Quaternion();
    const direction = new Vector3();
    const golden = Math.PI * (3 - Math.sqrt(5));
    const width = (Math.sqrt((4 * Math.PI) / count) * 316 + 4) * 1.06;
    for (let i = 0; i < count; i++) {
      const y = 1 - (2 * (i + 0.5)) / count;
      const r = Math.sqrt(1 - y * y);
      direction.set(Math.cos(i * golden) * r, y, Math.sin(i * golden) * r);
      const height = random.range(20, 74);
      turn.lookAt(direction, ORIGIN, UP);
      rotation.setFromRotationMatrix(turn);
      this.temp.copy(direction).multiplyScalar(332 - height / 2).add(center);
      mesh.setMatrixAt(i, matrix.compose(this.temp, rotation, this.drift.set(width, width, height)));
      mesh.setColorAt(i, this.color.setScalar(random.range(0.6, 1.1)));
    }
    mesh.computeBoundingSphere();
    // 上下から中枢へ伸びる柱
    const pillarGeometry = buildPillars();
    const pillars = new Mesh(pillarGeometry, material);
    pillars.position.copy(center);
    this.chamber.add(mesh, pillars);
    this.disposables.push(box, mesh, material, pillarGeometry);
  }

  /**
   * 場所を移し、見せる物と明かりを切り替える。
   * @param place 新しい場所
   */
  private move(place: Place): void {
    this.place = place;
    this.placeTime = 0;
    const { gfx } = this;
    const outdoors = place === 'approach' || place === 'outside' || place === 'finale';
    this.exterior.visible = outdoors || place === 'escape';
    this.assault.group.visible = place === 'approach' || place === 'inside';
    this.exit.group.visible = place === 'escape' || place === 'outside';
    this.assaultCourse.enabled = place === 'approach' || place === 'inside';
    this.exitCourse.enabled = place === 'escape';
    this.chamber.visible = place === 'inside' || place === 'core' || place === 'escape';
    gfx.sky.brightness = outdoors ? 1 : 0;
    gfx.setLighting({ approach: EXTERIOR, inside: INTERIOR, core: CORE, escape: COLLAPSING, outside: EXTERIOR, finale: EXTERIOR }[place]);
  }

  /** @inheritdoc */
  update(state: SceneState): void {
    const { dt, time, distance, player } = state;
    this.placeTime += dt;
    this.halo.rotateZ(dt * 0.02);
    const escaping = this.place === 'escape' || this.place === 'outside';
    if (this.place === 'approach' || this.place === 'inside') {
      this.assault.update(distance);
      this.assaultCourse.update(time, distance, this.gfx.beams);
      // 部屋は通路の終わりが近づくまで隠しておく
      this.chamber.visible = distance > TUNNEL_TO - 700;
    }
    if (escaping) {
      this.exit.update(distance);
      this.exitCourse.update(time, distance, this.gfx.beams);
      this.exterior.visible = distance > ESCAPE_PORT_DISTANCE - 700;
      if (this.exterior.visible) this.gfx.sky.brightness = 1;
      this.chamber.visible = distance < 700;
    }
    this.updateLamps(distance, player);
    if (this.place === 'escape') this.chase(dt, distance);
    else if (this.place === 'outside') this.rumble(dt, 0.2, 40);
    else if (this.place === 'finale') this.finale(dt);
  }

  /**
   * 自機の前後を照らす明かりを動かす。
   * @param distance 自機のレール上の距離
   * @param player 自機の位置
   */
  private updateLamps(distance: number, player: Vector3): void {
    const [front, back] = this.lamps as [PointLight, PointLight];
    if (this.place === 'inside') {
      const t = clamp((distance - PORT_DISTANCE) / (TUNNEL_TO - PORT_DISTANCE), 0, 0.999) * 2;
      const index = Math.floor(t);
      this.color.lerpColors(ZONES[index] as Color, ZONES[index + 1] as Color, t - index);
      this.rail.toWorld(distance + 62, 0, 6, front.position);
      this.rail.toWorld(distance - 6, 0, 13, back.position);
      front.color.copy(this.color);
      back.color.copy(this.color);
      front.intensity = 2600;
      back.intensity = 1100;
    } else if (this.place === 'escape') {
      this.escapeRail.toWorld(distance + 80, 0, 6, front.position);
      this.escapeRail.toWorld(distance - 34, 0, 0, back.position);
      front.color.copy(ALARM);
      back.color.setRGB(1, 0.5, 0.18);
      front.intensity = 1900 + 1500 * Math.max(0, Math.sin(this.placeTime * 7));
      back.intensity = 6200 + this.random.range(0, 2600);
    } else if (this.place === 'core') {
      front.position.copy(player).add(this.temp.set(0, 26, 0));
      front.color.setRGB(0.8, 0.75, 1);
      front.intensity = 2200;
      back.intensity = 0;
    } else {
      front.intensity = 0;
      back.intensity = 0;
    }
  }

  /**
   * 脱出する自機のすぐ後ろまで、炎を追いかけさせる。
   * @param dt 経過秒数
   * @param distance 自機のレール上の距離
   */
  private chase(dt: number, distance: number): void {
    const { particles } = this.gfx;
    const r = this.random;
    this.escapeRail.sample(distance, this.frame);
    const speed = 168;
    for (let i = 0; i < 3; i++) {
      const angle = r.range(0, Math.PI * 2);
      const reach = r.range(4, 24);
      this.escapeRail.toWorld(distance - r.range(26, 74), Math.cos(angle) * reach, Math.sin(angle) * reach * 0.75, this.temp);
      this.drift.copy(this.frame.forward).multiplyScalar(speed * r.range(0.72, 0.98));
      particles.emit({
        kind: ParticleKind.fire,
        position: this.temp,
        velocity: this.drift,
        life: r.range(0.4, 0.8),
        sizeStart: r.range(7, 12),
        sizeEnd: r.range(17, 28),
        colorStart: FLAME,
        colorEnd: EMBER,
        rotation: r.range(0, 6),
      });
    }
    this.blastWait -= dt;
    if (this.blastWait > 0) return;
    this.blastWait = r.range(0.22, 0.5);
    // 前方の壁でも、ときどき爆発が起きる
    const angle = r.range(0, Math.PI * 2);
    this.escapeRail.toWorld(distance + r.range(90, 330), Math.cos(angle) * 27, Math.sin(angle) * 19, this.temp);
    this.effects().explosion(this.temp, r.range(5, 11));
  }

  /**
   * 要塞の外壁で、次々と爆発を起こす。
   * @param dt 経過秒数
   * @param interval 爆発の間隔（秒）
   * @param size 爆発の大きさ
   */
  private rumble(dt: number, interval: number, size: number): void {
    this.blastWait -= dt;
    if (this.blastWait > 0) return;
    this.blastWait = interval * this.random.range(0.5, 1.4);
    this.temp.copy(this.random.pick(this.blocks));
    this.temp.addScaledVector(this.rail.sample(PORT_DISTANCE, this.frame).forward, -90);
    this.effects().explosion(this.temp, size * this.random.range(0.7, 1.6));
  }

  /**
   * 要塞が崩れ、最後に吹き飛ぶ様子を進める。
   * @param dt 経過秒数
   */
  private finale(dt: number): void {
    if (!this.shattered) this.rumble(dt, 0.1, 62);
    if (this.placeTime < 3 || this.shattered) return;
    this.shattered = true;
    const { particles, post } = this.gfx;
    const r = this.random;
    const heart = this.rail.sample(PORT_DISTANCE, this.frame).position.clone().addScaledVector(this.frame.forward, 160);
    const still = new Vector3();
    for (const [kind, life, from, to] of [
      [ParticleKind.glow, 3.4, 1500, 3600],
      [ParticleKind.star, 2, 1900, 4200],
      [ParticleKind.ring, 3.4, 300, 4600],
      [ParticleKind.ring, 4.4, 200, 3100],
    ] as const) {
      particles.emit({ kind, position: heart, velocity: still, life, sizeStart: from, sizeEnd: to, colorStart: NOVA, colorEnd: NOVA_END, rotation: 0.4 });
    }
    for (let i = 0; i < 90; i++) {
      this.drift.set(r.range(-1, 1), r.range(-1, 1), r.range(-1, 1)).normalize().multiplyScalar(r.range(40, 420));
      this.temp.copy(this.random.pick(this.blocks));
      particles.emit({
        kind: ParticleKind.fire,
        position: this.temp,
        velocity: this.drift,
        life: r.range(2, 4.8),
        sizeStart: r.range(90, 170),
        sizeEnd: r.range(260, 470),
        colorStart: FLAME,
        colorEnd: EMBER,
        drag: 0.6,
        rotation: r.range(0, 6),
        delay: r.range(0, 0.35),
      });
    }
    post.settings.flash.setRGB(4.5, 4, 3.4);
    this.effects().sound('explosionLarge', null, 1, 0.55);
    this.effects().sound('explosionLarge', null, 0.8, 0.8);
    this.effects().shake(1);
    this.exterior.visible = false;
    this.exit.group.visible = false;
  }

  /** @inheritdoc */
  cue(name: string): void {
    if (name === 'inside') this.move('inside');
    else if (name === 'boss') this.move('core');
    else if (name === 'escape') this.move('escape');
    else if (name === 'outside') this.move('outside');
    else if (name === 'outro') this.move('finale');
  }

  /** @inheritdoc */
  reset(distance: number): void {
    this.shattered = false;
    this.move(distance > PORT_DISTANCE - 40 ? 'inside' : 'approach');
  }

  /** @inheritdoc */
  outroShots(player: Player): CameraShot[] {
    const right = new Vector3().crossVectors(player.forward, UP).normalize();
    const at = (camera: PerspectiveCamera, x: number, y: number, z: number): void => {
      camera.position.copy(player.position).addScaledVector(right, x).addScaledVector(player.forward, z);
      camera.position.y += y;
      camera.up.set(0, 1, 0);
    };
    const zoom = (camera: PerspectiveCamera, scale: number): void => {
      camera.fov = verticalFov(camera.aspect) * scale;
      camera.updateProjectionMatrix();
    };
    return [
      {
        // 正面から、吹き飛ぶ要塞を背に飛ぶ 3 機を映す
        duration: 6.4,
        place: (t, camera) => {
          at(camera, lerp(11, 5, t), lerp(-1.5, 3, t), lerp(33, 27, t));
          camera.lookAt(this.temp.copy(player.position).addScaledVector(UP, lerp(6, 3, t)));
          zoom(camera, 0.98);
        },
      },
      {
        duration: 4.2,
        place: (t, camera) => {
          at(camera, lerp(-9, -15, t), lerp(3, 7, t), lerp(-14, -60 - t * t * 130, t));
          camera.lookAt(player.position);
          zoom(camera, 0.8);
        },
      },
    ];
  }

  /** @inheritdoc */
  dispose(): void {
    for (const item of this.disposables) item.dispose();
  }
}

/** 手前（-Z）を、近づいてくる自機の方（+Z）へ向ける回転。 */
const FACING = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI);
/** 真上の向き。 */
const UP = new Vector3(0, 1, 0);
/** 原点。 */
const ORIGIN = new Vector3();

/**
 * 外壁から突き出す尖塔を作る。先端は -Z を向く。
 * @returns 形状
 */
function buildSpire(): BufferGeometry {
  const b = new MeshBuilder();
  b.hull(
    [
      { z: -420, w: 2, h: 2 },
      { z: -250, w: 17, h: 17 },
      { z: -120, w: 30, h: 30 },
      { z: 60, w: 52, h: 52 },
    ],
    0.28,
    { color: 0x9a9298 },
  );
  for (let i = 0; i < 4; i++) {
    b.group([0, 0, 0], [0, 0, (i / 4) * Math.PI * 2], 1, () => {
      b.wing({ at: [0, 12, -190], chord: 230, thickness: 5 }, { at: [0, 50, -40], chord: 80, thickness: 2 }, { color: 0x6d646c });
      b.box(1.6, 1.6, 130, { at: [0, 14.5, -190], color: 0xff6a3a, glow: 3 });
    });
  }
  b.sphere(3, 1, { at: [0, 0, -420], color: 0xff6a3a, glow: 8 });
  return b.build();
}

/**
 * 中央からの距離に応じた、外壁の奥行きを求める。中央が手前へふくらんだ盾の形になる。
 * @param r 中央からの距離
 * @returns 奥行き（手前が負）
 */
function shieldDepth(r: number): number {
  return 30 + (r / 960) ** 2 * 330;
}

/**
 * 外壁の骨組みを作る。同心円の城壁と、中央から縁へ伸びる梁からなる。
 * @returns 形状
 */
function buildFramework(): BufferGeometry {
  const b = new MeshBuilder();
  const random = new Random(64);
  for (const [radius, thickness, height] of [
    [250, 34, 96],
    [520, 30, 104],
    [955, 62, 210],
  ] as const) {
    const count = Math.round(radius / 9);
    const width = ((Math.PI * 2 * radius) / count) * 0.985;
    for (let i = 0; i < count; i++) {
      b.group([0, 0, 0], [0, 0, (i / count) * Math.PI * 2], 1, () => {
        const top = height * random.range(0.94, 1.02);
        b.hull(
          [
            { z: -top, w: width, h: thickness * 0.5 },
            { z: -top * 0.82, w: width, h: thickness },
            { z: 40, w: width, h: thickness * 1.25 },
          ],
          0.1,
          { at: [0, radius, shieldDepth(radius)], color: i % 4 === 0 ? 0x6c646c : 0xa8a0a6 },
        );
        if (i % 2 === 0) b.box(width * 0.7, 2.2, 3, { at: [0, radius - thickness * 0.52, shieldDepth(radius) - top * 0.8], color: 0xff8a48, glow: 5 });
      });
    }
  }
  for (let i = 0; i < 12; i++) {
    b.group([0, 0, 0], [0, 0, ((i + 0.5) / 12) * Math.PI * 2], 1, () => {
      // 梁は、ふくらんだ外壁に沿って少しずつ奥へ傾ける
      const steps = 6;
      for (let k = 0; k < steps; k++) {
        const inner = 262 + (k * 670) / steps;
        const outer = 262 + ((k + 1) * 670) / steps;
        const middle = (inner + outer) / 2;
        const slope = Math.atan2(shieldDepth(outer) - shieldDepth(inner), outer - inner);
        b.group([0, middle, shieldDepth(middle) - 74], [slope, 0, 0], 1, () => {
          b.box(30, outer - inner + 6, 40, { color: k % 2 ? 0x8a8288 : 0xa39ba1 });
          b.box(12, outer - inner - 10, 10, { at: [0, 0, -24], color: 0x5a535a });
          for (const side of [-1, 1]) b.box(1.8, outer - inner - 24, 1.8, { at: [side * 11, 0, -21], color: 0xff7a40, glow: 4 });
        });
      }
    });
  }
  return b.build();
}

/**
 * 内部へ続く搬入口の縁を作る。
 * @returns 形状
 */
function buildPort(): BufferGeometry {
  const b = new MeshBuilder();
  const count = 28;
  for (let i = 0; i < count; i++) {
    b.group([0, 0, 0], [0, 0, (i / count) * Math.PI * 2], 1, () => {
      b.hull(
        [
          { z: -16, w: 9, h: 14 },
          { z: 0, w: 11, h: 24 },
          { z: 34, w: 11, h: 26 },
        ],
        0.12,
        { at: [0, 53, 0], color: i % 2 ? 0x8d858c : 0x5b545c },
      );
      if (i % 2) b.box(5, 1.2, 1.2, { at: [0, 40.5, -8], color: 0xffa04a, glow: 7 });
    });
  }
  return b.build();
}

/**
 * 要塞の手前でゆっくり回る巨大な輪を作る。
 * @returns 形状
 */
function buildHalo(): BufferGeometry {
  const b = new MeshBuilder();
  const random = new Random(8);
  const count = 72;
  const radius = 610;
  for (let i = 0; i < count; i++) {
    b.group([0, 0, 0], [0, 0, (i / count) * Math.PI * 2], 1, () => {
      const width = ((Math.PI * 2 * radius) / count) * 0.95;
      b.hull(
        [
          { z: -26, w: width, h: 18 },
          { z: 0, w: width, h: random.range(34, 48) },
          { z: 26, w: width, h: 18 },
        ],
        0.14,
        { at: [0, radius, 0], color: random.pick([0x8d858c, 0x6c646c, 0xa59ca2]) },
      );
      if (i % 3 === 0) b.box(width * 0.6, 3, 5, { at: [0, radius - 20, 0], color: 0xff7a40, glow: 5 });
      if (i % 9 === 0) b.box(14, 190, 16, { at: [0, radius - 110, 14], color: 0x4e474e });
    });
  }
  return b.build();
}

/**
 * 中枢の部屋の上下から伸びる柱を作る。
 * @returns 形状
 */
function buildPillars(): BufferGeometry {
  const b = new MeshBuilder();
  for (const side of [1, -1]) {
    b.group([0, 0, 0], [side * (Math.PI / 2), 0, 0], 1, () => {
      b.tube(15, 58, 170, 14, { at: [0, 0, 235], color: 0x7f7c94, smooth: 0 });
      b.tube(5, 14, 34, 12, { at: [0, 0, 134], color: 0xb68cff, glow: 2.4 });
      for (let i = 0; i < 6; i++) {
        b.group([0, 0, 0], [0, 0, (i / 6) * Math.PI * 2], 1, () => {
          b.wing({ at: [0, 20, 170], chord: 120, thickness: 9 }, { at: [0, 92, 262], chord: 46, thickness: 5 }, { color: 0x575468 });
          b.box(1.8, 1.8, 90, { at: [0, 33, 220], color: 0xb68cff, glow: 3 });
        });
      }
    });
  }
  return b.build();
}
