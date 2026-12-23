import { describe, expect, it } from 'vitest';
import { BIG_WEIGHT, BOMB_CHAIN, COMBO_TIME, CUT_IN, FEVER, GUEST, PIECES, PLAY_TIME, READY_TIME, SHAKE, STEP } from './balance';
import { at, SHAPES } from './board';
import type { Piece } from './board';
import { BREAD_KINDS, STARTERS } from './breads';
import type { BreadKind } from './breads';
import type { GameEvent } from './events';
import { goalAfter, thanksAfter } from './guests';
import { clusters, longestPath } from './links';
import { Session } from './session';
import type { SessionOptions } from './session';

const others = (lead: BreadKind): readonly BreadKind[] => STARTERS.filter((kind) => kind !== lead).slice(0, 4);

function create(options: Partial<SessionOptions> = {}): Session {
  const lead = options.lead ?? 'tsuna';
  return new Session({ lead, others: others(lead), seed: 5, ...options });
}

/** seconds 秒だけ進め、起きたことを集める。 */
function run(session: Session, seconds: number): GameEvent[] {
  const events: GameEvent[] = [];
  for (let t = 0; t < seconds - 1e-9; t += STEP) {
    session.step();
    events.push(...session.drain());
  }
  return events;
}

/** 始まって、パンが落ち着いた所まで進める。 */
function started(options: Partial<SessionOptions> = {}): Session {
  const session = create(options);
  run(session, READY_TIME + 0.8);
  return session;
}

const types = (events: readonly GameEvent[]): string[] => events.map((e) => e.type);
const find = <T extends GameEvent['type']>(events: readonly GameEvent[], type: T): Extract<GameEvent, { type: T }> | undefined => events.find((e): e is Extract<GameEvent, { type: T }> => e.type === type);

/** 消せる道を探して、指でなぞる。離しはしない。 */
function trace(session: Session, length = 3): Piece[] {
  const path = longestPath(clusters(session.board.pieces)[0]!).slice(0, length);
  path.forEach((piece, i) => (i === 0 ? session.press(at(piece)) : session.move(at(piece))));
  return path;
}

/** ちょうど count こを、決まった場所に一列に並べて、なぞって消す。 */
function clearRow(session: Session, count: number): GameEvent[] {
  const row = session.board.pieces.slice(0, count);
  const kind = session.kinds[1]!;
  row.forEach((piece, i) => {
    piece.kind = kind;
    // ほかのパンと混ざらない、上の方に並べる
    piece.body.setPosition({ x: -3 + i * 1.25, y: 20 });
  });
  row.forEach((piece, i) => (i === 0 ? session.press(at(piece)) : session.move(at(piece))));
  expect(session.linked).toBe(count);
  session.release();
  return run(session, 1.2);
}

describe('始まりと終わり', () => {
  it('パンが落ちてきてから始まり、その間は触れない', () => {
    const session = create();
    session.press({ x: 0, y: 2 });
    expect([session.phase, session.canTouch]).toEqual(['ready', false]);
    const events = run(session, READY_TIME + 0.05);
    expect(types(events)).toContain('start');
    expect([session.phase, session.canTouch]).toEqual(['playing', true]);
    expect(session.timeLeft).toBeGreaterThan(PLAY_TIME - 0.2);
  });

  it('時間切れのあと、残ったボムとスキルを使ってから終わる', () => {
    const session = started({ boosts: ['bombs'] });
    session.charge = session.need;
    session.timeLeft = 0.01;
    const events = run(session, 9);
    const order = types(events).filter((t) => ['timeUp', 'blast', 'cutIn', 'over'].includes(t));
    expect(order[0]).toBe('timeUp');
    expect(order.filter((t) => t === 'blast').length).toBeGreaterThanOrEqual(3);
    expect(order).toContain('cutIn');
    expect(order.at(-1)).toBe('over');
    expect(session.board.pieces.some((p) => p.bomb)).toBe(false);
    const { score } = session;
    run(session, 1);
    expect([session.phase, session.score]).toEqual(['over', score]);
  });

  it('時間切れのとき、つなぎかけが足りていれば消してくれる', () => {
    const session = started();
    trace(session);
    session.timeLeft = 0.01;
    expect(types(run(session, 1))).toContain('cleared');
  });

  it('残り 10 秒から、1 秒ごとに知らせる', () => {
    const session = started();
    session.timeLeft = 10.5;
    const ticks = run(session, 11).filter((e) => e.type === 'tick').map((e) => (e.type === 'tick' ? e.left : 0));
    expect(ticks).toEqual([10, 9, 8, 7, 6, 5, 4, 3, 2, 1]);
  });

  it('練習では、1 回消すまで時計が止まっている', () => {
    const session = started({ practice: true });
    run(session, 3);
    expect(session.timeLeft).toBe(PLAY_TIME);
    trace(session);
    session.release();
    run(session, 1);
    expect(session.timeLeft).toBeLessThan(PLAY_TIME);
  });
});

