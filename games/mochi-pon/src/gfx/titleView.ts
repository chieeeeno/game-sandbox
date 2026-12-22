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

/** 並び順。 */
export const CAST: readonly MochiKind[] = ['yomogi', 'sakura', 'shiro', 'kurumi', 'yaki', 'anko'];

/** 並ぶ位置（メートル）。横に持ったスマホでは、まんなかのボタンをよけて左右に分かれる。 */
const LINEUP = { together: [-3.05, -1.85, -0.62, 0.6, 1.8, 3.02], apart: [-5.5, -4.25, -3.05, 3, 4.25, 5.6] } as const;

/** これより低い画面では、ボタンの下に並ぶ場所がない。 */
const SHORT_SCREEN = 480;

interface Dancer {
  readonly view: MochiView;
  readonly kind: MochiKind;
  x: number;
  time: number;
  landed: boolean;
}

/** 題名とステージ選択の背景。 */
export class TitleView {
  readonly root = new Container();
  private readonly backdrop: Backdrop;
  private readonly world = new Container();
  private readonly dancers: Dancer[];
  private readonly peeker: TanukiView | null;
  private time = 0;

  /** @param withCast もちうさたちを並べるか。ステージ選択では景色だけにする */
  constructor(store: TextureStore, worldId: WorldId, withCast: boolean, wardrobe: Wardrobe = PLAIN) {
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
    this.dancers = withCast ? CAST.map((kind, i) => {
      const view = new MochiView(store, kind, MOCHI[kind].radius, wardrobe(kind));
      this.world.addChild(view.root);
      return { view, kind, x: 0, time: -i * 0.22, landed: true };
    }) : [];
    this.root.addChild(this.backdrop.back, this.world, this.backdrop.front);
  }

  /** 1 コマ進める。 */
  update(viewport: Viewport, dt: number): void {
    this.time += dt;
    const portrait = isPortrait(viewport);
    const scale = portrait ? viewport.width / 7.7 : Math.min(viewport.width / 13, viewport.height / 7.6);
    const groundY = viewport.height * (this.dancers.length > 0 ? (portrait ? 0.86 : 0.84) : 0.93);
    // 景色だけのときは、ゆっくり横へ流す
    const drift = this.dancers.length > 0 ? 0 : Math.sin(this.time * 0.05) * 3;
    const view: View = { x: drift, y: (groundY - viewport.height / 2) / scale, scale };
    this.world.scale.set(scale);
    this.world.position.set(viewport.width / 2 - drift * scale, groundY);
    this.backdrop.update(view, view, viewport, dt);

    const lineup = viewport.height < SHORT_SCREEN ? LINEUP.apart : LINEUP.together;
    this.dancers.forEach((dancer, i) => {
      dancer.x = lineup[i] ?? 0;
      this.dance(dancer, dt);
    });
    if (this.peeker) {
      // ときどき地面の下から顔を出す
      const cycle = (this.time % 7) / 7;
      const up = Math.max(0, Math.sin(Math.min(1, Math.max(0, (cycle - 0.45) * 2.6)) * Math.PI));
      this.peeker.root.position.set(portrait ? -2 : viewport.height < SHORT_SCREEN ? 7.1 : 4.8, TANUKI.mame.radius * (1.7 - up * 2.3));
      this.peeker.update(dt, 0, 1, false);
    }
  }

  /** 触れた所にいるもちうさを、ぷにっとつぶす。 */
  poke(x: number, y: number): boolean {
    for (const { view, kind } of this.dancers) {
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
    dancer.view.root.position.set(dancer.x, -radius * 0.9 - height);
    dancer.view.update(dt, { ...RESTING, face: jumping ? 'happy' : 'idle' });
  }
}
