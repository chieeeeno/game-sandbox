/** 題名とステージ選択の背景。もちうさたちが並んで跳ねる。 */
import { Container } from 'pixi.js';
import { GROUND_DEPTH, GROUND_TILE } from '../art/terrain';
import { MOCHI } from '../game/mochi';
import type { MochiKind } from '../game/mochi';
import { TANUKI } from '../game/tanuki';
import type { WorldId } from '../game/stages/types';
import { Backdrop } from './backdrop';
import { isPortrait } from './camera';
import type { View, Viewport } from './camera';
import { MochiView, RESTING, TanukiView } from './characterViews';
import { PLAIN } from './library';
import type { Wardrobe } from './library';
import type { TextureStore } from './textures';

/** 前に並ぶ順番。 */
export const CAST: readonly MochiKind[] = ['yomogi', 'sakura', 'shiro', 'kurumi', 'yaki', 'anko'];

/** あとから仲間になる子たち。出会うと、後ろの列に加わる。 */
export const NEWCOMERS: readonly MochiKind[] = ['kabo', 'warabi', 'mitarashi', 'kashiwa'];

/** 並ぶ位置（メートル）。横に持ったスマホでは、まんなかのボタンをよけて左右に分かれる。 */
const LINEUP = { together: [-3.05, -1.85, -0.62, 0.6, 1.8, 3.02], apart: [-5.5, -4.25, -3.05, 3, 4.25, 5.6] } as const;

/**
 * あとから仲間になった子の並び方。縦長の画面では、前の列の間から顔を出すように、少し高い所に立つ。
 * 横長の画面では前の列の両はしに加わり、背の低い画面ではボタンをよけて左右の後ろに立つ。
 */
const BACK_ROW = { gap: 1.22, height: 0.6, sides: [-4.3, 4.35, -5.5, 5.6], apart: [-4.9, 4.9, -3.65, 3.65], apartHeight: 0.78 } as const;

/** これより低い画面では、ボタンの下に並ぶ場所がない。 */
const SHORT_SCREEN = 480;

interface Dancer {
  readonly view: MochiView;
  readonly kind: MochiKind;
  x: number;
  /** 立っている高さ。 */
  floor: number;
  time: number;
  landed: boolean;
}

/** 題名とステージ選択の背景。 */
export class TitleView {
  readonly root = new Container();
  private readonly backdrop: Backdrop;
  private readonly world = new Container();
  private readonly dancers: Dancer[];
  private readonly backRow: Dancer[];
  private readonly peeker: TanukiView | null;
  private time = 0;

  /**
   * @param withCast もちうさたちを並べるか。ステージ選択では景色だけにする
   * @param friends 後ろの列に加わる、あとから仲間になった子たち
   */
  constructor(store: TextureStore, worldId: WorldId, withCast: boolean, wardrobe: Wardrobe = PLAIN, friends: readonly MochiKind[] = []) {
    this.backdrop = new Backdrop(store, worldId);
    for (let x = -40; x < 40; x += GROUND_TILE) {
      for (const [key, y] of [[`deep/${worldId}`, GROUND_DEPTH], [`ground/${worldId}`, 0]] as const) {
        const tile = store.sprite(key);
        tile.position.set(x, y);
        this.world.addChild(tile);
      }
    }
    this.peeker = withCast ? new TanukiView(store, 'mame') : null;
    if (this.peeker) this.world.addChildAt(this.peeker.root, 0);
    const line = (kinds: readonly MochiKind[], delay: number): Dancer[] => (withCast ? kinds : []).map((kind, i) => {
      const view = new MochiView(store, kind, MOCHI[kind].radius, wardrobe(kind));
      this.world.addChild(view.root);
      return { view, kind, x: 0, floor: 0, time: delay - i * 0.22, landed: true };
    });
    this.backRow = line(friends, -1.1);
    this.dancers = line(CAST, 0);
    this.root.addChild(this.backdrop.back, this.world, this.backdrop.front);
  }

  /** 1 コマ進める。 */
  update(viewport: Viewport, dt: number): void {
    this.time += dt;
    const portrait = isPortrait(viewport);
    const scale = portrait ? viewport.width / 7.7 : Math.min(viewport.width / 13, viewport.height / 7.6);
    // 2 列に並ぶときは、上のボタンに重ならないように、少し下げる
    const crowded = this.backRow.length > 0;
    const groundY = viewport.height * (this.dancers.length > 0 ? (portrait ? (crowded ? 0.895 : 0.86) : 0.84) : 0.93);
    // 景色だけのときは、ゆっくり横へ流す
    const drift = this.dancers.length > 0 ? 0 : Math.sin(this.time * 0.05) * 3;
    const view: View = { x: drift, y: (groundY - viewport.height / 2) / scale, scale };
    this.world.scale.set(scale);
    this.world.position.set(viewport.width / 2 - drift * scale, groundY);
    this.backdrop.update(view, view, viewport, dt);

    const isShort = viewport.height < SHORT_SCREEN;
    const lineup = isShort ? LINEUP.apart : LINEUP.together;
    this.dancers.forEach((dancer, i) => {
      dancer.x = lineup[i] ?? 0;
      this.dance(dancer, dt);
    });
    this.backRow.forEach((dancer, i, { length }) => {
      dancer.x = isShort ? BACK_ROW.apart[i]! : portrait ? (i - (length - 1) / 2) * BACK_ROW.gap : BACK_ROW.sides[i]!;
      dancer.floor = isShort ? BACK_ROW.apartHeight : portrait ? BACK_ROW.height : 0;
      this.dance(dancer, dt);
    });
    if (this.peeker) {
      // ときどき地面の下から顔を出す
      const cycle = (this.time % 7) / 7;
      const up = Math.max(0, Math.sin(Math.min(1, Math.max(0, (cycle - 0.45) * 2.6)) * Math.PI));
      this.peeker.root.position.set(portrait ? -2 : isShort ? 7.1 : crowded ? 3.7 : 4.8, TANUKI.mame.radius * (1.7 - up * 2.3));
      this.peeker.update(dt, 0, 1, false);
    }
  }

  /** 触れた所にいるもちうさを、ぷにっとつぶす。 */
  poke(x: number, y: number): boolean {
    for (const { view, kind } of [...this.dancers, ...this.backRow]) {
      const p = view.root.getGlobalPosition();
      if (Math.hypot(p.x - x, p.y - y) > MOCHI[kind].radius * this.world.scale.x * 1.25) continue;
      view.bump(1, Math.PI / 2);
      view.show(Math.random() < 0.3 ? 'ouch' : 'happy', 0.9);
      return true;
    }
    return false;
  }

  /** 片づける。 */
  destroy(): void {
    this.backdrop.destroy();
    this.root.destroy({ children: true });
  }

  /** 順番に、ぴょんと跳ねる。 */
  private dance(dancer: Dancer, dt: number): void {
    dancer.time += dt;
    const beat = 2.4;
    const t = ((dancer.time % beat) + beat) % beat;
    const jumping = t < 0.5;
    const height = jumping ? Math.sin((t / 0.5) * Math.PI) * 0.8 : 0;
    if (jumping) dancer.landed = false;
    else if (!dancer.landed) {
      dancer.landed = true;
      dancer.view.bump(0.5, Math.PI / 2);
    }
    const radius = MOCHI[dancer.kind].radius;
    dancer.view.root.position.set(dancer.x, -radius * 0.9 - height - dancer.floor);
    dancer.view.update(dt, { ...RESTING, face: jumping ? 'happy' : 'idle' });
  }
}
