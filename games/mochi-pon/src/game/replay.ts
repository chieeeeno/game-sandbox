/** 決まった飛ばし方でステージを進める。攻略の記録を確かめるテストと、タイトル画面のお手本に使う。 */
import { STEP } from './balance';
import { Session } from './session';
import { pullFrom } from './sling';
import type { StageDef } from './stages/types';

/** 1 回の飛ばし方。 */
export interface Shot {
  /** 飛び出す角度（ラジアン）。 */
  readonly angle: number;
  /** 強さ（0〜1）。 */
  readonly power: number;
  /** 飛び出してから技を使うまでの秒数。使わないなら null。 */
  readonly ability: number | null;
}

/** 終わらないステージで固まらないための、1 回あたりの上限。 */
const MAX_STEPS_PER_SHOT = Math.round(20 / STEP);

/**
 * 記録した順に飛ばす。決着がつくか、記録を使い切って落ち着いたら終わる。
 * @returns 終わったときの進行
 */
export function replay(stage: StageDef, shots: readonly Shot[]): Session {
  const session = new Session(stage);
  for (const shot of shots) {
    if (session.phase !== 'ready') break;
    fly(session, shot);
  }
  return session;
}

/** 1 匹を飛ばして、次に飛ばせるようになるか決着がつくまで進める。 */
export function fly(session: Session, shot: Shot): void {
  session.aim(pullFrom(shot.angle, shot.power));
  if (!session.launch()) return;
  const abilityStep = shot.ability === null ? -1 : Math.round(shot.ability / STEP);
  for (let i = 0; i < MAX_STEPS_PER_SHOT; i++) {
    if (i === abilityStep) session.useAbility();
    session.step();
    if (session.phase === 'cleared' || session.phase === 'failed' || session.canAim) return;
  }
}
