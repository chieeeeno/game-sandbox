/**
 * 自機と敵機の形。
 *
 * どの機体も前が -Z、上が +Y を向く。
 */
import type { BufferGeometry } from 'three';
import { Random } from '../core/math';
import { MeshBuilder } from './builder';

/** 味方の機体に使う色。 */
export const ALLY = {
  /** 主な装甲。 */
  hull: 0xdde2e6,
  /** 陰になる部分。 */
  dark: 0x2b323c,
  /** 中間の灰色。 */
  mid: 0x8b95a1,
  /** 差し色の朱色。 */
  accent: 0xf0562a,
  /** 差し色の青。 */
  blue: 0x2a5a9c,
  /** 噴射や灯火の光。 */
  glow: 0x66d9ff,
} as const;

/** 敵の機体に使う色。 */
export const ENEMY = {
  /** 主な装甲。 */
  hull: 0x737a88,
  /** 陰になる部分。 */
  dark: 0x32363f,
  /** 赤黒い装甲。 */
  red: 0xa32a35,
  /** 縁取りの灰色。 */
  trim: 0xb4bac4,
  /** 目や噴射の光。 */
  glow: 0xff2a3c,
  /** 弱点の光。 */
  core: 0xff8a1f,
} as const;

/** 噴射口の内側の黒。 */
const NOZZLE = 0x111317;

/** 自機の噴射口の位置（右側）。左側は X を反転する。 */
export const PLAYER_ENGINE = [0.74, 0, 5.0] as const;

/** 自機の主翼の付け根の位置（右側）。ここを軸に翼が動く。 */
export const PLAYER_WING_ROOT = [0.95, -0.02, 0.9] as const;

/** 自機の銃口の位置（右側）。 */
export const PLAYER_MUZZLE = [1.05, -0.28, -2.0] as const;

/**
 * 自機の胴体を作る。
 * @returns 形状
 */
export function buildPlayerBody(): BufferGeometry {
  const b = new MeshBuilder();
  // 槍の穂先のように長い機首から、尾部まで続く胴体
  b.loft(
    [
      { z: -7.0, w: 0.05, h: 0.05, y: -0.16 },
      { z: -5.9, w: 0.32, h: 0.2, y: -0.13 },
      { z: -4.4, w: 0.7, h: 0.44, y: -0.07 },
      { z: -2.7, w: 1.08, h: 0.74, y: 0 },
      { z: -0.9, w: 1.44, h: 0.92, y: 0.05 },
      { z: 1.2, w: 1.5, h: 0.9, y: 0.05 },
      { z: 3.0, w: 1.2, h: 0.7, y: 0.02 },
      { z: 4.2, w: 0.7, h: 0.42, y: 0 },
    ],
    { color: ALLY.hull, segments: 20, exponent: 2.7 },
  );
  // 機首の下側と先端の差し色
  b.hull(
    [
      { z: -6.6, w: 0.12, h: 0.06, y: -0.2 },
      { z: -4.6, w: 0.52, h: 0.16, y: -0.27 },
      { z: -2.4, w: 0.82, h: 0.2, y: -0.34 },
    ],
    0.3,
    { color: ALLY.dark },
  );
  b.loft([{ z: -7.05, w: 0.06, h: 0.06, y: -0.16 }, { z: -6.2, w: 0.27, h: 0.18, y: -0.135 }], {
    color: ALLY.accent,
    segments: 14,
  });
  // 操縦席の風防と枠
  b.loft(
    [
      { z: -3.7, w: 0.08, h: 0.06, y: 0.22 },
      { z: -3.0, w: 0.46, h: 0.4, y: 0.32 },
      { z: -2.0, w: 0.66, h: 0.64, y: 0.42 },
      { z: -1.0, w: 0.6, h: 0.58, y: 0.5 },
      { z: -0.1, w: 0.26, h: 0.3, y: 0.5 },
    ],
    { color: 0x0b2036, gloss: 1, segments: 16, exponent: 2 },
  );
  b.box(0.69, 0.05, 0.07, { at: [0, 0.74, -1.55], color: ALLY.dark });
  b.hull(
    [
      { z: -0.7, w: 0.46, h: 0.34, y: 0.5 },
      { z: 0.8, w: 0.66, h: 0.5, y: 0.53 },
      { z: 2.6, w: 0.42, h: 0.4, y: 0.38 },
      { z: 3.9, w: 0.14, h: 0.12, y: 0.22 },
    ],
    0.3,
    { color: ALLY.mid },
  );
  // 背中の灯火と通信装置
  b.box(0.1, 0.05, 1.3, { at: [0, 0.79, 0.8], color: ALLY.glow, glow: 2.2 });
  b.box(0.05, 0.34, 0.3, { at: [0, 0.86, 2.0], color: ALLY.dark });

  b.mirror(() => {
    // 吸気口と機関部
    b.hull(
      [
        { z: -2.0, w: 0.5, h: 0.52, x: 0.98, y: -0.08 },
        { z: -0.6, w: 0.7, h: 0.66, x: 1.0, y: -0.05 },
        { z: 2.4, w: 0.78, h: 0.7, x: 0.88, y: 0 },
        { z: 3.9, w: 0.78, h: 0.72, x: 0.76, y: 0 },
      ],
      0.2,
      { color: ALLY.hull },
    );
    b.box(0.36, 0.38, 0.12, { at: [0.98, -0.08, -2.0], color: 0x040507 });
    b.hull([{ z: -2.25, w: 0.1, h: 0.56, x: 1.26, y: -0.08 }, { z: -0.9, w: 0.12, h: 0.6, x: 1.36, y: -0.06 }], 0.2, {
      color: ALLY.accent,
    });
    b.box(0.5, 0.03, 1.7, { at: [0.95, 0.35, 1.0], color: ALLY.blue });
    b.tube(0.4, 0.45, 0.5, 18, { at: [0.76, 0, 4.1], color: ALLY.dark });
    b.tube(0.45, 0.35, 0.65, 18, { at: [0.75, 0, 4.65], color: NOZZLE });
    b.tube(0.29, 0.29, 0.05, 18, { at: [0.75, 0, 4.97], color: ALLY.glow, glow: 9 });
    b.ring(0.4, 0.05, 20, { at: [0.76, 0, 4.36], color: ALLY.mid });
    // 機銃
    b.tube(0.07, 0.09, 1.7, 8, { at: [1.05, -0.36, -1.7], color: ALLY.dark });
    b.tube(0.035, 0.05, 0.5, 6, { at: [1.05, -0.36, -2.75], color: 0x555c66 });
    // 前翼
    b.wing(
      { at: [0.42, 0.06, -4.0], chord: 1.15, thickness: 0.1 },
      { at: [1.85, 0.2, -3.05], chord: 0.42, thickness: 0.04 },
      { color: ALLY.hull },
    );
    b.wing(
      { at: [1.45, 0.16, -3.36], chord: 0.62, thickness: 0.08 },
      { at: [1.87, 0.202, -3.07], chord: 0.44, thickness: 0.055 },
      { color: ALLY.accent },
    );
    // 斜めに開いた尾翼
    b.wing(
      { at: [0.7, 0.3, 2.0], chord: 2.0, thickness: 0.16 },
      { at: [1.95, 2.1, 3.7], chord: 0.8, thickness: 0.06 },
      { color: ALLY.hull },
    );
    b.wing(
      { at: [1.6, 1.6, 3.2], chord: 1.12, thickness: 0.12 },
      { at: [1.96, 2.12, 3.68], chord: 0.84, thickness: 0.08 },
      { color: ALLY.blue },
    );
    b.box(0.05, 0.05, 0.3, { at: [1.96, 2.14, 4.3], color: ALLY.accent, glow: 3 });
    // 腹側の小さな翼
    b.wing(
      { at: [0.7, -0.28, 2.6], chord: 1.3, thickness: 0.1 },
      { at: [1.4, -1.1, 3.6], chord: 0.5, thickness: 0.04 },
      { color: ALLY.mid },
    );
  });
  return b.build();
}

