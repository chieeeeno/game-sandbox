/**
 * 開発用：機体や天体の見た目を確かめる画面。
 *
 * 開発サーバーで `#viewer-player` のように開く。本番ビルドには含まれない。
 */
import { Group, Mesh, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { computeViewport } from '../core/viewport';
import { Graphics } from '../gfx/graphics';
import { HullMaterial } from '../gfx/materials';
import type { HullOptions } from '../gfx/materials';
import { buildEnemy, buildPickup, buildPlayerBody, buildPlayerWing, buildWarship, PLAYER_WING_ROOT } from '../gfx/ships';
import type { EnemyModelKind } from '../gfx/ships';

/**
 * 見た目の確認画面を始める。
 * @param canvas 描画先
 * @param name 見たいものの名前
 */
export function startViewer(canvas: HTMLCanvasElement, name: string): void {
  const gfx = new Graphics(canvas, 'ultra');
  gfx.resize(computeViewport(window.innerWidth, window.innerHeight, false), window.devicePixelRatio);
  gfx.setTheme(
    {
      nebula: {
        space: 0x05070d,
        gas: 0x0c3a4a,
        accent: 0x5a2a14,
        core: 0xffa860,
        density: 1,
        stars: 1,
        band: new Vector3(0.3, 1, 0.2),
        seed: 3,
        brightness: 1,
      },
      sunDirection: new Vector3(-0.6, 0.5, 0.45),
      sunColor: 0xfff0d8,
      sunSize: 0.4,
      planets: [],
    },
    { sun: 3.4, upper: 0x8fb4d8, lower: 0x6a4a34, ambient: 0.5, reflection: 1.1, fog: 0, fogDensity: 0 },
  );
  const holder = new Group();
  const show = (geometry: BufferGeometry, options: HullOptions = {}, x = 0, y = 0): Mesh => {
    const mesh = new Mesh(geometry, new HullMaterial(gfx.textures, options));
    mesh.position.set(x, y, 0);
    mesh.castShadow = mesh.receiveShadow = true;
    holder.add(mesh);
    return mesh;
  };
  let distance = 16;
  if (name === 'player') {
    show(buildPlayerBody(), { tile: 9, panel: 0.6 });
    for (const side of [1, -1]) {
      const wing = show(buildPlayerWing(), { tile: 9, panel: 0.6 });
      wing.scale.x = side;
      wing.position.set(PLAYER_WING_ROOT[0] * side, PLAYER_WING_ROOT[1], PLAYER_WING_ROOT[2]);
    }
  } else if (name === 'enemies') {
    const kinds: EnemyModelKind[] = ['drone', 'fighter', 'lancer', 'mine', 'gunship', 'turretHead'];
    kinds.forEach((kind, i) => show(buildEnemy(kind), { tile: 9, panel: 0.7, rim: 0xff5a4a, rimPower: 0.8 }, ((i % 3) - 1) * 14, (i < 3 ? 1 : -1) * 6));
    const base = show(buildEnemy('turretBase'), { tile: 6 }, 14, -6);
    base.position.y -= 2;
    distance = 34;
  } else if (name === 'pickups') {
    (['repair', 'power', 'missile'] as const).forEach((kind, i) => show(buildPickup(kind), {}, (i - 1) * 7));
  } else if (name === 'ally' || name === 'enemy' || name === 'flagship') {
    const flagship = name === 'flagship';
    const ship = buildWarship({
      faction: name === 'ally' ? 'ally' : 'enemy',
      length: flagship ? 420 : 220,
      width: flagship ? 120 : 56,
      height: flagship ? 84 : 40,
      seed: 7,
      detail: flagship ? 900 : 420,
      splitBow: flagship,
    });
    show(ship.geometry, { tile: 26, windows: 2.4, bump: true, windowColor: name === 'ally' ? 0xcfe8ff : 0xffb070 });
    distance = flagship ? 330 : 170;
  }
  gfx.scene.add(holder);
  const angle = Number(new URLSearchParams(window.location.search).get('a') ?? '0.7');
  const lift = Number(new URLSearchParams(window.location.search).get('e') ?? '0.35');
  const frame = (): void => {
    gfx.update(1 / 60);
    gfx.camera.position.set(Math.sin(angle) * Math.cos(lift), Math.sin(lift), Math.cos(angle) * Math.cos(lift)).multiplyScalar(distance);
    gfx.camera.lookAt(0, 0, 0);
    gfx.focusShadow(new Vector3());
    gfx.beams.begin();
    gfx.render();
    requestAnimationFrame(frame);
  };
  frame();
  document.body.dataset.ready = '1';
}
