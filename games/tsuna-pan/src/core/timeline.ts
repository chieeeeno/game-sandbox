/** 少しあとに起きることの予定表。update を呼ばない間は進まないので、一時停止にそのまま従う。 */
export class Timeline {
  private plans: { left: number; readonly run: () => void }[] = [];

  /** seconds 秒後に run を呼ぶ。 */
  add(seconds: number, run: () => void): void {
    this.plans.push({ left: seconds, run });
  }

  /** 予定をすべて取り消す。 */
  clear(): void {
    this.plans = [];
  }

  /** dt 秒だけ進め、時間の来た予定を、入れた順に動かす。 */
  update(dt: number): void {
    for (const plan of this.plans) plan.left -= dt;
    const due = this.plans.filter((plan) => plan.left <= 0);
    if (due.length === 0) return;
    this.plans = this.plans.filter((plan) => plan.left > 0);
    for (const { run } of due) run();
  }
}
