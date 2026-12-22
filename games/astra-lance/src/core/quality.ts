/**
 * 画質の段階と、処理の重さに応じた自動調整。
 *
 * 端末の性能はまちまちなので、最初に大まかな段階を選び、
 * 遊んでいる間は 1 フレームの時間を見ながら解像度を細かく上下させる。
 */
import { clamp } from './math';

/** 画質の段階。 */
export type QualityTier = 'low' | 'medium' | 'high' | 'ultra';

/** 画質の段階ごとの具体的な設定。 */
export interface QualityProfile {
  /** 画面の画素密度の上限。 */
  readonly pixelRatio: number;
  /** 輪郭をなめらかにするための標本数（0 なら無効）。 */
  readonly samples: number;
  /** 光のにじみを作る段数。 */
  readonly bloomLevels: number;
  /** 同時に出せる粒子の数。 */
  readonly particles: number;
  /** 小惑星や飾りの量（1 が標準）。 */
  readonly density: number;
  /** 影を描くか。 */
  readonly shadows: boolean;
  /** 装甲や岩の細かい凹凸を描くか。 */
  readonly bump: boolean;
  /** 星雲の背景の 1 面の大きさ。 */
  readonly cubeSize: number;
  /** 惑星の模様の横幅。 */
  readonly planetSize: number;
  /** 流れる塵の数。 */
  readonly dust: number;
  /** 装甲の模様の大きさ。 */
  readonly textureSize: number;
}

/** 段階を軽い順に並べたもの。 */
export const QUALITY_ORDER: readonly QualityTier[] = ['low', 'medium', 'high', 'ultra'];

/** 段階ごとの設定表。 */
export const QUALITY_PROFILES: Readonly<Record<QualityTier, QualityProfile>> = {
  low: {
    pixelRatio: 1.25,
    samples: 0,
    bloomLevels: 4,
    particles: 1400,
    density: 0.45,
    shadows: false,
    bump: false,
    cubeSize: 512,
    planetSize: 1024,
    dust: 140,
    textureSize: 512,
  },
  medium: {
    pixelRatio: 2,
    samples: 2,
    bloomLevels: 5,
    particles: 2600,
    density: 0.7,
    shadows: false,
    bump: true,
    cubeSize: 768,
    planetSize: 1536,
    dust: 240,
    textureSize: 512,
  },
  high: {
    pixelRatio: 2,
    samples: 4,
    bloomLevels: 6,
    particles: 5200,
    density: 1,
    shadows: true,
    bump: true,
    cubeSize: 1024,
    planetSize: 2048,
    dust: 420,
    textureSize: 1024,
  },
  ultra: {
    pixelRatio: 2,
    samples: 4,
    bloomLevels: 6,
    particles: 8000,
    density: 1.25,
    shadows: true,
    bump: true,
    cubeSize: 1536,
    planetSize: 4096,
    dust: 600,
    textureSize: 1024,
  },
};

/** 段階を選ぶ手がかりになる端末の情報。 */
export interface DeviceInfo {
  /** スマホやタブレットか。 */
  readonly mobile: boolean;
  /** CPU のコア数（不明なら 0）。 */
  readonly cores: number;
  /** GPU の名前（不明なら空文字）。 */
  readonly gpu: string;
}

/**
 * 端末の情報から、最初に使う画質の段階を選ぶ。
 * @param device 端末の情報
 * @returns 画質の段階
 */
export function detectInitialTier(device: DeviceInfo): QualityTier {
  const gpu = device.gpu.toLowerCase();
  if (/swiftshader|llvmpipe|software|basic render/.test(gpu)) return 'low';
  if (device.mobile) return device.cores > 0 && device.cores < 6 && !gpu.includes('apple') ? 'low' : 'medium';
  if (/intel.*(uhd|hd graphics)|mali|adreno/.test(gpu)) return 'medium';
  if (/apple m\d|rtx|radeon rx/.test(gpu)) return 'ultra';
  return 'high';
}

/**
 * 1 段階軽い画質を返す。
 * @param tier 現在の段階
 * @returns 1 段階軽い段階。これ以上軽くできないときは null
 */
export function lowerTier(tier: QualityTier): QualityTier | null {
  const index = QUALITY_ORDER.indexOf(tier);
  return index > 0 ? (QUALITY_ORDER[index - 1] as QualityTier) : null;
}

