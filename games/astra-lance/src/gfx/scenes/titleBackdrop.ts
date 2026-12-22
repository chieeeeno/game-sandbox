/** タイトル画面の背景。輪のある惑星へ向かって飛ぶ自機を、斜め後ろから映す。 */
import { Euler, Quaternion, Vector3 } from 'three';
import { Rail } from '../../core/rail';
import { verticalFov } from '../../game/camera';
import { Player } from '../../game/player';
import { disposeTree } from '../dispose';
import type { Graphics } from '../graphics';
import { PlayerView } from '../playerView';
import { RockField, scatterRocks } from '../rocks';
import { ASTEROID_ATMOSPHERE } from './asteroidBelt';

/** 前へ流れて見える速さ。 */
const SPEED = 46;
/** 岩を並べる長さ。端まで来たら最初に戻す。 */
const LOOP = 5200;

/** タイトル画面の背景。 */
export class TitleBackdrop {
  /** 自機の表示。 */
  private readonly view: PlayerView;
  /** 自機。 */
  private readonly player = new Player();
  /** 周りの岩。 */
  private readonly rocks: RockField;
  /** 経過時間（秒）。 */
  private time = 0;
  /** 進んだ距離。 */
  private distance = 300;
  /** 見かけの速度。 */
  private readonly velocity = new Vector3(0, 0, -SPEED);

  /**
   * @param gfx 描画
   */
  constructor(private readonly gfx: Graphics) {
    gfx.setTheme(ASTEROID_ATMOSPHERE.sky, ASTEROID_ATMOSPHERE.lighting);
    const { grade } = ASTEROID_ATMOSPHERE;
    const post = gfx.post.settings;
    post.exposure = grade.exposure;
    post.saturation = grade.saturation;
    post.contrast = grade.contrast;
    post.bloom = grade.bloom;
    post.tint.setRGB(...grade.tint);
    post.radial = post.hurt = post.glitch = post.fade = 0;
    post.aberration = 0.005;
    gfx.dust.setColor(grade.dust);
    this.view = new PlayerView(gfx);
    const rail = new Rail([new Vector3(0, 0, 0), new Vector3(0, 0, -LOOP - 2400)]);
    this.rocks = new RockField(
      gfx.textures,
      scatterRocks(rail, {
        seed: 5,
        from: 0,
        to: LOOP + 2300,
        count: Math.round(260 * gfx.profile.density),
        clearance: 34,
        spread: 420,
        minRadius: 1.6,
        maxRadius: 24,
      }),
      0xa39483,
      gfx.profile.bump,
      gfx.profile.density,
    );
    gfx.scene.add(this.view.object, this.rocks.group);
  }

  /**
   * 1 フレーム分進める。
   * @param dt 経過秒数
   */
  update(dt: number): void {
    const { gfx, player } = this;
    this.time += dt;
    this.distance += SPEED * dt;
    if (this.distance > LOOP) this.distance -= LOOP - 300;
    const sway = Math.sin(this.time * 0.7);
    player.position.set(0, 0, -this.distance);
    const turn = new Quaternion().setFromEuler(new Euler(0.06 + sway * 0.03, -0.5, -0.24 + Math.sin(this.time * 0.45) * 0.1, 'YXZ'));
    player.quaternion.copy(turn);
    player.forward.set(0, 0, -1).applyQuaternion(turn);
    player.position.y += sway * 0.5;

    gfx.beams.begin();
    gfx.markers.begin();
    this.view.update(dt, player, 0, this.velocity);
    this.rocks.update(gfx.time, this.distance);
    const { camera } = gfx;
    // 左側に題字と選択肢を置くので、自機は画面の右寄りに映す
    camera.position.set(-6.2 + Math.sin(this.time * 0.16) * 1.1, 2.7 + Math.sin(this.time * 0.21) * 0.5, -this.distance + 14.5);
    camera.up.set(0, 1, 0);
    camera.lookAt(-4.6, 1.1, -this.distance - 40);
    camera.fov = verticalFov(camera.aspect) * 0.86;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    gfx.dust.update(camera.position, this.velocity, 0.6);
    gfx.focusShadow(player.position);
    gfx.update(dt);
  }

  /** 片付ける。 */
  dispose(): void {
    this.view.releaseTrails();
    this.gfx.scene.remove(this.view.object, this.rocks.group);
    this.rocks.dispose();
    disposeTree(this.view.object);
    this.gfx.clearEffects();
    this.gfx.beams.begin();
  }
}
