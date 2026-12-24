/** 1 つの世界の見た目を表す型。世界ごとのファイルが、この形でそろえて書いてある。 */
import type { ParticleKind } from '../effects';
import type { Art } from '../svg';

/** 奥行きの順番。 */
export type Depth = 'far' | 'middle' | 'near';

/** 空の色。[上からの割合, 色] を順に並べる。 */
export type Sky = readonly (readonly [number, string])[];

/** 地面と石垣の色。 */
export interface Soil {
  /** 上に積もる草や雪。 */
  readonly cap: string;
  readonly capLight: string;
  readonly capInk: string;
  /** 土。 */
  readonly soil: string;
  readonly soilDark: string;
  readonly pebble: string;
  /** 石垣。 */
  readonly rock: readonly string[];
  readonly rockInk: string;
  /** 石垣や棚の描き方。省略すると、石を積んだ石垣と木の棚。 */
  readonly build?: 'cloud' | 'moon';
}

/** 舞っている物。 */
export interface Weather {
  readonly kind: ParticleKind;
  readonly count: number;
  /** いちばん小さいものと大きいものの、画面での大きさ（ピクセル）。 */
  readonly size: readonly [number, number];
  /** 動き方。 */
  readonly move:
    /** ひらひらと舞い落ちる。 */
    | 'flutter'
    /** しんしんと降る。 */
    | 'snow'
    /** ゆっくり上っていく。 */
    | 'rise'
    /** 地面の近くを漂い、ついたり消えたりする。 */
    | 'hover'
    /** 空のあちこちで、きらきらとまたたく。 */
    | 'twinkle';
  /** 色。1 つずつ順に使う。省略すると、絵の色のまま。 */
  readonly tints?: readonly number[];
  /** 光を重ねるように明るくする。 */
  readonly glow?: boolean;
}

/** 1 つの世界の見た目。 */
export interface WorldLook {
  readonly sky: Sky;
  /** 夜空の星の数。 */
  readonly stars: number;
  /** 太陽や月。 */
  readonly celestial: () => Art;
  /** 空を流れる物。3 種類ある。 */
  readonly cloud: (variant: number) => Art;
  /** 雲の濃さ。 */
  readonly cloudAlpha?: number;
  /** 景色。中身だけの SVG で、原点は左端の地平線。左右がつながる。 */
  readonly scenery: Readonly<Record<Depth, () => string>>;
  readonly soil: Soil;
  /** 積み木の手前に重ねる飾り。DECOR_VARIANTS 種類あり、最後の 1 つは目を引く物。 */
  readonly decor: (variant: number) => string;
  readonly weather: Weather;
}
