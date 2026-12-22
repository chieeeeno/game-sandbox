// @vitest-environment happy-dom
/** 計器表示のテスト。 */
import { beforeEach, describe, expect, it } from 'vitest';
import { createHudModel } from '../game/hudModel';
import type { HudModel } from '../game/hudModel';
import { formatNumber, formatTime, h } from './dom';
import { Hud } from './hud';

describe('Hud', () => {
  let root: HTMLElement;
  let banner: HTMLElement;
  let hud: Hud;
  let model: HudModel;

  beforeEach(() => {
    root = h('div');
    banner = h('div');
    hud = new Hud(root, banner);
    model = createHudModel();
    model.visible = true;
  });

  /**
   * 表示中の文字を取り出す。
   * @param selector 場所
   * @returns 文字
   */
  const text = (selector: string): string => root.querySelector(selector)?.textContent ?? '';

  it('得点と耐久力を表示する', () => {
    model.score = 12345;
    model.hp = 0.42;
    hud.update(0.016, model, 'keyboard');
    expect(text('.score strong')).toBe('12,345');
    expect(text('.hp .value')).toBe('42');
    expect(root.querySelector<HTMLElement>('.hp i')!.style.transform).toBe('scaleX(0.42)');
    expect(root.classList.contains('on')).toBe(true);
  });

  it('ミサイルの残りと捉えた数を、並んだ印で表す', () => {
    Object.assign(model, { missiles: 5, missileCapacity: 8, locks: 2, reload: 0.5 });
    hud.update(0.016, model, 'keyboard');
    expect(root.querySelectorAll('.pods i')).toHaveLength(8);
    expect(root.querySelectorAll('.pods .locked')).toHaveLength(2);
    expect(root.querySelectorAll('.pods .on')).toHaveLength(3);
    expect(root.querySelectorAll('.pods .loading')).toHaveLength(1);
  });

  it('無線は 1 文字ずつ現れ、話し手の名前が出る', () => {
    model.radio = { line: { from: 'sena', text: '前方に敵機、多数！' }, age: 0.05 };
    hud.update(0.016, model, 'keyboard');
    expect(text('.radio strong')).toBe('セナ');
    expect(text('.radio .text').length).toBeLessThan(5);
    model.radio.age = 5;
    hud.update(0.016, model, 'keyboard');
    expect(text('.radio .text')).toBe('前方に敵機、多数！');
  });

  it('操作の説明は、使っている機器に合わせて変わる', () => {
    model.hint = 'missile';
    hud.update(0.016, model, 'mouse');
    expect(text('.hint')).toContain('右クリック');
    hud.update(0.016, model, 'touch');
    expect(text('.hint')).toContain('「ミサイル」');
  });

  it('同じ知らせは 1 度だけ出し、時間が来たら消す', () => {
    model.toast = { id: 1, text: '装甲を修復', tone: 'good' };
    hud.update(0.016, model, 'keyboard');
    const toast = root.querySelector('.toast')!;
    expect(toast.classList.contains('on')).toBe(true);
    hud.update(3, model, 'keyboard');
    expect(toast.classList.contains('on')).toBe(false);
    hud.update(0.016, model, 'keyboard');
    expect(toast.classList.contains('on')).toBe(false);
  });

  it('ボスの名前と大きな知らせを出し入れする', () => {
    model.boss = { name: 'ピュトン', title: '機械蛇', ratio: 0.5 };
    model.banner = { kind: 'warning', title: 'ピュトン', sub: '接近' };
    hud.update(0.016, model, 'keyboard');
    expect(root.querySelector('.boss')!.classList.contains('on')).toBe(true);
    expect(banner.className).toBe('banner on warning');
    model.boss = null;
    model.banner = null;
    hud.update(0.016, model, 'keyboard');
    expect(root.querySelector('.boss')!.classList.contains('on')).toBe(false);
    expect(banner.className).toBe('banner warning');
  });

  it('値が変わらなければ画面を書き換えない', () => {
    hud.update(0.016, model, 'keyboard');
    const pods = root.querySelector('.pods')!;
    const before = [...pods.childNodes];
    hud.update(0.016, model, 'keyboard');
    expect([...pods.childNodes]).toEqual(before);
  });
});

describe('文字の整形', () => {
  it('数値と時間を読みやすくする', () => {
    expect(formatNumber(1234567)).toBe('1,234,567');
    expect(formatTime(125.4)).toBe('2:05');
  });

  it('部品に入れた文字はタグとして解釈されない', () => {
    expect(h('p', {}, '<b>太字</b>').children).toHaveLength(0);
  });
});