/**
 * 自機の右の主翼を作る。原点が付け根になる。
 * @returns 形状
 */
export function buildPlayerWing(): BufferGeometry {
  const b = new MeshBuilder();
  // 先端が前へ出た前進翼
  b.wing(
    { at: [-0.1, 0, -1.7], chord: 3.3, thickness: 0.3 },
    { at: [4.1, -0.16, -2.7], chord: 1.2, thickness: 0.09 },
    { color: ALLY.hull },
  );
  // 前縁の差し色
  b.wing(
    { at: [0.5, -0.02, -1.9], chord: 0.36, thickness: 0.2 },
    { at: [4.1, -0.16, -2.77], chord: 0.24, thickness: 0.1 },
    { color: ALLY.accent },
  );
  // 後ろ側の動く翼と青い帯
  b.wing(
    { at: [0.5, 0, 0.95], chord: 0.55, thickness: 0.12 },
    { at: [3.5, -0.13, -0.75], chord: 0.3, thickness: 0.06 },
    { color: ALLY.dark },
  );
  b.wing(
    { at: [2.55, -0.095, -2.05], chord: 1.9, thickness: 0.195 },
    { at: [2.95, -0.112, -2.15], chord: 1.72, thickness: 0.175 },
    { color: ALLY.blue },
  );
  // 翼の先の細長い筒
  b.loft(
    [
      { z: -4.1, w: 0.04, h: 0.04 },
      { z: -3.5, w: 0.2, h: 0.2 },
      { z: -1.6, w: 0.26, h: 0.26 },
      { z: -0.7, w: 0.12, h: 0.12 },
    ],
    { at: [4.14, -0.16, 0], color: ALLY.hull, segments: 10 },
  );
  b.box(0.07, 0.07, 0.34, { at: [4.28, -0.16, -2.2], color: 0x5dff8f, glow: 3 });
  // 翼の下のミサイル
  for (const [x, y] of [
    [1.5, -0.42],
    [2.4, -0.42],
  ] as const) {
    b.box(0.08, 0.26, 0.9, { at: [x, y + 0.2, -1.0], color: ALLY.dark });
    b.loft(
      [
        { z: -2.5, w: 0.03, h: 0.03 },
        { z: -2.2, w: 0.17, h: 0.17 },
        { z: -0.4, w: 0.18, h: 0.18 },
        { z: -0.25, w: 0.1, h: 0.1 },
      ],
      { at: [x, y, 0], color: 0xc9ced4, segments: 8 },
    );
    b.box(0.5, 0.03, 0.3, { at: [x, y, -0.55], color: ALLY.accent });
    b.box(0.03, 0.5, 0.3, { at: [x, y, -0.55], color: ALLY.accent });
  }
  return b.build();
}

