/** 得点と評価のテスト。 */
import { describe, expect, it } from 'vitest';
import { CHAIN_WINDOW, evaluateRank, ScoreKeeper } from './scoring';

describe('ScoreKeeper', () => {
  it('続けて撃墜すると倍率が上がり、上限で止まる', () => {
    const score = new ScoreKeeper();
    for (let i = 0; i < 4; i++) expect(score.addKill(100)).toBe(100);
    expect(score.addKill(100)).toBe(150);
    for (let i = 0; i < 60; i++) score.addKill(100);
    expect(score.chainMultiplier).toBe(4);
    expect(score.maxChain).toBe(65);
  });

  it('時間が空くと連続が途切れるが、最高記録は残る', () => {
    const score = new ScoreKeeper();
    score.addKill(100);
    score.addKill(100);
    score.update(CHAIN_WINDOW * 0.9);
    expect(score.chain).toBe(2);
    score.update(CHAIN_WINDOW * 0.2);
    expect(score.chain).toBe(0);
    expect(score.maxChain).toBe(2);
    expect(score.chainRatio).toBe(0);
  });

  it('ミサイルやボスの部品は、連続撃墜には数えるが撃墜数には含めない', () => {
    const score = new ScoreKeeper();
    score.addKill(100);
    score.addKill(50, false);
    expect(score.kills).toBe(1);
    expect(score.chain).toBe(2);
    expect(score.score).toBe(150);
  });

  it('難易度の倍率が得点に掛かる', () => {
    expect(new ScoreKeeper(1.4).addKill(100)).toBe(140);
  });

  it('結果には撃墜率と被弾のボーナスが加わる', () => {
    const score = new ScoreKeeper();
    score.spawned = 10;
    for (let i = 0; i < 10; i++) score.addKill(100);
    const result = score.finish();
    expect(result.killBonus).toBe(10000);
    expect(result.safetyBonus).toBe(8000);
    expect(result.score).toBe(score.score + 18000);
    expect(result.rank).toBe('S');
  });
});

describe('やり直し', () => {
  it('控えた時点の得点に戻り、同じ敵を二重に数えない', () => {
    const score = new ScoreKeeper();
    score.spawned = 5;
    score.addKill(100);
    const saved = score.snapshot();
    score.spawned = 9;
    score.addKill(100);
    score.damageTaken = 100;
    score.retryFrom(saved);
    expect(score).toMatchObject({ score: 100, kills: 1, spawned: 5, retries: 1, chain: 0, damageTaken: 100 });
  });
});

describe('評価', () => {
  it('撃墜率が高く被弾が少ないほど良くなる', () => {
    expect(evaluateRank(0.95, 20, 0)).toBe('S');
    expect(evaluateRank(0.8, 100, 0)).toBe('A');
    expect(evaluateRank(0.6, 160, 0)).toBe('B');
    expect(evaluateRank(0.4, 200, 0)).toBe('C');
    expect(evaluateRank(0.1, 300, 0)).toBe('D');
  });

  it('やり直すと下がる', () => {
    expect(evaluateRank(1, 0, 0)).toBe('S');
    expect(evaluateRank(1, 0, 2)).toBe('A');
  });
});
