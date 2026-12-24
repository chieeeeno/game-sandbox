/**
 * 計算だけで作る模様。
 *
 * 画像ファイルを読み込まないので、通信なしで動き、権利の心配もない。
 * どの模様も上下左右がつながるように作ってあり、並べても継ぎ目が出ない。
 */
import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat, UnsignedByteType } from 'three';
import { clamp, fbm3, Random } from '../core/math';

/** 模様の中の長方形の区画。 */
interface PanelRect {
  /** 左端。 */
  readonly x: number;
  /** 上端。 */
  readonly y: number;
  /** 幅。 */
  readonly w: number;
  /** 高さ。 */
  readonly h: number;
}

/** 1 画素に書き込む値。省略した成分は変えない。 */
interface PanelInk {
  /** 明るさ（0〜1）。 */
  readonly tone?: number;
  /** 表面の粗さ（0〜1）。 */
  readonly rough?: number;
  /** 窓明かり（0〜1）。 */
  readonly light?: number;
  /** 高さ（0〜1）。 */
  readonly height?: number;
}

/**
 * 正方形を、大きさの不ぞろいな長方形に分割する。
 * @param size 正方形の一辺
 * @param random 乱数
 * @returns すき間なく並ぶ長方形
 */
export function splitPanels(size: number, random: Random): PanelRect[] {
  const grid = size / 64;
  const minimum = size / 16;
  const panels: PanelRect[] = [];
  const queue: PanelRect[] = [{ x: 0, y: 0, w: size, h: size }];
  while (queue.length > 0) {
    const rect = queue.pop() as PanelRect;
    const canX = rect.w >= minimum * 2;
    const canY = rect.h >= minimum * 2;
    const area = (rect.w * rect.h) / (size * size);
    if ((!canX && !canY) || (area < 0.035 && random.chance(0.4))) {
      panels.push(rect);
      continue;
    }
    const vertical = canX && (!canY || rect.w > rect.h * random.range(0.6, 1.5));
    const length = vertical ? rect.w : rect.h;
    const cut = clamp(Math.round((length * random.range(0.3, 0.7)) / grid) * grid, minimum, length - minimum);
    if (vertical) {
      queue.push({ x: rect.x, y: rect.y, w: cut, h: rect.h });
      queue.push({ x: rect.x + cut, y: rect.y, w: rect.w - cut, h: rect.h });
    } else {
      queue.push({ x: rect.x, y: rect.y, w: rect.w, h: cut });
      queue.push({ x: rect.x, y: rect.y + cut, w: rect.w, h: rect.h - cut });
    }
  }
  return panels;
}

/**
 * 宇宙船の装甲板の模様を作る。
 *
 * 赤に明るさ、緑に粗さ、青に窓明かり、不透明度に高さを入れる。
 * @param size 一辺の画素数（64 の倍数）
 * @param seed 乱数の種
 * @returns 画素の並び（RGBA）
 */