/** 敵の種類。 */
export type EnemyModelKind = 'drone' | 'fighter' | 'lancer' | 'gunship' | 'mine' | 'turretBase' | 'turretHead' | 'missile';

/**
 * 小型の偵察機。3 枚の羽根を持つ一つ目の球。
 * @param b 部品を足す先
 */
function drone(b: MeshBuilder): void {
  b.sphere(1.05, 2, { scale: [1.05, 0.95, 1.35], color: ENEMY.hull, smooth: 0.5 });
  b.ring(1.08, 0.16, 20, { at: [0, 0, 0.1], color: ENEMY.trim });
  b.tube(0.62, 0.86, 0.5, 14, { at: [0, 0, -1.25], color: ENEMY.dark });
  b.tube(0.4, 0.44, 0.12, 14, { at: [0, 0, -1.5], color: ENEMY.glow, glow: 7 });
  b.tube(0.44, 0.3, 0.5, 12, { at: [0, 0, 1.45], color: NOZZLE });
  b.tube(0.26, 0.26, 0.05, 12, { at: [0, 0, 1.7], color: ENEMY.glow, glow: 6 });
  for (let i = 0; i < 3; i++) {
    b.group([0, 0, 0], [0, 0, (i / 3) * Math.PI * 2], 1, () => {
      b.wing(
        { at: [0, 0.85, -0.8], chord: 1.9, thickness: 0.34 },
        { at: [0, 3.1, 0.7], chord: 0.8, thickness: 0.1 },
        { color: ENEMY.red },
      );
      b.wing(
        { at: [0, 2.3, 0.15], chord: 1.15, thickness: 0.22 },
        { at: [0, 2.6, 0.35], chord: 1.05, thickness: 0.19 },
        { color: ENEMY.trim },
      );
      b.box(0.1, 0.5, 0.14, { at: [0, 2.95, 0.72], color: ENEMY.glow, glow: 4 });
    });
  }
}

/**
 * 主力の戦闘機。かぎ爪のように前へ伸びた翼を持つ。
 * @param b 部品を足す先
 */
function fighter(b: MeshBuilder): void {
  b.hull(
    [
      { z: -4.0, w: 0.24, h: 0.16, y: -0.1 },
      { z: -2.2, w: 1.2, h: 0.66, y: 0 },
      { z: 0.4, w: 2.1, h: 1.1, y: 0.1 },
      { z: 2.6, w: 1.7, h: 0.86, y: 0.06 },
      { z: 3.4, w: 1.1, h: 0.5, y: 0.02 },
    ],
    0.26,
    { color: ENEMY.hull },
  );
  b.hull(
    [
      { z: -2.4, w: 0.36, h: 0.2, y: 0.34 },
      { z: -0.6, w: 0.86, h: 0.5, y: 0.6 },
      { z: 2.2, w: 0.5, h: 0.4, y: 0.52 },
    ],
    0.3,
    { color: ENEMY.dark },
  );
  b.box(0.6, 0.07, 1.0, { at: [0, 0.74, -1.0], rotate: [0.14, 0, 0], color: ENEMY.glow, glow: 5 });
  b.mirror(() => {
    b.wing(
      { at: [0.8, 0.05, -1.0], chord: 3.3, thickness: 0.46 },
      { at: [4.3, -0.95, 0.2], chord: 1.7, thickness: 0.16 },
      { color: ENEMY.hull },
    );
    b.wing(
      { at: [1.6, -0.18, -0.9], chord: 0.4, thickness: 0.42 },
      { at: [4.3, -0.95, 0.12], chord: 0.26, thickness: 0.2 },
      { color: ENEMY.red },
    );
    // かぎ爪
    b.hull(
      [
        { z: -4.4, w: 0.08, h: 0.12, x: -0.5, y: -0.1 },
        { z: -2.0, w: 0.36, h: 0.6, x: -0.05 },
        { z: 1.4, w: 0.42, h: 0.62 },
        { z: 2.8, w: 0.16, h: 0.24 },
      ],
      0.24,
      { at: [4.35, -0.96, 0], color: ENEMY.red },
    );
    b.box(0.06, 0.14, 1.5, { at: [4.6, -0.96, -0.4], color: ENEMY.glow, glow: 3.4 });
    b.wing(
      { at: [0.75, 0.5, 1.0], chord: 1.7, thickness: 0.16 },
      { at: [1.7, 1.75, 2.7], chord: 0.6, thickness: 0.05 },
      { color: ENEMY.red },
    );
    b.tube(0.44, 0.36, 0.8, 12, { at: [0.62, 0.08, 3.4], color: NOZZLE });
    b.tube(0.28, 0.28, 0.05, 12, { at: [0.62, 0.08, 3.8], color: ENEMY.glow, glow: 7 });
    b.tube(0.09, 0.12, 1.8, 8, { at: [0.95, -0.3, -2.4], color: ENEMY.trim });
  });
}

/**
 * 高速の迎撃機。長い針のような胴体に、十字の刃を持つ。
 * @param b 部品を足す先
 */
