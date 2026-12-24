/** 無線のテスト。 */
import { describe, expect, it } from 'vitest';
import { RadioQueue, readingTime } from './radio';
import type { RadioLine } from './radio';

/** テスト用の行を作る。
 * @param text 内容
 * @returns 無線の行
 */
const line = (text: string): RadioLine => ({ from: 'iris', text });

describe('RadioQueue', () => {
  it('順番に 1 行ずつ表示する', () => {
    const radio = new RadioQueue();
    radio.push(line('一'), line('二'));
    expect(radio.update(0.01)?.text).toBe('一');
    expect(radio.update(0.5)).toBeNull();
    expect(radio.current?.text).toBe('一');
    radio.update(readingTime('一'));
    expect(radio.current).toBeNull();
    expect(radio.update(0.3)?.text).toBe('二');
  });

  it('割り込みは待っている行を捨ててすぐ表示する', () => {
    const radio = new RadioQueue();
    radio.push(line('長い話'), line('次の話'));
    radio.update(0.01);
    radio.interrupt(line('緊急'));
    expect(radio.update(0.01)?.text).toBe('緊急');
    radio.update(10);
    radio.update(1);
    expect(radio.current).toBeNull();
  });

  it('たまりすぎた古い連絡は捨てる', () => {
    const radio = new RadioQueue();
    for (let i = 0; i < 20; i++) radio.push(line(String(i)));
    expect(radio.update(0.01)?.text).toBe('14');
  });

  it('長い文ほど長く表示する', () => {
    expect(readingTime('短い')).toBeLessThan(readingTime('これは短くない、それなりに長い文章です'));
  });
});
