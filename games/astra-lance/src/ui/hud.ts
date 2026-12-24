/** 飛行中の計器表示。値が変わった部分だけを書き換えて、負荷を抑える。 */
import type { ControlScheme } from '../core/input';
import { clamp } from '../core/math';
import type { HudModel } from '../game/hudModel';
import { SPEAKERS } from '../game/radio';
import type { Speaker } from '../game/radio';
import { find, formatNumber, h } from './dom';
import { hintText } from './hints';
import { portraitSvg } from './portraits';

/** 計器の骨組み。 */
const TEMPLATE = `
  <section class="gauges" aria-hidden="true">
    <div class="gauge hp"><span class="label">装甲</span><div class="bar"><i></i><b></b></div><span class="value"></span></div>
    <div class="gauge energy"><span class="label">推力</span><div class="bar"><i></i></div></div>
    <div class="arms"><span class="gun"></span><span class="pods"></span></div>
  </section>
  <section class="route" aria-hidden="true"><div class="rail"><i></i></div></section>
  <section class="boss" aria-hidden="true"><p><small></small><strong></strong></p><div class="bar"><b></b><i></i></div></section>
  <section class="score" aria-hidden="true"><strong></strong><p class="chain"><span></span><i></i></p></section>
  <div class="alert" aria-hidden="true"></div>
  <div class="toast" role="status"></div>
  <div class="pops" aria-hidden="true"></div>
  <div class="hint" role="status"></div>
  <section class="radio" aria-live="polite"><figure></figure><div><p class="who"><strong></strong><small></small></p><p class="text"></p></div></section>
`;

/** 浮かぶ得点を同時に出せる数。 */
const POPUPS = 8;

/** 計器表示。 */
export class Hud {
  /** 直前に書き込んだ値。変わったときだけ書き換えるために使う。 */
  private readonly written = new Map<string, string | number | boolean>();
  /** 浮かぶ得点の部品。 */
  private readonly popups: HTMLElement[];
  /** 次に使う浮かぶ得点の番号。 */
  private popupCursor = 0;
  /** 直前に出した知らせの番号。 */
  private toastId = 0;
  /** 直前に出した得点の番号。 */
  private popupId = 0;
  /** 短い知らせを消すまでの時間（秒）。 */
  private toastTime = 0;
  /** 遅れて減る耐久力の表示。 */
  private hpGhost = 1;
  /** 遅れて減るボスの耐久力の表示。 */
  private bossGhost = 1;

  /**
   * @param root 計器を置く場所
   * @param banner 大きな知らせを置く場所
   */
  constructor(
    private readonly root: HTMLElement,
    private readonly banner: HTMLElement,
  ) {
    root.innerHTML = TEMPLATE;
    const pops = find(root, '.pops');
    this.popups = Array.from({ length: POPUPS }, () => {
      const element = h('span');
      pops.append(element);
      return element;
    });
  }

  /**
   * 値が変わったときだけ書き換える。
   * @param key 値の名前
   * @param value 新しい値
   * @param write 書き換える処理
   */
  private set<T extends string | number | boolean>(key: string, value: T, write: (value: T) => void): void {
    if (this.written.get(key) === value) return;
    this.written.set(key, value);
    write(value);
  }

  /**
   * 棒の長さを変える。
   * @param key 値の名前
   * @param selector 棒の場所
   * @param ratio 割合
   */
  private bar(key: string, selector: string, ratio: number): void {
    this.set(key, Math.round(clamp(ratio, 0, 1) * 400) / 400, (value) => {
      find(this.root, selector).style.transform = `scaleX(${value})`;
    });
  }

  /**
   * 表示を最新の値に合わせる。
   * @param dt 経過秒数
   * @param model 表示する値
   * @param scheme 使っている操作の機器
   */
  update(dt: number, model: HudModel, scheme: ControlScheme): void {
    const { root } = this;
    this.set('visible', model.visible, (v) => root.classList.toggle('on', v));

    this.bar('hp', '.hp i', model.hp);
    this.hpGhost = Math.max(model.hp, this.hpGhost - dt * 0.35);
    this.bar('hpGhost', '.hp b', this.hpGhost);
    this.set('hpText', Math.ceil(model.hp * 100), (v) => (find(root, '.hp .value').textContent = String(v)));
    this.set('hpLow', model.hp < 0.3, (v) => find(root, '.hp').classList.toggle('low', v));
    this.bar('energy', '.energy i', model.energy);
    this.set('overheat', model.overheated, (v) => find(root, '.energy').classList.toggle('low', v));
    this.updateArms(model);

    this.set('score', model.score, (v) => (find(root, '.score strong').textContent = formatNumber(v)));
    this.set('chain', model.chain >= 2 ? `${model.chain} 連続　×${model.multiplier}` : '', (v) => {
      find(root, '.chain span').textContent = v;
      find(root, '.chain').classList.toggle('on', v !== '');
    });
    this.bar('chainTime', '.chain i', model.chainRatio);

    this.set('route', model.progress !== null, (v) => find(root, '.route').classList.toggle('on', v));
    if (model.progress !== null) this.bar('progress', '.route i', model.progress);
    this.updateBoss(dt, model);
    this.updateMessages(dt, model, scheme);
  }