function lancer(b: MeshBuilder): void {
  b.hull(
    [
      { z: -6.2, w: 0.1, h: 0.1 },
      { z: -3.4, w: 0.66, h: 0.66 },
      { z: 0.4, w: 1.36, h: 1.36 },
      { z: 3.2, w: 1.1, h: 1.1 },
    ],
    0.3,
    { color: ENEMY.dark, rotate: [0, 0, Math.PI / 4] },
  );
  b.tube(0.7, 0.55, 1.0, 12, { at: [0, 0, 3.4], color: NOZZLE });
  b.tube(0.46, 0.46, 0.05, 12, { at: [0, 0, 3.92], color: ENEMY.core, glow: 8 });
  for (let i = 0; i < 4; i++) {
    b.group([0, 0, 0], [0, 0, Math.PI / 4 + (i * Math.PI) / 2], 1, () => {
      b.wing(
        { at: [0, 0.5, -0.6], chord: 3.0, thickness: 0.3 },
        { at: [0, 4.0, 2.2], chord: 1.1, thickness: 0.07 },
        { color: ENEMY.red },
      );
      b.wing(
        { at: [0, 0.6, -0.8], chord: 0.4, thickness: 0.34 },
        { at: [0, 4.05, 2.0], chord: 0.24, thickness: 0.12 },
        { color: ENEMY.trim },
      );
      b.box(0.07, 0.07, 1.4, { at: [0, 4.05, 2.7], color: ENEMY.core, glow: 4 });
      b.box(0.1, 0.1, 1.6, { at: [0, 0.62, -2.2], color: ENEMY.core, glow: 3 });
    });
  }
}

/**
 * 重武装の攻撃機。両脇に大きな砲を抱える。
 * @param b 部品を足す先
 */
function gunship(b: MeshBuilder): void {
  b.hull(
    [
      { z: -8.6, w: 1.6, h: 0.9, y: -0.4 },
      { z: -5.0, w: 4.0, h: 2.4, y: 0 },
      { z: 0, w: 5.4, h: 3.4, y: 0.2 },
      { z: 6.0, w: 5.0, h: 3.2, y: 0.3 },
      { z: 8.6, w: 3.2, h: 2.0, y: 0.3 },
    ],
    0.24,
    { color: ENEMY.hull },
  );
  b.hull(
    [
      { z: -4.4, w: 1.6, h: 0.6, y: 1.5 },
      { z: -1.6, w: 2.6, h: 1.6, y: 2.2 },
      { z: 4.6, w: 2.4, h: 1.5, y: 2.2 },
      { z: 6.6, w: 1.0, h: 0.6, y: 1.8 },
    ],
    0.26,
    { color: ENEMY.dark },
  );
  b.box(1.9, 0.24, 0.3, { at: [0, 2.4, -2.45], rotate: [-0.5, 0, 0], color: ENEMY.glow, glow: 6 });
  // 腹側の動力炉。ここが赤く光る
  b.sphere(1.25, 2, { at: [0, -1.7, 0.6], color: ENEMY.core, glow: 3.2 });
  b.ring(1.6, 0.34, 18, { at: [0, -1.6, 0.6], rotate: [Math.PI / 2, 0, 0], color: ENEMY.trim });
  b.mirror(() => {
    b.wing(
      { at: [2.2, 0.5, -2.6], chord: 6.4, thickness: 1.1 },
      { at: [6.2, -0.4, -1.0], chord: 4.0, thickness: 0.7 },
      { color: ENEMY.red },
    );
    b.hull(
      [
        { z: -4.6, w: 1.5, h: 1.6 },
        { z: -3.0, w: 2.4, h: 2.6 },
        { z: 3.6, w: 2.3, h: 2.5 },
        { z: 5.4, w: 1.4, h: 1.5 },
      ],
      0.28,
      { at: [6.8, -0.5, 0], color: ENEMY.hull },
    );
    b.box(0.12, 0.5, 4.4, { at: [8.02, -0.5, 0.2], color: ENEMY.glow, glow: 3 });
    for (const [x, y] of [
      [6.35, -0.15],
      [7.25, -0.15],
      [6.8, -0.95],
    ] as const) {
      b.tube(0.24, 0.3, 4.6, 10, { at: [x, y, -6.2], color: ENEMY.trim });
      b.tube(0.34, 0.34, 0.6, 10, { at: [x, y, -8.4], color: ENEMY.dark });
    }
    b.tube(0.9, 0.7, 1.2, 14, { at: [6.8, -0.5, 5.8], color: NOZZLE });
    b.tube(0.58, 0.58, 0.08, 14, { at: [6.8, -0.5, 6.42], color: ENEMY.glow, glow: 6 });
    b.tube(1.0, 0.8, 1.2, 14, { at: [1.2, 0.3, 8.9], color: NOZZLE });
    b.tube(0.66, 0.66, 0.08, 14, { at: [1.2, 0.3, 9.52], color: ENEMY.glow, glow: 6 });
    b.wing(
      { at: [1.8, 1.7, 3.6], chord: 3.6, thickness: 0.36 },
      { at: [3.6, 5.2, 7.0], chord: 1.3, thickness: 0.12 },
      { color: ENEMY.red },
    );
  });
}

/**
 * 宙に浮く機雷。全方向にとげが出ている。
 * @param b 部品を足す先
 */
