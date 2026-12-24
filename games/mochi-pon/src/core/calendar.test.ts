import { describe, expect, it } from 'vitest';
import { dateKey, dayNumber, monthGrid } from './calendar';

describe('日付', () => {
  it('端末のいる所の日付を使う', () => {
    expect(dateKey(new Date(2026, 0, 5, 0, 1))).toBe('2026-01-05');
    expect(dateKey(new Date(2026, 11, 31, 23, 59))).toBe('2026-12-31');
  });

  it('何日目かは、1 日ごとに必ず 1 ずつ増える（年や、うるう日をまたいでも）', () => {
    expect(dayNumber('2027-01-01') - dayNumber('2026-12-31')).toBe(1);
    expect(dayNumber('2028-03-01') - dayNumber('2028-02-28')).toBe(2);
  });
});

describe('カレンダー', () => {
  it('1 日が正しい曜日の下に来る', () => {
    // 2026 年 12 月 1 日は火曜
    const cells = monthGrid('2026-12-23');
    expect(cells.indexOf('2026-12-01')).toBe(2);
    expect(cells.filter(Boolean)).toHaveLength(31);
    expect(cells.length % 7).toBe(0);
  });

  it('うるう年の 2 月は 29 日まである', () => {
    expect(monthGrid('2028-02-10').filter(Boolean)).toHaveLength(29);
    expect(monthGrid('2027-02-10').filter(Boolean)).toHaveLength(28);
  });
});