/** 解像度の自動調整が出す指示。 */
export type ResolutionAdvice =
  /** 解像度の倍率を変える。 */
  | { readonly kind: 'scale'; readonly scale: number }
  /** 解像度だけでは足りないので、画質の段階を下げる。 */
  | { readonly kind: 'degrade' };

/**
 * フレームの時間を見て、解像度の倍率を上げ下げする。
 *
 * 重いときはすぐ下げ、軽いときはゆっくり上げる。
 * 上げた直後にまた重くなったら、次に上げるまでの待ち時間を延ばして、行き来を防ぐ。
 *
 * スマホの省電力モードなどで、もともと 1 秒 30 回に制限されていることもある。
 * 下げても速くならないときは画質のせいではないと判断し、元の解像度に戻す。
 */
export class ResolutionController {
  /** 現在の倍率。 */
  scale = 1;
  /** 集計中のフレーム時間の合計（ミリ秒）。 */
  private total = 0;
  /** 集計中のフレーム数。 */
  private frames = 0;
  /** 快適な状態が続いた集計区間の数。 */
  private calm = 0;
  /** 最低倍率でも重かった集計区間の数。 */
  private struggling = 0;
  /** 倍率を上げるまでに必要な、快適な区間の数。 */
  private patience = 5;
  /** 直前の変更が「上げる」だったか。 */
  private justRaised = false;
  /** 直前に下げたときの平均時間（ミリ秒）。 */
  private lastSlow = 0;
  /** 下げても速くならなかった回数。 */
  private futile = 0;

  /**
   * @param targetMs 目標とする 1 フレームの時間（ミリ秒）
   * @param minScale 倍率の下限
   * @param windowSize 何フレームごとに判断するか
   */
  constructor(
    private targetMs = 1000 / 60,
    private readonly minScale = 0.55,
    private readonly windowSize = 40,
  ) {}

  /**
   * 1 フレーム分の時間を記録し、必要なら指示を返す。
   * @param frameMs 直前のフレームにかかった時間（ミリ秒）
   * @returns 指示。何もしなくてよいときは null
   */
  push(frameMs: number): ResolutionAdvice | null {
    // タブの切り替えなどで生じた極端な値は無視する
    if (frameMs <= 0 || frameMs > 250) return null;
    this.total += frameMs;
    this.frames++;
    if (this.frames < this.windowSize) return null;
    const average = this.total / this.frames;
    this.total = 0;
    this.frames = 0;
    return this.judge(average);
  }

  /** 倍率と記録を初期状態に戻す。画質の段階を変えた直後に使う。 */
  reset(): void {
    this.scale = 1;
    this.total = 0;
    this.frames = 0;
    this.calm = 0;
    this.struggling = 0;
    this.justRaised = false;
    this.lastSlow = 0;
    this.futile = 0;
  }

  /**
   * 1 区間の平均時間から次の動きを決める。
   * @param average 平均フレーム時間（ミリ秒）
   * @returns 指示。何もしなくてよいときは null
   */
  private judge(average: number): ResolutionAdvice | null {
    if (average > this.targetMs * 1.22) {
      this.calm = 0;
      this.futile = this.lastSlow > 0 && average > this.lastSlow * 0.94 ? this.futile + 1 : 0;
      this.lastSlow = average;
      if (this.futile >= 2 && average < 36) {
        this.targetMs = average;
        this.reset();
        return { kind: 'scale', scale: 1 };
      }
      if (this.justRaised) this.patience = Math.min(40, this.patience * 2);
      this.justRaised = false;
      if (this.scale <= this.minScale + 1e-6) {
        this.struggling++;
        if (this.struggling < 4) return null;
        this.struggling = 0;
        return { kind: 'degrade' };
      }
      // 大きく遅れているほど、一度に大きく下げる
      const drop = average > this.targetMs * 1.8 ? 0.2 : 0.1;
      this.scale = clamp(this.scale - drop, this.minScale, 1);
      return { kind: 'scale', scale: this.scale };
    }
    this.struggling = 0;
    if (average > this.targetMs * 1.08 || this.scale >= 1) {
      this.calm = 0;
      return null;
    }
    this.calm++;
    if (this.calm < this.patience) return null;
    this.calm = 0;
    this.justRaised = true;
    this.scale = clamp(this.scale + 0.1, this.minScale, 1);
    return { kind: 'scale', scale: this.scale };
  }
}