describe('なぞってつなぐ', () => {
  it('3 つ以上つないで離すと消えて、点とコインが入り、新しいパンが落ちてくる', () => {
    const session = started();
    const path = trace(session);
    expect(session.linked).toBe(3);
    session.release();
    const events = run(session, 2);
    expect(events.filter((e) => e.type === 'pop')).toHaveLength(3);
    expect(find(events, 'cleared')).toMatchObject({ count: 3, combo: 1, source: 'chain' });
    expect(session.score).toBe(find(events, 'cleared')!.points);
    expect(session.coins).toBe(1);
    expect(session.board.pieces).toHaveLength(PIECES);
    for (const piece of path) expect(session.board.pieces).not.toContain(piece);
  });

  it('2 つでは消えない。もう一度つなげる', () => {
    const session = started();
    const path = trace(session, 2);
    session.release();
    expect(types(session.drain())).toContain('refuse');
    expect(session.score).toBe(0);
    expect(path.every((p) => p.state === 'free')).toBe(true);
  });

  it('1 つ戻ると、最後のつなぎがほどける', () => {
    const session = started();
    const path = trace(session);
    session.move(at(path[1]!));
    expect(session.linked).toBe(2);
    expect(path[2]!.state).toBe('free');
  });

  it('遠いパンや、ちがうパンにはつながらない', () => {
    const session = started();
    const [first] = trace(session, 1);
    for (const piece of session.board.pieces) if (piece.kind !== first!.kind) session.move(at(piece));
    expect(session.linked).toBe(1);
    session.move({ x: 0, y: 90 });
    expect(session.linked).toBe(1);
  });

  it('何もない所を押してから、パンの上へ動かしてもつなげる', () => {
    const session = started();
    session.press({ x: 0, y: 30 });
    const path = longestPath(clusters(session.board.pieces)[0]!).slice(0, 3);
    path.forEach((p) => session.move(at(p)));
    expect(session.linked).toBe(3);
    session.cancel();
    session.move(at(path[0]!));
    expect(session.linked).toBe(0);
  });

  it('長くつなぐほど、点もコインも多い', () => {
    const three = find(clearRow(started(), 3), 'cleared')!;
    const five = find(clearRow(started(), 5), 'cleared')!;
    expect(five.points / 5).toBeGreaterThan(three.points / 3);
    expect(five.coins).toBeGreaterThan(three.coins);
  });
});

describe('コンボとフィーバー', () => {
  it('続けて消すとコンボが伸び、しばらく消さないと切れる', () => {
    const session = started();
    for (let i = 0; i < 3; i++) clearRow(session, 3);
    expect([session.combo, session.stats.combo]).toEqual([3, 3]);
    run(session, COMBO_TIME + 0.1);
    expect([session.combo, session.stats.combo]).toEqual([0, 3]);
  });

  it('つないでいる最中は、コンボが切れない', () => {
    const session = started();
    clearRow(session, 3);
    trace(session);
    run(session, COMBO_TIME + 1);
    expect(session.combo).toBe(1);
  });

  it('たくさん消すとフィーバーになり、時間が増えて、点が何倍にもなる', () => {
    const session = started();
    session.fever.gauge = 0.99;
    const before = session.timeLeft;
    const events = clearRow(session, 3);
    expect(types(events)).toEqual(expect.arrayContaining(['fever', 'extra']));
    expect(session.isFever).toBe(true);
    expect(session.timeLeft).toBeGreaterThan(before + FEVER.extra - 1.5);
    const plain = started();
    clearRow(plain, 3);
    const normal = find(clearRow(plain, 3), 'cleared')!;
    const hot = find(clearRow(session, 3), 'cleared')!;
    expect(hot.points / normal.points).toBeCloseTo(FEVER.rate, 1);
    expect(types(run(session, FEVER.time))).toContain('feverEnd');
    expect([session.isFever, session.fever.gauge]).toEqual([false, 0]);
  });
});