  /**
   * 機銃の段階とミサイルの残りを表示する。
   * @param model 表示する値
   */
  private updateArms(model: HudModel): void {
    this.set('gun', model.gunLevel, (level) => {
      find(this.root, '.gun').replaceChildren(...[1, 2, 3].map((i) => h('i', { class: i <= level ? 'on' : '' })));
    });
    const pods = `${model.missiles}/${model.missileCapacity}/${Math.floor(model.reload * 8)}/${model.locks}`;
    this.set('pods', pods, () => {
      const items = Array.from({ length: model.missileCapacity }, (_, i) => {
        const state = i < model.locks ? 'locked' : i < model.missiles ? 'on' : i === model.missiles ? 'loading' : '';
        const pod = h('i', { class: state });
        if (state === 'loading') pod.style.setProperty('--fill', String(Math.floor(model.reload * 8) / 8));
        return pod;
      });
      find(this.root, '.pods').replaceChildren(...items);
    });
  }

  /**
   * ボスの名前と残りの耐久力を表示する。
   * @param dt 経過秒数
   * @param model 表示する値
   */
  private updateBoss(dt: number, model: HudModel): void {
    const { root } = this;
    this.set('boss', model.boss?.name ?? '', (name) => {
      find(root, '.boss').classList.toggle('on', name !== '');
      find(root, '.boss strong').textContent = name;
      find(root, '.boss small').textContent = model.boss?.title ?? '';
      this.bossGhost = 1;
    });
    if (!model.boss) return;
    this.bar('bossHp', '.boss i', model.boss.ratio);
    this.bossGhost = Math.max(model.boss.ratio, this.bossGhost - dt * 0.12);
    this.bar('bossGhost', '.boss b', this.bossGhost);
  }

  /**
   * 無線・説明・知らせを表示する。
   * @param dt 経過秒数
   * @param model 表示する値
   * @param scheme 使っている操作の機器
   */
  private updateMessages(dt: number, model: HudModel, scheme: ControlScheme): void {
    const { root } = this;
    const radio = find(root, '.radio');
    this.set('radioOn', model.radio !== null, (v) => radio.classList.toggle('on', v));
    if (model.radio) {
      const { line, age } = model.radio;
      this.set('speaker', line.from, (from) => {
        const speaker = SPEAKERS[from as Speaker];
        find(radio, 'figure').innerHTML = portraitSvg(from as Speaker);
        find(radio, 'strong').textContent = speaker.name;
        find(radio, 'small').textContent = speaker.role;
        radio.style.setProperty('--tone', speaker.color);
      });
      // 1 文字ずつ現れるようにする
      const shown = Math.min(line.text.length, Math.floor(age * 34) + 1);
      this.set('radioText', line.text.slice(0, shown), (text) => (find(radio, '.text').textContent = text));
    }

    const hint = model.hint ? hintText(model.hint, scheme) : '';
    this.set('hint', hint, (text) => {
      const element = find(root, '.hint');
      if (text) element.textContent = text;
      element.classList.toggle('on', text !== '');
    });

    const alert =
      model.countdown !== null
        ? `脱出限界まで ${Math.max(0, model.countdown).toFixed(1)} 秒`
        : model.returning
          ? '戦域の外です。自動で引き返します'
          : model.visible && model.hp < 0.3
            ? '装甲低下'
            : '';
    this.set('alert', alert, (text) => {
      const element = find(root, '.alert');
      element.textContent = text;
      element.classList.toggle('on', text !== '');
    });

    if (model.toast && model.toast.id !== this.toastId) {
      this.toastId = model.toast.id;
      this.toastTime = 2.2;
      const element = find(root, '.toast');
      element.textContent = model.toast.text;
      element.classList.add('on');
    }
    if (this.toastTime > 0) {
      this.toastTime -= dt;
      if (this.toastTime <= 0) find(root, '.toast').classList.remove('on');
    }
    if (model.popup && model.popup.id !== this.popupId) {
      this.popupId = model.popup.id;
      this.showPopup(model.popup.x, model.popup.y, model.popup.points);
    }

    this.set('banner', model.banner ? `${model.banner.kind}|${model.banner.title}` : '', () => {
      const { banner } = model;
      if (!banner) {
        // 位置や文字はそのままにして、薄れて消えるようにする
        this.banner.classList.remove('on');
        return;
      }
      this.banner.className = `banner on ${banner.kind}`;
      this.banner.replaceChildren(h('p', {}, banner.sub), h('h2', {}, banner.title));
    });
  }

  /**
   * 倒した敵の近くに得点を浮かべる。
   * @param x 画面上の横位置（-1〜1）
   * @param y 画面上の縦位置（-1〜1）
   * @param points 点
   */
  private showPopup(x: number, y: number, points: number): void {
    const element = this.popups[this.popupCursor] as HTMLElement;
    this.popupCursor = (this.popupCursor + 1) % this.popups.length;
    element.textContent = `+${formatNumber(points)}`;
    element.style.left = `${clamp(50 + x * 50, 6, 94)}%`;
    element.style.top = `${clamp(50 - y * 50, 12, 82)}%`;
    // 同じ動きを最初から再生し直す
    element.classList.remove('go');
    void element.offsetWidth;
    element.classList.add('go');
  }

  /** 次のステージのために表示を初期状態へ戻す。 */
  reset(): void {
    this.hpGhost = 1;
    this.bossGhost = 1;
    this.root.classList.remove('on');
    this.banner.className = 'banner';
    this.written.clear();
  }
}