function mine(b: MeshBuilder): void {
  b.sphere(1.5, 1, { color: ENEMY.dark, smooth: 0 });
  b.ring(1.56, 0.14, 22, { color: ENEMY.glow, glow: 3.5 });
  b.ring(1.56, 0.14, 22, { rotate: [Math.PI / 2, 0, 0], color: ENEMY.glow, glow: 3.5 });
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < 16; i++) {
    const y = 1 - (i + 0.5) / 8;
    b.group([0, 0, 0], [0, i * golden, 0], 1, () => {
      b.group([0, 0, 0], [Math.asin(y), 0, 0], 1, () => {
        b.tube(0.03, 0.34, 1.5, 6, { at: [0, 0, -2.0], color: ENEMY.trim });
      });
    });
  }
}

/**
 * 砲台の土台。
 * @param b 部品を足す先
 */
function turretBase(b: MeshBuilder): void {
  // 円筒を立てる。前側が上になる
  b.group([0, 0, 0], [Math.PI / 2, 0, 0], 1, () => {
    b.tube(2.5, 3.5, 1.3, 8, { at: [0, 0, -0.6], color: ENEMY.dark });
    b.tube(2.0, 2.3, 0.7, 8, { at: [0, 0, -1.55], color: ENEMY.trim });
    b.ring(2.35, 0.13, 24, { at: [0, 0, -1.3], color: ENEMY.glow, glow: 3 });
  });
}

/**
 * 砲台の旋回部分。原点を中心に回る。
 * @param b 部品を足す先
 */
function turretHead(b: MeshBuilder): void {
  b.hull(
    [
      { z: -2.2, w: 1.7, h: 1.0, y: 0.2 },
      { z: -0.6, w: 3.0, h: 1.9, y: 0.35 },
      { z: 1.8, w: 2.6, h: 1.7, y: 0.35 },
      { z: 2.6, w: 1.6, h: 0.9, y: 0.3 },
    ],
    0.24,
    { color: ENEMY.hull },
  );
  b.box(1.2, 0.2, 0.2, { at: [0, 0.75, -1.65], rotate: [0.5, 0, 0], color: ENEMY.glow, glow: 7 });
  b.mirror(() => {
    b.tube(0.28, 0.36, 4.4, 10, { at: [0.72, 0.2, -3.8], color: ENEMY.trim });
    b.tube(0.42, 0.42, 0.8, 10, { at: [0.72, 0.2, -5.9], color: ENEMY.dark });
    b.hull([{ z: -1.2, w: 0.7, h: 1.4 }, { z: 1.4, w: 0.7, h: 1.5 }], 0.2, { at: [1.7, 0.3, 0], color: ENEMY.red });
  });
}

/**
 * 敵のミサイル。
 * @param b 部品を足す先
 */
function missile(b: MeshBuilder): void {
  b.loft(
    [
      { z: -1.9, w: 0.05, h: 0.05 },
      { z: -1.2, w: 0.5, h: 0.5 },
      { z: 1.0, w: 0.56, h: 0.56 },
      { z: 1.3, w: 0.36, h: 0.36 },
    ],
    { color: ENEMY.trim, segments: 10 },
  );
  b.tube(0.3, 0.3, 0.3, 10, { at: [0, 0, -0.8], color: ENEMY.glow, glow: 5 });
  b.box(1.7, 0.06, 0.6, { at: [0, 0, 0.8], color: ENEMY.red });
  b.box(0.06, 1.7, 0.6, { at: [0, 0, 0.8], color: ENEMY.red });
}

/** 種類ごとの組み立て方。 */
const ENEMY_BUILDERS: Readonly<Record<EnemyModelKind, (b: MeshBuilder) => void>> = {
  drone,
  fighter,
  lancer,
  gunship,
  mine,
  turretBase,
  turretHead,
  missile,
};

/**
 * 敵の形状を作る。
 * @param kind 種類
 * @returns 形状
 */
export function buildEnemy(kind: EnemyModelKind): BufferGeometry {
  const b = new MeshBuilder();
  ENEMY_BUILDERS[kind](b);
  return b.build();
}

/** 自機から撃つミサイルを作る。
 * @returns 形状
 */
export function buildPlayerMissile(): BufferGeometry {
  const b = new MeshBuilder();
  b.loft(
    [
      { z: -1.7, w: 0.04, h: 0.04 },
      { z: -1.2, w: 0.3, h: 0.3 },
      { z: 0.9, w: 0.34, h: 0.34 },
      { z: 1.1, w: 0.2, h: 0.2 },
    ],
    { color: 0xe7ebee, segments: 10 },
  );
  b.box(1.0, 0.05, 0.5, { at: [0, 0, 0.7], color: ALLY.accent });
  b.box(0.05, 1.0, 0.5, { at: [0, 0, 0.7], color: ALLY.accent });
  return b.build();
}

/** 拾うと効果のある品物の種類。 */
export type PickupModelKind = 'repair' | 'power' | 'missile';

/** 品物ごとの色。 */
export const PICKUP_COLORS: Readonly<Record<PickupModelKind, number>> = {
  repair: 0x4dff9a,
  power: 0xffb52e,
  missile: 0x52b8ff,
};

/**
 * 拾える品物を作る。光る輪の中に、中身を表す形が浮かぶ。
 * @param kind 種類
 * @returns 形状
 */
