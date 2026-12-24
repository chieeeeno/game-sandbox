/** 日付の計算。日替わりの遊びは、遊ぶ人のいる所の日付で切り替える。 */

/** '2026-01-31' の形の日付。 */
export type DateKey = string;

const pad = (value: number): string => String(value).padStart(2, '0');

/** 端末の時計での日付。 */
export function dateKey(date: Date): DateKey {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** 1970 年 1 月 1 日から数えて何日目か。夏時間の影響を受けない。 */
export function dayNumber(key: DateKey): number {
  const [year, month, day] = key.split('-').map(Number);
  return Math.round(Date.UTC(year!, month! - 1, day!) / 86_400_000);
}

/** その日が入っている月の、カレンダーのます目。日曜から始まり、月の外のますは null。 */
export function monthGrid(key: DateKey): (DateKey | null)[] {
  const [year, month] = key.split('-').map(Number);
  const first = new Date(Date.UTC(year!, month! - 1, 1)).getUTCDay();
  const days = new Date(Date.UTC(year!, month!, 0)).getUTCDate();
  const cells: (DateKey | null)[] = Array.from({ length: first }, () => null);
  for (let day = 1; day <= days; day++) cells.push(`${year}-${pad(month!)}-${pad(day)}`);
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}