export function createPanelPixels(size: number, seed: number): Uint8Array {
  const random = new Random(seed);
  const pixels = new Uint8Array(size * size * 4);
  const unit = size / 512;

  /**
   * 長方形を塗る。
   * @param x 左端
   * @param y 上端
   * @param w 幅
   * @param h 高さ
   * @param ink 書き込む値
   */
  const fill = (x: number, y: number, w: number, h: number, ink: PanelInk): void => {
    const x0 = Math.max(0, Math.round(x));
    const y0 = Math.max(0, Math.round(y));
    const x1 = Math.min(size, Math.round(x + w));
    const y1 = Math.min(size, Math.round(y + h));
    for (let py = y0; py < y1; py++) {
      for (let px = x0; px < x1; px++) {
        const i = (py * size + px) * 4;
        if (ink.tone !== undefined) pixels[i] = clamp(ink.tone, 0, 1) * 255;
        if (ink.rough !== undefined) pixels[i + 1] = clamp(ink.rough, 0, 1) * 255;
        if (ink.light !== undefined) pixels[i + 2] = clamp(ink.light, 0, 1) * 255;
        if (ink.height !== undefined) pixels[i + 3] = clamp(ink.height, 0, 1) * 255;
      }
    }
  };

  /**
   * 長方形の縁に溝を彫る。
   * @param rect 対象の長方形
   * @param width 溝の幅
   * @param ink 溝の値
   */
  const groove = (rect: PanelRect, width: number, ink: PanelInk): void => {
    fill(rect.x, rect.y, rect.w, width, ink);
    fill(rect.x, rect.y, width, rect.h, ink);
  };

  for (const panel of splitPanels(size, random)) {
    const tone = random.pick([0.7, 0.77, 0.8, 0.8, 0.84, 0.9]) + random.range(-0.02, 0.02);
    const rough = random.range(0.36, 0.64);
    const height = random.range(0.5, 0.72);
    fill(panel.x, panel.y, panel.w, panel.h, { tone, rough, height, light: 0 });
    // 上と左の縁を明るく、下と右の縁を暗くして、厚みがあるように見せる
    fill(panel.x, panel.y + unit * 2, panel.w, unit, { tone: tone + 0.09 });
    fill(panel.x + unit * 2, panel.y, unit, panel.h, { tone: tone + 0.06 });
    fill(panel.x, panel.y + panel.h - unit, panel.w, unit, { tone: tone - 0.12 });
    groove(panel, unit * 2, { tone: 0.3, rough: 0.85, height: 0.08 });

    const inner = { x: panel.x + unit * 8, y: panel.y + unit * 8, w: panel.w - unit * 14, h: panel.h - unit * 14 };
    if (inner.w < unit * 16 || inner.h < unit * 16) continue;
    // 四隅のねじ
    for (const [cx, cy] of [
      [inner.x, inner.y],
      [inner.x + inner.w - unit * 2, inner.y],
      [inner.x, inner.y + inner.h - unit * 2],
      [inner.x + inner.w - unit * 2, inner.y + inner.h - unit * 2],
    ] as const) {
      fill(cx, cy, unit * 2, unit * 2, { tone: tone * 0.62, height: 0.3 });
    }

    const roll = random.next();
    if (roll < 0.24) {
      // 点検口
      const w = inner.w * random.range(0.35, 0.7);
      const h = inner.h * random.range(0.35, 0.7);
      const x = inner.x + (inner.w - w) * random.next();
      const y = inner.y + (inner.h - h) * random.next();
      fill(x, y, w, h, { tone: tone * random.range(0.72, 1.06), rough: rough + 0.12, height: height - 0.14 });
      groove({ x, y, w, h }, unit * 1.5, { tone: 0.36, height: 0.18 });
      groove({ x: x + w - unit * 1.5, y, w: unit * 1.5, h }, unit * 1.5, { tone: 0.36, height: 0.18 });
      fill(x, y + h - unit * 1.5, w, unit * 1.5, { tone: 0.36, height: 0.18 });
    } else if (roll < 0.4) {
      // 放熱口
      const count = Math.floor(inner.h / (unit * 7));
      const w = inner.w * random.range(0.5, 0.95);
      const x = inner.x + (inner.w - w) / 2;
      for (let i = 1; i < count; i++) {
        const y = inner.y + i * unit * 7;
        fill(x, y, w, unit * 3, { tone: 0.26, rough: 0.9, height: 0.12 });
        fill(x, y + unit * 3, w, unit, { tone: tone + 0.1 });
      }
    } else if (roll < 0.72) {
      // 窓の列
      const rows = random.int(1, Math.max(1, Math.min(4, Math.floor(inner.h / (unit * 16)))));
      for (let row = 0; row < rows; row++) {
        const y = inner.y + ((row + 0.5) * inner.h) / rows;
        const pitch = unit * random.pick([7, 9, 12]);
        for (let x = inner.x + unit * 4; x < inner.x + inner.w - unit * 5; x += pitch) {
          const lit = random.chance(0.62);
          fill(x, y, unit * 4, unit * 3, {
            tone: 0.2,
            rough: 0.2,
            height: height - 0.1,
            light: lit ? random.range(0.45, 1) : 0,
          });
        }
      }
    } else if (roll < 0.82) {
      // 配管
      const count = random.int(1, 3);
      for (let i = 0; i < count; i++) {
        const y = inner.y + inner.h * random.range(0.15, 0.85);
        fill(panel.x, y, panel.w, unit * 5, { tone: tone * 0.85, height: 0.86 });
        fill(panel.x, y + unit, panel.w, unit, { tone: tone + 0.14 });
        fill(panel.x, y + unit * 5, panel.w, unit * 2, { tone: tone * 0.55, height: 0.35 });
      }
    }
  }
  return pixels;
}

