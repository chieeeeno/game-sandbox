/** パチンコの表示。ゴムの伸びと、放したあとの震えを描く。 */
import { Container, Graphics } from 'pixi.js';
import type { Sprite } from 'pixi.js';
import { SLING_ART } from '../art/props';
import { clamp, length, lerp, Spring } from '../core/math';
import type { Vec } from '../core/math';
import { SLING } from '../game/balance';
import type { TextureStore } from './textures';

/** パチンコの表示。もちうさを、奥の枝と手前の枝の間にはさんで置く。 */
export class SlingView {
  /** もちうさの奥に描く物。 */
  readonly back = new Container();
  /** もちうさの手前に描く物。 */
  readonly front = new Container();
  private readonly backBand = new Graphics();
  private readonly frontBand = new Graphics();
  private readonly branches: Sprite[];
  private readonly wobble = new Spring(0, 900, 9);
  private readonly sway = new Spring(0, 320, 9);

  constructor(store: TextureStore) {
    const [backBranch, frontBranch] = [store.sprite('sling/back'), store.sprite('sling/front')];
    this.branches = [backBranch, frontBranch];
    this.back.addChild(backBranch, this.backBand);
    this.front.addChild(this.frontBand, frontBranch);
  }

  /** 放した。ゴムと枝が震える。 */
  release(power: number): void {
    this.wobble.kick(power * 26);
    this.sway.kick(power * 1.6);
  }

  /**
   * 1 コマ進める。
   * @param held 乗っているもちうさの、中心と半径。いなければ null
   */
  update(dt: number, held: { readonly center: Vec; readonly radius: number } | null): void {
    const sway = this.sway.step(0, dt);
    for (const branch of this.branches) branch.rotation = sway * 0.05;
    const wobble = this.wobble.step(0, dt);
    const pocket = held ? grip(held.center, held.radius) : { x: SLING.x + wobble, y: SLING.y - 0.12 };
    // 引くほどゴムは細くなる
    const thickness = held ? 0.2 / (1 + length({ x: held.center.x - SLING.x, y: held.center.y - SLING.y }) * 0.28) : 0.17;
    strap(this.backBand, SLING_ART.back, pocket, thickness, '#b5383a');
    strap(this.frontBand, SLING_ART.front, pocket, thickness, '#e8505b');
  }
}

/** ゴムがもちうさを支える点。引いた向きの奥の、顔が隠れない低めの所。 */
function grip(center: Vec, radius: number): Vec {
  const angle = Math.atan2(center.y - SLING.y, center.x - SLING.x);
  // 引いていないときは真下から支え、引くほど背中側へ回りこむ
  const amount = clamp((length({ x: center.x - SLING.x, y: center.y - SLING.y }) - 0.3) / 0.7, 0, 1);
  const down = -Math.PI / 2;
  const back = angle > 0 ? angle - Math.PI * 2 : angle;
  const at = lerp(down, back + 0.62, amount);
  return { x: center.x + Math.cos(at) * radius * 0.86, y: center.y + Math.sin(at) * radius * 0.86 };
}

function strap(g: Graphics, from: Vec, to: Vec, width: number, color: string): void {
  g.clear();
  for (const [w, c] of [[width + 0.09, '#5b3a2e'], [width, color]] as const) {
    g.moveTo(from.x, -from.y).lineTo(to.x, -to.y).stroke({ width: w, color: c, cap: 'round' });
  }
}