export function buildPickup(kind: PickupModelKind): BufferGeometry {
  const b = new MeshBuilder();
  const color = PICKUP_COLORS[kind];
  b.ring(2.3, 0.13, 40, { color, glow: 4 });
  b.ring(2.62, 0.06, 40, { color, glow: 2 });
  for (let i = 0; i < 4; i++) {
    b.group([0, 0, 0], [0, 0, (i * Math.PI) / 2 + Math.PI / 4], 1, () => {
      b.box(0.5, 0.34, 0.5, { at: [0, 2.46, 0], color: 0xd6dce2 });
    });
  }
  if (kind === 'repair') {
    b.box(0.52, 1.8, 0.4, { color, glow: 3 });
    b.box(1.8, 0.52, 0.4, { color, glow: 3 });
  } else if (kind === 'power') {
    for (let i = 0; i < 2; i++) {
      b.box(1.35, 0.42, 0.4, { at: [0.36, 0.42 - i * 0.84, 0], rotate: [0, 0, -0.75], color, glow: 3 });
      b.box(1.35, 0.42, 0.4, { at: [-0.36, 0.42 - i * 0.84, 0], rotate: [0, 0, 0.75], color, glow: 3 });
    }
  } else {
    b.loft(
      [
        { z: -1.4, w: 0.06, h: 0.06 },
        { z: -0.8, w: 0.6, h: 0.6 },
        { z: 0.8, w: 0.66, h: 0.66 },
        { z: 1.0, w: 0.4, h: 0.4 },
      ],
      { rotate: [Math.PI / 2, 0, 0], color, glow: 3, segments: 10 },
    );
    b.box(1.5, 0.5, 0.12, { at: [0, -0.7, 0], color, glow: 3 });
  }
  return b.build();
}

/** 艦船の所属。 */
export type Faction = 'ally' | 'enemy';

/** 艦船の指定。 */
export interface WarshipSpec {
  /** 所属。 */
  readonly faction: Faction;
  /** 全長。 */
  readonly length: number;
  /** 最大の幅。 */
  readonly width: number;
  /** 最大の高さ。 */
  readonly height: number;
  /** 形を変えるための値。 */
  readonly seed: number;
  /** 細かい部品の数。 */
  readonly detail: number;
  /** 船首が二股に分かれているか。間に主砲を置ける。 */
  readonly splitBow?: boolean;
}

/** 艦船の形と、部品を取り付ける場所。 */
export interface Warship {
  /** 形状。 */
  readonly geometry: BufferGeometry;
  /** 甲板の上の砲台を置ける場所。 */
  readonly deck: readonly (readonly [number, number, number])[];
  /** 噴射口の位置と半径。 */
  readonly engines: readonly { readonly at: readonly [number, number, number]; readonly radius: number }[];
  /** 艦橋の位置。 */
  readonly bridge: readonly [number, number, number];
}

/** 船体の断面。割合で表す。 */
export interface HullProfile {
  /** 前後の位置（-0.5 が船首、0.5 が船尾）。 */
  readonly z: number;
  /** 幅の割合。 */
  readonly w: number;
  /** 高さの割合。 */
  readonly h: number;
  /** 中心の高さの割合。 */
  readonly y: number;
}

/** 味方の艦の輪郭。丸みがあり、船首が細い。 */
export const ALLY_PROFILE: readonly HullProfile[] = [
  { z: -0.5, w: 0.1, h: 0.14, y: -0.05 },
  { z: -0.42, w: 0.34, h: 0.36, y: -0.02 },
  { z: -0.22, w: 0.62, h: 0.56, y: 0 },
  { z: 0.08, w: 0.78, h: 0.66, y: 0 },
  { z: 0.3, w: 0.86, h: 0.7, y: 0.02 },
  { z: 0.46, w: 0.7, h: 0.6, y: 0.02 },
];

/** 敵の艦の輪郭。くさび形で、後ろほど大きい。 */
export const ENEMY_PROFILE: readonly HullProfile[] = [
  { z: -0.5, w: 0.06, h: 0.08, y: -0.12 },
  { z: -0.36, w: 0.36, h: 0.26, y: -0.08 },
  { z: -0.1, w: 0.62, h: 0.42, y: -0.03 },
  { z: 0.2, w: 0.92, h: 0.58, y: 0 },
  { z: 0.38, w: 1.0, h: 0.64, y: 0.02 },
  { z: 0.47, w: 0.8, h: 0.52, y: 0.02 },
];

/**
 * 輪郭の間を補って、指定した位置の断面を求める。
 * @param profile 輪郭
 * @param z 前後の位置（-0.5〜0.5）
 * @returns その位置での断面
 */
export function profileAt(profile: readonly HullProfile[], z: number): HullProfile {
  for (let i = 0; i < profile.length - 1; i++) {
    const a = profile[i] as HullProfile;
    const b = profile[i + 1] as HullProfile;
    if (z <= b.z || i === profile.length - 2) {
      const t = Math.min(1, Math.max(0, (z - a.z) / (b.z - a.z)));
      return { z, w: a.w + (b.w - a.w) * t, h: a.h + (b.h - a.h) * t, y: a.y + (b.y - a.y) * t };
    }
  }
  return profile[0] as HullProfile;
}

/**
 * 艦船を作る。輪郭に沿って、甲板の構造物・配管・灯火などを大量に並べる。
 * @param spec 艦船の指定
 * @returns 形と取り付け位置
 */
