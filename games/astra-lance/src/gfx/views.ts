/** 敵と品物の表示物を用意し、使い終わったものを使い回す。 */
import { Group, Mesh } from 'three';
import type { BufferGeometry, Object3D } from 'three';
import type { PickupKind } from '../game/director';
import { ENEMY_SPECS } from '../game/enemySpecs';
import type { EnemyKind } from '../game/enemySpecs';
import type { View, ViewFactory } from '../game/views';
import { HullMaterial } from './materials';
import { buildEnemy, buildPickup } from './ships';
import type { SharedTextures } from './textures';

/** 使い回せる表示物。 */
interface PooledView extends View {
  /** 使用中か。 */
  busy: boolean;
}

/** 敵と品物の表示物を用意する。 */
export class GameViews implements ViewFactory {
  /** すべての表示物を置く場所。 */
  readonly group = new Group();
  /** 形状の使い回し。 */
  private readonly geometries = new Map<string, BufferGeometry>();
  /** 表示物の使い回し。 */
  private readonly pools = new Map<string, PooledView[]>();

  /**
   * @param textures 使い回す模様
   * @param bump 細かい凹凸を付けるか
   */
  constructor(
    private readonly textures: SharedTextures,
    private readonly bump: boolean,
  ) {}

  /**
   * 形状を取り出す。なければ作る。
   * @param key 名前
   * @param build 作り方
   * @returns 形状
   */
  private geometry(key: string, build: () => BufferGeometry): BufferGeometry {
    let geometry = this.geometries.get(key);
    if (!geometry) {
      geometry = build();
      this.geometries.set(key, geometry);
    }
    return geometry;
  }

  /**
   * 使っていない表示物を取り出す。なければ作る。
   * @param key 名前
   * @param create 作り方
   * @returns 表示物
   */
  private take(key: string, create: () => { object: Object3D; head: Object3D | null; materials: HullMaterial[] }): View {
    let pool = this.pools.get(key);
    if (!pool) {
      pool = [];
      this.pools.set(key, pool);
    }
    let view = pool.find((v) => !v.busy);
    if (!view) {
      const { object, head, materials } = create();
      const created: PooledView = {
        object,
        head,
        busy: false,
        setFlash: (value) => {
          for (const material of materials) material.flash = value * 1.6;
        },
        release: () => {
          created.busy = false;
          object.visible = false;
        },
      };
      this.group.add(object);
      pool.push(created);
      view = created;
    }
    view.busy = true;
    view.setFlash(0);
    view.object.visible = true;
    return view;
  }

  /** @inheritdoc */
  enemy(kind: EnemyKind): View {
    return this.take(kind, () => {
      const material = new HullMaterial(this.textures, {
        tile: kind === 'gunship' ? 16 : 9,
        panel: 0.75,
        bump: this.bump && kind === 'gunship',
        rim: 0xff6a55,
        rimPower: 0.75,
        glow: 1.15,
      });
      const model = ENEMY_SPECS[kind].model;
      const mesh = new Mesh(this.geometry(model, () => buildEnemy(model)), material);
      mesh.castShadow = true;
      if (kind !== 'turret') return { object: mesh, head: null, materials: [material] };
      const object = new Group();
      const base = new Mesh(this.geometry('turretBase', () => buildEnemy('turretBase')), material);
      base.position.y = -2.2;
      object.add(base, mesh);
      return { object, head: mesh, materials: [material] };
    });
  }

  /** @inheritdoc */
  pickup(kind: PickupKind): View {
    return this.take(`pickup-${kind}`, () => {
      const material = new HullMaterial(this.textures, { panel: 0, bump: false });
      const mesh = new Mesh(this.geometry(`pickup-${kind}`, () => buildPickup(kind)), material);
      mesh.scale.setScalar(1.25);
      return { object: mesh, head: null, materials: [material] };
    });
  }

  /**
   * 初めて出すときに画面が止まらないよう、各種類を 1 つずつ先に作る。
   * @returns 作った表示物
   */
  prewarm(): Object3D[] {
    const views: View[] = (Object.keys(ENEMY_SPECS) as EnemyKind[]).map((kind) => this.enemy(kind));
    views.push(...(['repair', 'power', 'missile'] as const).map((kind) => this.pickup(kind)));
    return views.map((view) => {
      view.release();
      return view.object;
    });
  }
}