describe('ボム', () => {
  it('長くつなぐと、最後のパンの所にボムができる', () => {
    expect(types(clearRow(started(), BOMB_CHAIN - 1))).not.toContain('bomb');
    const session = started();
    const made = find(clearRow(session, BOMB_CHAIN), 'bomb');
    expect(made).toBeDefined();
    expect(session.board.pieces.filter((p) => p.bomb)).toHaveLength(1);
  });

  it('触るとすぐにはじけて、まわりが消える', () => {
    const session = started({ boosts: ['bombs'] });
    const bomb = session.board.pieces.find((p) => p.bomb)!;
    session.press(at(bomb));
    const events = run(session, 0.5);
    expect(find(events, 'blast')).toMatchObject({ id: bomb.id });
    expect(events.filter((e) => e.type === 'pop').length).toBeGreaterThan(2);
    expect(find(events, 'cleared')?.source).toBe('bomb');
    expect(session.stats.bombs).toBeGreaterThanOrEqual(1);
  });

  it('近くのボムにも火がつく', () => {
    const session = started();
    const [a, b] = [session.board.place('corn', { x: 0, y: 3 }), session.board.place('clock', { x: 0, y: 4.2 })];
    const before = session.timeLeft;
    session.press(at(a));
    const events = run(session, 0.4);
    expect(events.filter((e) => e.type === 'blast')).toHaveLength(2);
    expect(session.board.pieces).not.toContain(b);
    // 時計のボムは、時間が増える
    expect(session.timeLeft).toBeGreaterThan(before + 1);
  });

  it('コインのボムはコイン、星のボムはスキルがたまる', () => {
    const session = started();
    session.press(at(session.board.place('coin', { x: 0, y: 30 })));
    expect(session.coins).toBe(15);
    session.press(at(session.board.place('star', { x: 0, y: 30 })));
    expect(session.charge).toBe(6);
  });
});

describe('スキル', () => {
  it('自分のパンを消すとたまり、たまったら 1 回だけ知らせる', () => {
    const session = started();
    session.charge = session.need - 1;
    const row = session.board.pieces.slice(0, 3);
    row.forEach((p, i) => { p.kind = 'tsuna'; p.body.setPosition({ x: i * 1.25, y: 20 }); });
    row.forEach((p, i) => (i === 0 ? session.press(at(p)) : session.move(at(p))));
    session.release();
    const events = run(session, 0.6);
    expect(events.filter((e) => e.type === 'ready')).toHaveLength(1);
    expect([session.isSkillReady, session.charge]).toEqual([true, session.need]);
  });

  it('たまっていなければ使えない', () => {
    const session = started();
    expect(session.useSkill()).toBe(false);
  });

  it('絵が出ている間は、時計もパンも止まる', () => {
    const session = started();
    session.charge = session.need;
    expect(session.useSkill()).toBe(true);
    const { timeLeft } = session;
    const before = session.board.pieces.map(at);
    run(session, CUT_IN * 0.8);
    expect(session.timeLeft).toBe(timeLeft);
    expect(session.board.pieces.map(at)).toEqual(before);
    expect(session.canTouch).toBe(false);
    const events = run(session, 1.5);
    expect(types(events)).toEqual(expect.arrayContaining(['skill', 'cleared']));
    expect(session.charge).toBeLessThan(session.need);
  });

  it('スキルで消したぶんでは、スキルはたまらない', () => {
    const session = started({ lead: 'tsuna' });
    session.board.pieces.forEach((p) => (p.kind = 'tsuna'));
    session.charge = session.need;
    session.useSkill();
    run(session, CUT_IN + 1);
    expect(session.charge).toBe(0);
  });

  it('カメロンは時計を止め、コロネはちがうパンともつなげる', () => {
    const kame = started({ lead: 'kame' });
    kame.charge = kame.need;
    kame.useSkill();
    run(kame, CUT_IN + 0.1);
    const { timeLeft } = kame;
    run(kame, 2);
    expect(kame.timeLeft).toBe(timeLeft);

    const korone = started({ lead: 'korone' });
    korone.charge = korone.need;
    korone.useSkill();
    run(korone, CUT_IN + 0.1);
    const [a, b] = korone.board.pieces;
    [a!.kind, b!.kind] = [korone.kinds[0]!, korone.kinds[1]!];
    a!.body.setPosition({ x: 0, y: 20 });
    b!.body.setPosition({ x: 1.3, y: 20 });
    korone.press(at(a!));
    korone.move(at(b!));
    expect(korone.linked).toBe(2);
  });
});