export function buildWarship(spec: WarshipSpec): Warship {
  const { length: L, width: W, height: H, faction } = spec;
  const random = new Random(spec.seed);
  const b = new MeshBuilder();
  const ally = faction === 'ally';
  const palette = ally
    ? { hull: 0xb9c2cb, dark: 0x3b444f, second: 0x6b7887, accent: ALLY.blue, glow: ALLY.glow, light: 0xbfe6ff }
    : { hull: 0x6c7280, dark: 0x2c3038, second: 0x878d9a, accent: ENEMY.red, glow: ENEMY.glow, light: 0xff5a48 };
  const profile = ally ? ALLY_PROFILE : ENEMY_PROFILE;
  const chamfer = ally ? 0.26 : 0.16;
  const at = (z: number): HullProfile => profileAt(profile, z);

  // 船体。上下 2 層に分け、間に溝を作る
  const body = (scale: number, offset: number, thickness: number, color: number): void => {
    b.hull(
      profile.map((p) => ({ z: p.z * L, w: p.w * W * scale, h: p.h * H * thickness, y: (p.y + p.h * offset) * H })),
      chamfer,
      { color },
    );
  };
  if (spec.splitBow) {
    // 船首を左右に割り、その間に主砲の砲身を通す
    const rear = profile.map((p) => at(Math.max(p.z, -0.06))).filter((p, i, all) => i === 0 || p.z !== all[i - 1]!.z);
    for (const [scale, offset, thickness, color] of [
      [1, 0.24, 0.5, palette.hull],
      [0.93, 0, 0.5, palette.dark],
      [0.98, -0.25, 0.46, palette.hull],
    ] as const) {
      b.hull(
        rear.map((p) => ({ z: p.z * L, w: p.w * W * scale, h: p.h * H * thickness, y: (p.y + p.h * offset) * H })),
        chamfer,
        { color },
      );
    }
    b.mirror(() => {
      b.hull(
        [
          { z: -0.5 * L, w: 0.05 * W, h: 0.1 * H, x: 0.14 * W, y: -0.06 * H },
          { z: -0.4 * L, w: 0.12 * W, h: 0.24 * H, x: 0.19 * W, y: -0.05 * H },
          { z: -0.2 * L, w: 0.2 * W, h: 0.34 * H, x: 0.22 * W, y: -0.03 * H },
          { z: -0.04 * L, w: 0.26 * W, h: 0.42 * H, x: 0.22 * W, y: -0.02 * H },
        ],
        0.2,
        { color: palette.hull },
      );
      b.hull(
        [
          { z: -0.44 * L, w: 0.02 * W, h: 0.05 * H, x: 0.115 * W, y: -0.05 * H },
          { z: -0.04 * L, w: 0.03 * W, h: 0.09 * H, x: 0.115 * W, y: -0.03 * H },
        ],
        0.2,
        { color: palette.glow, glow: 2.4 },
      );
    });
    b.tube(0.035 * W, 0.06 * W, 0.4 * L, 12, { at: [0, -0.03 * H, -0.2 * L], color: palette.dark });
    for (let i = 0; i < 7; i++) {
      b.ring(0.065 * W, 0.016 * W, 16, { at: [0, -0.03 * H, (-0.36 + i * 0.05) * L], color: palette.second });
    }
  } else {
    body(1, 0.24, 0.5, palette.hull);
    body(0.93, 0, 0.5, palette.dark);
    body(0.98, -0.25, 0.46, palette.hull);
  }

  // 側面の溝に並ぶ灯火
  const from = spec.splitBow ? -0.04 : -0.4;
  for (let i = 0; i < 26; i++) {
    const z = from + ((0.44 - from) * i) / 25;
    const p = at(z);
    b.mirror(() => {
      b.box(W * 0.012, H * 0.014, L * 0.008, {
        at: [(p.w * W * 0.93) / 2 + W * 0.003, p.y * H, z * L],
        color: palette.light,
        glow: 3.5,
      });
    });
  }

  // 甲板に段々に積み上がる構造物と艦橋
  const deck: [number, number, number][] = [];
  const top = (z: number): number => {
    const p = at(z);
    return (p.y + p.h * 0.49) * H;
  };
  const towerZ = ally ? 0.16 : 0.26;
  let y = top(towerZ) - H * 0.02;
  let w = W * 0.4;
  let d = L * 0.24;
  const levels = 4;
  for (let i = 0; i < levels; i++) {
    const h = H * random.range(0.1, 0.16);
    b.hull(
      [
        { z: -d * 0.5, w: w * 0.55, h: h * 0.7 },
        { z: -d * 0.3, w, h },
        { z: d * 0.5, w: w * 0.92, h },
      ],
      0.16,
      { at: [0, y + h / 2, towerZ * L + i * L * 0.012], color: i % 2 ? palette.second : palette.hull },
    );
    b.box(w * 0.86, h * 0.13, d * 0.04, {
      at: [0, y + h * 0.62, towerZ * L + i * L * 0.012 - d * 0.36],
      color: palette.light,
      glow: 2.2,
    });
    y += h * 0.94;
    w *= random.range(0.62, 0.78);
    d *= random.range(0.6, 0.76);
  }
  const bridge: [number, number, number] = [0, y + H * 0.04, towerZ * L + levels * L * 0.012];
  b.hull(
    [
      { z: -d * 0.7, w: w * 1.5, h: H * 0.06 },
      { z: 0, w: w * 2.3, h: H * 0.085 },
      { z: d * 0.8, w: w * 1.6, h: H * 0.07 },
    ],
    0.22,
    { at: bridge, color: palette.hull },
  );
  b.box(w * 1.9, H * 0.018, d * 0.5, { at: [0, bridge[1] + H * 0.012, bridge[2] - d * 0.32], color: palette.light, glow: 5 });
  for (let i = 0; i < 5; i++) {
    const h = H * random.range(0.12, 0.34);
    b.box(W * 0.006, h, W * 0.006, {
      at: [random.range(-1, 1) * w, bridge[1] + H * 0.04 + h / 2, bridge[2] + random.range(-0.3, 0.8) * d],
      color: palette.second,
    });
  }

  // 砲台を置ける平らな場所
  const slots = spec.splitBow ? [-0.02, 0.05, 0.12, 0.4] : ally ? [-0.32, -0.22, -0.12, 0.38] : [-0.24, -0.12, 0, 0.1, 0.42];
  for (const z of slots) {
    const p = at(z);
    const spread = Math.abs(z - towerZ) < 0.13 || z > 0.3 ? 0.36 : 0.2;
    for (const side of [-1, 1]) {
      const x = side * p.w * W * spread;
      deck.push([x, top(z), z * L]);
      b.group([x, top(z), z * L], [Math.PI / 2, 0, 0], 1, () => {
        b.tube(W * 0.034, W * 0.044, H * 0.02, 10, { color: palette.dark });
      });
    }
  }

  // 船底のひれと張り出し
  b.hull(
    [
      { z: -0.16 * L, w: W * 0.05, h: H * 0.08, y: -H * 0.24 },
      { z: 0.14 * L, w: W * 0.14, h: H * 0.3, y: -H * 0.36 },
      { z: 0.36 * L, w: W * 0.1, h: H * 0.24, y: -H * 0.36 },
    ],
    0.24,
    { color: palette.accent },
  );
  b.mirror(() => {
    b.hull(
      [
        { z: 0.02 * L, w: W * 0.04, h: H * 0.1 },
        { z: 0.14 * L, w: W * 0.13, h: H * 0.24 },
        { z: 0.42 * L, w: W * 0.12, h: H * 0.22 },
      ],
      0.2,
      { at: [W * 0.47, 0, 0], color: palette.accent },
    );
    if (!ally) {
      b.wing(
        { at: [W * 0.44, H * 0.08, 0.16 * L], chord: 0.24 * L, thickness: H * 0.06 },
        { at: [W * 0.92, H * 0.34, 0.34 * L], chord: 0.1 * L, thickness: H * 0.02 },
        { color: palette.hull },
      );
      b.box(W * 0.012, W * 0.012, 0.08 * L, { at: [W * 0.92, H * 0.34, 0.39 * L], color: palette.glow, glow: 4 });
    }
  });

  // 表面を埋める細かい部品
  for (let i = 0; i < spec.detail; i++) {
    const z = random.range(spec.splitBow ? -0.02 : -0.4, 0.43);
    const p = at(z);
    const size = L * random.range(0.006, 0.03);
    const color = random.pick([palette.hull, palette.second, palette.dark, palette.dark, palette.hull]);
    const face = random.next();
    if (face < 0.42) {
      const x = random.range(-0.36, 0.36) * p.w * W;
      const h = H * random.range(0.01, 0.055);
      b.box(size * random.range(0.4, 1.3), h, size * random.range(0.6, 2.4), { at: [x, top(z) + h * 0.4, z * L], color });
    } else if (face < 0.84) {
      const side = random.sign();
      const thick = W * random.range(0.006, 0.03);
      const yy = (p.y + random.pick([0.24, -0.25]) * p.h + random.range(-0.13, 0.13) * p.h) * H;
      b.box(thick, H * random.range(0.02, 0.09), size * random.range(0.8, 3.2), {
        at: [side * ((p.w * W * 0.99) / 2 + thick * 0.2), yy, z * L],
        color,
      });
    } else {
      const x = random.range(-0.36, 0.36) * p.w * W;
      const h = H * random.range(0.01, 0.05);
      b.box(size * random.range(0.5, 1.6), h, size * random.range(0.6, 2.2), {
        at: [x, (p.y - p.h * 0.48) * H - h * 0.4, z * L],
        color,
      });
    }
  }

  // 噴射口
  const engines: { at: [number, number, number]; radius: number }[] = [];
  const stern = at(0.47);
  const radius = Math.min(W * 0.085, H * 0.15);
  for (const [ex, ey] of [
    [-0.27, 0.1],
    [0.27, 0.1],
    [-0.27, -0.16],
    [0.27, -0.16],
    [0, -0.02],
  ] as const) {
    const r = ex === 0 ? radius * 1.25 : radius;
    const position: [number, number, number] = [ex * stern.w * W, (stern.y + ey) * H, 0.5 * L];
    b.tube(r * 1.12, r * 1.25, L * 0.05, 18, { at: [position[0], position[1], 0.48 * L], color: palette.dark });
    b.ring(r * 1.16, r * 0.14, 20, { at: [position[0], position[1], 0.505 * L], color: palette.second });
    b.tube(r * 0.92, r * 0.92, L * 0.004, 18, { at: [position[0], position[1], 0.505 * L], color: palette.glow, glow: 7 });
    engines.push({ at: position, radius: r });
  }
  return { geometry: b.build(), deck, engines, bridge };
}
