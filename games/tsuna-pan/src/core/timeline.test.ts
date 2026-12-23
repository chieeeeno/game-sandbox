import { describe, expect, it } from 'vitest';
import { Timeline } from './timeline';

describe('予定表', () => {
  it('時間が来たものから動き、進めない間は待っている', () => {
    const timeline = new Timeline();
    const log: string[] = [];
    timeline.add(0.5, () => log.push('あと'));
    timeline.add(0.2, () => log.push('さき'));
    timeline.update(0.1);
    expect(log).toEqual([]);
    timeline.update(0.15);
    expect(log).toEqual(['さき']);
    timeline.update(1);
    timeline.update(1);
    expect(log).toEqual(['さき', 'あと']);
  });

  it('動いた予定の中から、次の予定を入れられる。取り消すと動かない', () => {
    const timeline = new Timeline();
    let count = 0;
    const again = (): void => { count++; timeline.add(0.1, again); };
    timeline.add(0.1, again);
    for (let i = 0; i < 3; i++) timeline.update(0.1);
    expect(count).toBe(3);
    timeline.clear();
    timeline.update(1);
    expect(count).toBe(3);
  });
});