describe('大きなパン', () => {
  it('その場で大きくなり、何こぶんにも数える。1 つだけでも消せる', () => {
    const session = started({ lead: 'kon' });
    session.charge = session.need;
    session.useSkill();
    const events = run(session, CUT_IN + 1.2);
    const grown = events.filter((e) => e.type === 'grow').length;
    const big = session.board.pieces.filter((p) => p.big);
    expect(big).toHaveLength(grown);
    expect(big.every((p) => p.kind === 'kon' && p.r > 1)).toBe(true);
    session.press(at(big[0]!));
    expect(session.linked).toBe(BIG_WEIGHT);
    session.release();
    expect(find(run(session, 0.6), 'cleared')?.count).toBe(BIG_WEIGHT);
  });
});

describe('お客さん', () => {
  /** お客さんが来た所まで進める。 */
  const visited = (options: Partial<SessionOptions> = {}): Session => {
    const session = started(options);
    run(session, GUEST.first);
    expect(session.visit).not.toBeNull();
    return session;
  };
  /** お客さんのほしいパンを、count こ並べて消す。 */
  const give = (session: Session, count: number, kind = session.visit!.kind): GameEvent[] => {
    const row = session.board.pieces.slice(0, count);
    row.forEach((piece, i) => {
      piece.kind = kind;
      piece.body.setPosition({ x: -3 + i * 1.25, y: 20 });
    });
    row.forEach((piece, i) => (i === 0 ? session.press(at(piece)) : session.move(at(piece))));
    session.release();
    return run(session, 0.6);
  };

  it('始まってしばらくすると来て、かごにあるパンを注文する', () => {
    const session = started();
    expect(session.visit).toBeNull();
    const arrival = find(run(session, GUEST.first), 'guest')!;
    expect(arrival.visit).toBe(session.visit);
    expect(session.kinds).toContain(arrival.visit.kind);
    expect(arrival.visit.goal).toBe(goalAfter(0));
  });

  it('ほしいパンが消えた数だけ届き、そろうと、点とコインとボムをもらえる', () => {
    const session = visited();
    const { goal, guest } = session.visit!;
    const first = give(session, 3);
    expect(first.filter((e) => e.type === 'serve')).toHaveLength(3);
    expect(session.visit?.served).toBe(3);
    const [score, coins] = [session.score, session.coins];
    const events = give(session, goal - 3);
    const thanks = find(events, 'thanks')!;
    expect(thanks).toMatchObject({ guest, ...thanksAfter(0) });
    const cleared = find(events, 'cleared')!;
    expect(session.score - score).toBe(cleared.points + thanks.points);
    expect(session.coins - coins).toBe(cleared.coins + thanks.coins);
    expect([session.visit, session.stats.guests]).toEqual([null, 1]);
    run(session, 0.5);
    expect(session.board.pieces.filter((p) => p.bomb).map((p) => p.bomb)).toContain(thanks.gift);
  });

  it('ちがうパンを消しても、注文は進まない', () => {
    const session = visited();
    const other = session.kinds.find((kind) => kind !== session.visit!.kind)!;
    expect(types(give(session, 4, other))).not.toContain('serve');
    expect(session.visit?.served).toBe(0);
  });

  it('大きなパンは、何こぶんにも数える', () => {
    const session = visited();
    const piece = session.board.pieces.find((p) => p.kind === session.visit!.kind)!;
    session.press(at(session.board.grow(piece)));
    session.release();
    expect(find(run(session, 0.4), 'serve')?.count).toBe(BIG_WEIGHT);
    expect(session.visit?.served).toBe(BIG_WEIGHT);
  });

  it('待ちきれないと、何も取られずに帰り、ちがう人がちがう注文で来る', () => {
    const session = visited();
    const { guest, kind } = session.visit!;
    const [score, coins] = [session.score, session.coins];
    expect(find(run(session, GUEST.patience + 0.05), 'goodbye')).toMatchObject({ guest });
    expect([session.visit, session.score, session.coins, session.stats.guests]).toEqual([null, score, coins, 0]);
    const next = find(run(session, GUEST.rest + 0.05), 'guest')!.visit;
    expect(next.guest).not.toBe(guest);
    expect(next.kind).not.toBe(kind);
    // 喜んでもらえなかったときは、次の注文を増やさない
    expect(next.goal).toBe(goalAfter(0));
  });

  it('時計が止まっている間は、待ってくれる時間も減らない。練習の間は来ない', () => {
    const session = visited();
    session.freezeLeft = 3;
    const { left } = session.visit!;
    run(session, 2.5);
    expect(session.visit?.left).toBe(left);
    expect(types(run(started({ practice: true }), GUEST.first + 3))).not.toContain('guest');
  });

  it('残り時間が少ないときは、新しい人は来ない', () => {
    const session = started();
    session.timeLeft = GUEST.last + 1;
    expect(types(run(session, GUEST.first + 2))).not.toContain('guest');
  });

  it('喜んでもらうほど、注文もお礼も増えていき、やがて止まる', () => {
    for (let n = 1; n < 30; n++) {
      expect(goalAfter(n)).toBeGreaterThanOrEqual(goalAfter(n - 1));
      expect(thanksAfter(n).points).toBeGreaterThanOrEqual(thanksAfter(n - 1).points);
    }
    expect(goalAfter(99)).toBe(GUEST.most);
    expect(thanksAfter(99)).toEqual({ coins: 20, points: 12_000 });
  });
});

