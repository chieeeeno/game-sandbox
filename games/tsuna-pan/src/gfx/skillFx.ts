/** 必殺スキルの、盤面での演出。 */
import { Container, Graphics } from 'pixi.js';
import type { Sprite } from 'pixi.js';
import type { BreadFace } from '../art/breads';
import { clamp, distance, easeOutBack, easeOutCubic, lerp, smoothstep } from '../core/math';
import type { Vec } from '../core/math';
import type { BoardShape } from '../game/board';
import type { BreadKind, SkillId } from '../game/breads';
import { breadKey } from './library';
import type { Particles } from './particles';
import type { TextureStore } from './textures';

/** 動いている演出 1 つ。終わったら false を返す。 */
type Act = (time: number, dt: number) => boolean;

const INK = 0x5b3a2e;

/** 道の、割合 t の位置と向き。 */
export function along(path: readonly Vec[], t: number): Vec & { readonly angle: number } {
  const lengths = path.slice(1).map((p, i) => distance(p, path[i]!));
  let left = clamp(t, 0, 1) * lengths.reduce((a, b) => a + b, 0);
  for (let i = 0; i < lengths.length; i++) {
    const [a, b, len] = [path[i]!, path[i + 1]!, lengths[i]!];
    if (left <= len || i === lengths.length - 1) {
      const k = len === 0 ? 0 : left / len;
      return { x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), angle: Math.atan2(b.y - a.y, b.x - a.x) };
    }
    left -= len;
  }
  return { ...(path[0] ?? { x: 0, y: 0 }), angle: 0 };
}

/** スキルの演出の係。座標は盤面の単位で、下が正の入れ物に描く。 */
export class SkillFx {
  readonly root = new Container();
  private readonly acts: { readonly run: Act; readonly node: Container; time: number }[] = [];

  /** @param quake 画面を揺らす */
  constructor(private readonly store: TextureStore, private readonly particles: Particles, private readonly quake: (strength: number) => void) {}

  /** 1 コマ進める。 */
  update(dt: number): void {
    for (let i = this.acts.length - 1; i >= 0; i--) {
      const act = this.acts[i]!;
      act.time += dt;
      if (act.run(act.time, dt)) continue;
      act.node.destroy({ children: true });
      this.acts.splice(i, 1);
    }
  }

  /** スキルに合った演出を始める。 */
  play(skill: SkillId, lead: BreadKind, path: readonly Vec[], shape: BoardShape): void {
    const center = path[0] ?? { x: 0, y: shape.height * 0.48 };
    switch (skill) {
      case 'punch':
        this.claw(center);
        break;
      case 'river':
        this.pour(path, 0x7a4327, 1.35, 0.55);
        break;
      case 'zigzag':
        this.pour(path, 0xe8412f, 0.5, 0.8);
        this.runner(lead, path, 0.8, 'run');
        break;
      case 'slide':
        this.pour(path, 0xbfe6ff, 1.15, 0.5);
        this.runner(lead, path, 0.5, 'slide');
        break;
      case 'hops':
        this.runner(lead, path, 0.13 * path.length, 'hop');
        break;
      case 'bite':
        this.bite(lead, shape);
        break;
      case 'roar':
        this.roar(lead, center);
        break;
      case 'freeze':
        this.rings(center, 0xb9b4ff, 4);
        break;
      case 'mix':
        this.rings(center, 0xffb3e6, 5);
        break;
      case 'convert':
        this.rings(center, 0xffffff, 3);
        break;
      case 'eggs':
      case 'giant':
        break;
    }
  }

  private add<T extends Container>(node: T, run: Act): T {
    this.root.addChild(node);
    this.acts.push({ run, node, time: 0 });
    return node;
  }

  private hero(kind: BreadKind, face: BreadFace, size: number): { readonly sprite: Sprite; readonly wear: (next: BreadFace) => void } {
    const sprite = this.store.sprite(breadKey(kind, face, true));
    let now = face;
    sprite.scale.set(sprite.scale.x * size);
    return {
      sprite,
      wear: (next) => {
        if (next === now) return;
        now = next;
        this.store.swap(sprite, breadKey(kind, next, true));
        sprite.scale.set(sprite.scale.x * size);
      },
    };
  }

  /** 大きなつめのあと。 */
  private claw(center: Vec): void {
    const node = new Container();
    const make = (tint: number, size: number): Sprite => {
      const sprite = this.store.sprite('particle/claw');
      sprite.tint = tint;
      sprite.scale.set(sprite.scale.x * size);
      node.addChild(sprite);
      return sprite;
    };
    make(INK, 5.6);
    make(0xffffff, 5.1);
    node.position.set(center.x, -center.y);
    this.quake(0.6);
    this.add(node, (t) => {
      node.scale.set(0.6 + easeOutBack(Math.min(1, t / 0.16)) * 0.4);
      node.alpha = clamp((0.62 - t) * 5, 0, 1);
      return t < 0.62;
    });
  }