/**
 * 岩肌の模様を作る。
 *
 * 赤に明るさ、緑に高さ、青に鉱脈を入れる。
 * @param size 一辺の画素数
 * @param seed 乱数の種
 * @returns 画素の並び（RGBA）
 */
export function createRockPixels(size: number, seed: number): Uint8Array {
  const pixels = new Uint8Array(size * size * 4);
  const period = 6;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x / size) * period;
      const v = (y / size) * period;
      const base = fbm3(u, v, seed, 6, period);
      const ridge = 1 - Math.abs(fbm3(u, v, seed + 17, 4, period) * 2 - 1);
      const height = clamp(base * 0.75 + ridge * ridge * 0.35 - 0.1, 0, 1);
      const vein = clamp((ridge - 0.93) * 14, 0, 1) * clamp((base - 0.45) * 4, 0, 1);
      const i = (y * size + x) * 4;
      pixels[i] = clamp(0.5 + (base - 0.5) * 1.1 + (ridge - 0.7) * 0.25, 0, 1) * 255;
      pixels[i + 1] = height * 255;
      pixels[i + 2] = vein * 255;
      pixels[i + 3] = 255;
    }
  }
  return pixels;
}

/**
 * 煙や炎に使う雲の模様を作る。4 つの成分にそれぞれ違う模様を入れる。
 * @param size 一辺の画素数
 * @param seed 乱数の種
 * @returns 画素の並び（RGBA）
 */
export function createNoisePixels(size: number, seed: number): Uint8Array {
  const pixels = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const i = (y * size + x) * 4;
      // 中央に偏った値になるので、少し広げて濃淡をはっきりさせる
      const stretch = (value: number): number => clamp((value - 0.5) * 1.7 + 0.5, 0, 1) * 255;
      pixels[i] = stretch(fbm3(u * 4, v * 4, seed, 5, 4));
      pixels[i + 1] = stretch(fbm3(u * 8, v * 8, seed + 31, 4, 8));
      const ridge = 1 - Math.abs(fbm3(u * 5, v * 5, seed + 57, 4, 5) * 2 - 1);
      pixels[i + 2] = ridge ** 4 * 255;
      pixels[i + 3] = stretch(fbm3(u * 16, v * 16, seed + 83, 2, 16));
    }
  }
  return pixels;
}

/**
 * 画素の並びを、繰り返して貼れる模様に変換する。
 * @param pixels 画素の並び（RGBA）
 * @param size 一辺の画素数
 * @returns 描画に使える模様
 */
export function toTexture(pixels: Uint8Array, size: number): DataTexture {
  const texture = new DataTexture(new Uint8Array(pixels), size, size, RGBAFormat, UnsignedByteType);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

/** ゲーム全体で使い回す模様。 */
export interface SharedTextures {
  /** 装甲板。 */
  readonly panel: DataTexture;
  /** 岩肌。 */
  readonly rock: DataTexture;
  /** 雲。 */
  readonly noise: DataTexture;
}

/**
 * 使い回す模様をまとめて作る。
 * @param panelSize 装甲板の模様の大きさ
 * @returns 模様の一式
 */
export function createSharedTextures(panelSize: number): SharedTextures {
  return {
    panel: toTexture(createPanelPixels(panelSize, 20261223), panelSize),
    rock: toTexture(createRockPixels(256, 5), 256),
    noise: toTexture(createNoisePixels(256, 11), 256),
  };
}