describe('手が止まったとき', () => {
  it('つなげる所を教える', () => {
    const hint = find(run(started(), 9), 'hint');
    expect(hint?.pieces.length).toBeGreaterThanOrEqual(3);
  });

  it('つなげる所がなければ、自動でゆする', () => {
    const session = started();
    // どのとなりも違うパンになるようにする
    session.board.pieces.forEach((piece, i) => (piece.kind = BREAD_KINDS[i % BREAD_KINDS.length]!));
    const events = run(session, 4);
    expect(find(events, 'shake')).toMatchObject({ auto: true });
  });

  it('自分でゆすったあとは、少し待たないとゆすれない', () => {
    const session = started();
    expect([session.shake(), session.shake()]).toEqual([true, false]);
    run(session, SHAKE.rest + 0.05);
    expect(session.shake()).toBe(true);
  });
});

describe('おたすけと画面の向き', () => {
  it('時間が増え、種類が減り、ボムが入っている', () => {
    const session = create({ boosts: ['time', 'four', 'bombs'] });
    expect(session.timeLeft).toBe(PLAY_TIME + 5);
    expect(session.kinds).toHaveLength(4);
    expect(session.board.pieces.filter((p) => p.bomb)).toHaveLength(3);
  });

  it('遊んでいる最中に向きを変えても、そのまま続けられる', () => {
    const session = started({ shape: 'tall' });
    trace(session);
    session.reshape('wide');
    expect(session.linked).toBe(0);
    run(session, 2);
    expect(session.board.shape).toBe(SHAPES.wide);
    trace(session);
    session.release();
    expect(types(run(session, 1))).toContain('cleared');
  });
});