  /** チョコやケチャップが、道に沿って流れる。 */
  private pour(path: readonly Vec[], color: number, width: number, seconds: number): void {
    const node = new Graphics();
    this.add(node, (t, dt) => {
      const head = clamp(t / seconds, 0, 1);
      const tail = clamp((t - seconds * 0.9) / 0.3, 0, 1);
      node.clear();
      if (tail >= 1) return false;
      const points = Array.from({ length: 25 }, (_, i) => along(path, lerp(tail, head, i / 24)));
      const draw = (w: number, tint: number, alpha: number, dy = 0): void => {
        points.forEach((p, i) => (i === 0 ? node.moveTo(p.x, -p.y + dy) : node.lineTo(p.x, -p.y + dy)));
        node.stroke({ width: w, color: tint, alpha, cap: 'round', join: 'round' });
      };
      draw(width + 0.14, INK, 0.9);
      draw(width, color, 1);
      draw(width * 0.16, 0xffffff, 0.5, -width * 0.24);
      const front = points.at(-1)!;
      if (head < 1 && Math.random() < dt * 60) this.particles.emit({ kind: 'dot', x: front.x, y: front.y, vx: (Math.random() - 0.5) * 7, vy: 2 + Math.random() * 5, gravity: 22, life: 0.5, size: [0.2, 0.08], tint: color });
      return true;
    });
  }

  /** 自分のパンが、道に沿って走る。 */
  private runner(kind: BreadKind, path: readonly Vec[], seconds: number, style: 'run' | 'slide' | 'hop'): void {
    const { sprite, wear } = this.hero(kind, style === 'hop' ? 'happy' : 'wow', style === 'hop' ? 1.5 : 1.8);
    const steps = path.length;
    this.add(sprite, (t) => {
      const k = t / seconds;
      if (style === 'hop') {
        const step = Math.min(steps - 1, Math.floor(k * steps));
        const within = clamp(k * steps - step, 0, 1);
        const [from, to] = [path[Math.max(0, step - 1)]!, path[step]!];
        const p = { x: lerp(from.x, to.x, within), y: lerp(from.y, to.y, within) + Math.sin(within * Math.PI) * 1.3 };
        sprite.position.set(p.x, -p.y);
      } else {
        const p = along(path, k);
        sprite.position.set(p.x, -p.y);
        sprite.rotation = style === 'slide' ? -p.angle : Math.sin(t * 40) * 0.12;
      }
      if (k > 0.9) wear('happy');
      sprite.alpha = clamp((1.25 - k) * 5, 0, 1);
      return k < 1.25;
    });
  }

  /** 大きなわにが、下からがぶっとかみつく。 */
  private bite(kind: BreadKind, { width }: BoardShape): void {
    const { sprite, wear } = this.hero(kind, 'happy', (width / 1.9));
    let bitten = false;
    this.add(sprite, (t) => {
      const rise = easeOutCubic(clamp(t / 0.16, 0, 1)) * (1 - smoothstep(clamp((t - 0.5) / 0.35, 0, 1)));
      sprite.position.set(0, lerp(width * 0.42, -width * 0.14, rise));
      if (t > 0.17 && !bitten) {
        bitten = true;
        wear('idle');
        this.quake(0.8);
      }
      return t < 0.9;
    });
  }

  /** 大きなライオンがほえる。 */
  private roar(kind: BreadKind, center: Vec): void {
    const { sprite } = this.hero(kind, 'happy', 4.6);
    const base = sprite.scale.x;
    sprite.position.set(center.x, -center.y);
    this.rings(center, 0xffd673, 4);
    this.quake(0.7);
    this.add(sprite, (t) => {
      sprite.scale.set(base * (easeOutBack(clamp(t / 0.2, 0, 1)) + Math.sin(t * 55) * 0.02));
      sprite.alpha = clamp((0.75 - t) * 4, 0, 1);
      return t < 0.75;
    });
  }

  /** 広がる輪。 */
  private rings(center: Vec, tint: number, count: number): void {
    const node = new Graphics();
    node.position.set(center.x, -center.y);
    this.add(node, (t) => {
      node.clear();
      for (let i = 0; i < count; i++) {
        const k = clamp((t - i * 0.12) / 0.6, 0, 1);
        if (k > 0 && k < 1) node.circle(0, 0, easeOutCubic(k) * 6.5).stroke({ width: 0.34 * (1 - k) + 0.05, color: tint, alpha: 1 - k });
      }
      return t < 0.6 + count * 0.12;
    });
  }
}
