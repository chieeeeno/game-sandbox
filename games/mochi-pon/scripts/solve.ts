/**
 * ステージの難しさを調べ、攻略手順を見つける。
 *
 * たぬきに狙いをつけ、人間らしく少しずつ外しながら何度も遊ばせて、
 * クリアできた割合・得点の広がり・いちばん良かった飛ばし方を出す。
 * 配置や強さを変えたら実行し、--write で攻略の記録を作り直す。星の基準（stars）は、
 * 慣れた人の得点の真ん中あたりを星 2 つ、上位 2 割を星 3 つの目安にしている。
 *
 * 「きょうの おだい」は、d1・d2 のように番号で選ぶ。--daily で、すべてのおだいを調べる。
 *
 * 使い方: pnpm solve [ステージ番号...] [--daily] [--plays=回数] [--write]
 */
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { airOf, drift, passTorii } from '../src/game/air';
import type { Air } from '../src/game/air';
import { GRAVITY, MAX_SPEED, SLING, STEP } from '../src/game/balance';
import { MATERIALS } from '../src/game/materials';
import { ABILITY, MOCHI } from '../src/game/mochi';
import type { MochiKind } from '../src/game/mochi';
import { fly, replay } from '../src/game/replay';
import type { Shot } from '../src/game/replay';
import { Session } from '../src/game/session';
import { findStage, STAGES } from '../src/game/stages/index';
import { CHALLENGES, challengeStage } from '../src/rewards/daily';
import type { StageDef, StageId } from '../src/game/stages/types';
import { createRandom, pick, range } from '../src/core/random';
import type { Random } from '../src/core/random';

/** 1 回遊んだ結果。 */
interface Play {
  readonly shots: Shot[];
  readonly cleared: boolean;
  readonly score: number;
  /** 使われた仕掛け。 */
  readonly gimmicks: ReadonlySet<string>;
}

/** 平均 0・標準偏差 1 の、釣り鐘形に散らばる乱数。 */
function gaussian(random: Random): number {
  return Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
}

/** (x, y) に届く角度。低い弾道か高い弾道かを選べる。届かなければ 45 度。 */
function angleTo(x: number, y: number, speed: number, high: boolean, gravity: number): number {
  const dx = x - SLING.x;
  const dy = y - SLING.y;
  const v2 = speed * speed;
  const root = v2 * v2 - gravity * (gravity * dx * dx + 2 * dy * v2);
  if (root < 0) return Math.PI / 4;
  return Math.atan2(v2 + (high ? 1 : -1) * Math.sqrt(root), gravity * dx);
}

/** 見当をつけた飛ばし方と、相手のいちばん近くを通る時刻。 */
interface Guess {
  readonly angle: number;
  readonly power: number;
  /** 技を出す時刻。飛び方の変わらない技なら null。 */
  readonly ability: number | null;
  readonly arrival: number;
  /** いちばん近づいたときの距離。 */
  readonly miss: number;
}

/** 風や鳥居や技で曲がる分も含めて、飛んでいく先を思い浮かべる。積み木に当たることは考えない。 */
function foresee(kind: MochiKind, air: Air, angle: number, power: number, ability: number | null, target: { x: number; y: number }): Guess {
  let position = { x: SLING.x, y: SLING.y };
  let velocity = { x: Math.cos(angle) * power * MAX_SPEED, y: Math.sin(angle) * power * MAX_SPEED };
  let [scale, sink] = [1, Infinity];
  let best = { arrival: 0, miss: Infinity };
  for (let t = 0; t < 4 && position.y > 0; t += STEP) {
    if (ability !== null && t >= ability && scale === 1 && sink === Infinity) {
      if (MOCHI[kind].ability === 'glide') {
        velocity = { x: Math.max(ABILITY.glide.forward, velocity.x), y: Math.max(ABILITY.glide.lift, velocity.y * 0.35) };
        [scale, sink] = [ABILITY.glide.gravityScale, ABILITY.glide.sink];
      } else {
        velocity = { x: Math.max(ABILITY.hop.forward, velocity.x * ABILITY.hop.keep), y: ABILITY.hop.lift };
        sink = 99;
      }
    }
    const push = drift(air, position, velocity);
    velocity = { x: velocity.x + push.x * STEP, y: Math.max(-sink, velocity.y + (push.y - GRAVITY * air.gravity * scale) * STEP) };
    const next = { x: position.x + velocity.x * STEP, y: position.y + velocity.y * STEP };
    const passage = passTorii(air, position, next, velocity);
    position = passage?.position ?? next;
    velocity = passage?.velocity ?? velocity;
    const miss = Math.hypot(position.x - target.x, position.y - target.y);
    if (miss < best.miss) best = { arrival: t, miss };
  }
  return { angle, power, ability, ...best };
}

/** 点線を見ながら探す人のように、いくつか試して、相手のいちばん近くを通る飛ばし方を選ぶ。 */
function search(kind: MochiKind, air: Air, target: { x: number; y: number }, random: Random): Guess {
  const { ability } = MOCHI[kind];
  const guesses = Array.from({ length: 14 }, () => {
    const when = ability === 'glide' ? range(random, 0.15, 1.3) : ability === 'hop' && random() < 0.7 ? range(random, 0.3, 1.6) : null;
    return foresee(kind, air, range(random, -0.25, 1.35), random() < 0.6 ? 1 : range(random, 0.55, 1), when, target);
  });
  return guesses.reduce((a, b) => (b.miss < a.miss ? b : a));
}

/** 人間らしい 1 回を考える。sloppiness は狙いの雑さ。 */
function think(session: Session, random: Random, sloppiness: number): Shot {
  const kind = session.waiting[0]!;
  const { ability } = MOCHI[kind];
  const air = airOf(session.stage.layout, session.stage.rule);
  const { gates, streams, planets } = air;
  const gimmicks = session.world.entities.filter((e) => ['firework', 'bell', 'drum', 'balloon', 'geyser', 'thunder'].includes(e.kind));
  const candidates = [...session.world.tanukis, ...gimmicks, ...gates.map((gate) => ({ pose: gate }))];
  // たまに積み木そのものを狙って、崩そうとする
  const blocks = session.world.blocks;
  const target = blocks.length > 0 && random() < 0.35 ? pick(random, blocks) : pick(random, candidates);
  const power = random() < 0.75 ? 1 : range(random, 0.7, 1);
  const speed = power * MAX_SPEED;
  const high = random() < 0.25;
  // クルミは、相手の上を余裕をもって通りすぎてから、回って戻る
  const above = ability === 'turn' && random() < 0.8 ? ABILITY.turn.radius * 2 + range(random, 0, 1.2) : 0;
  const angle = angleTo(target.pose.x, target.pose.y + above + range(random, -0.3, 0.8), speed, high, GRAVITY * (session.stage.rule?.gravity ?? 1)) + gaussian(random) * sloppiness;

  // 風や鳥居があるときや、飛び方が大きく変わる技のときは、まっすぐ狙っても届かない
  const isTricky = gates.length + streams.length + planets.length > 0 || ability === 'glide' || ability === 'hop';
  if (isTricky && random() < 0.8) {
    const guess = search(kind, air, { x: target.pose.x, y: target.pose.y + range(random, -0.2, 0.5) }, random);
    const ratio = { none: null, split: range(random, 0.5, 0.85), dash: range(random, 0.4, 0.8), puff: random() < 0.5 ? null : 1, stomp: range(random, 0.85, 1.05), turn: range(random, 1.05, 1.4), grow: range(random, 0.5, 0.95), hop: null, pull: range(random, 0.9, 1.2), glide: null }[ability];
    const when = guess.ability ?? (ratio === null ? null : Math.max(0.15, guess.arrival * ratio));
    return { angle: guess.angle + gaussian(random) * sloppiness, power: guess.power * (1 - Math.abs(gaussian(random)) * 0.01), ability: when };
  }

  const flightTime = (target.pose.x - SLING.x) / Math.max(1, Math.cos(angle) * speed);
  const timing = {
    none: null, split: range(random, 0.4, 0.8), dash: range(random, 0.25, 0.7), puff: random() < 0.5 ? null : range(random, 0.75, 1.2), stomp: range(random, 0.85, 1.05), turn: above > 0 ? range(random, 1.05, 1.6) : null,
    grow: range(random, 0.5, 0.95), hop: random() < 0.5 ? range(random, 0.55, 0.95) : range(random, 1.05, 1.7), pull: range(random, 0.9, 1.3), glide: range(random, 0.3, 0.8),
  }[ability];
  const lead = ability === 'puff' ? ABILITY.puff.swellTime : 0;
  return { angle, power: power * (1 - Math.abs(gaussian(random)) * 0.01), ability: timing === null ? null : Math.max(0.15, flightTime * timing - lead) };
}

/** いくつかの手を思い浮かべ、いちばん良さそうなものを選ぶ。実際に飛ばすときは狙いが少しずれる。 */
function plan(stage: StageDef, session: Session, shots: readonly Shot[], random: Random, sloppiness: number, ideas: number): Shot {
  if (ideas <= 1) return think(session, random, sloppiness);
  let best: { shot: Shot; value: number } | null = null;
  for (let i = 0; i < ideas; i++) {
    const shot = think(session, random, 0.01);
    const after = replay(stage, [...shots, shot]);
    const value = (after.result?.score ?? after.score) + (after.phase === 'cleared' ? 1e6 : 0);
    if (!best || value > best.value) best = { shot, value };
  }
  return { ...best!.shot, angle: best!.shot.angle + gaussian(random) * sloppiness };
}

/** 1 ステージを最後まで遊ぶ。ideas は、1 回飛ばす前に頭の中で試す手の数。 */
function playOnce(stage: StageDef, random: Random, sloppiness: number, ideas: number): Play {
  const session = new Session(stage);
  const shots: Shot[] = [];
  while (session.phase === 'ready') {
    const shot = plan(stage, session, shots, random, sloppiness, ideas);
    shots.push(shot);
    fly(session, shot);
  }
  return { shots, cleared: session.result?.cleared ?? false, score: session.result?.score ?? 0, gimmicks: usedGimmicks(stage, session) };
}

/** 花火・太鼓・鐘・雪玉などのうち、実際に働いたもの。 */
function usedGimmicks(stage: StageDef, session: Session): Set<string> {
  const used = new Set<string>();
  for (const event of session.drainEvents()) {
    if (event.type === 'blast' && event.cause === 'firework') used.add('花火');
    if (event.type === 'drum') used.add('太鼓');
    if (event.type === 'pop') used.add('風船');
    if (event.type === 'warp') used.add('鳥居');
    if (event.type === 'erupt') used.add('温泉');
    if (event.type === 'zap') used.add('雷');
  }
  for (const piece of stage.layout.pieces) {
    if (piece.type === 'bell' && session.world.entities.some((e) => e.kind === 'bell' && e.pose.y < piece.y - 1)) used.add('鐘');
    if (piece.type === 'ball' && !session.world.entities.some((e) => e.kind === 'block' && e.shape.form === 'ball' && e.pose.x < piece.x + 3)) used.add(MATERIALS[piece.material].name);
  }
  return used;
}

const round = (value: number): number => Math.round(value * 1000) / 1000;

/** 桁を丸めた飛ばし方。丸めたあとでもクリアできるものだけを記録に使う。 */
function roundShots(shots: readonly Shot[]): Shot[] {
  return shots.map((s) => ({ angle: round(s.angle), power: round(s.power), ability: s.ability === null ? null : round(s.ability) }));
}

function percentile(sorted: readonly number[], p: number): number {
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))] ?? 0;
}

/** 番号から、調べるステージかおだいを探す。 */
function targetOf(id: string): StageDef {
  if (!id.startsWith('d')) return findStage(id as StageId);
  const challenge = CHALLENGES[Number(id.slice(1)) - 1];
  if (!challenge) throw new Error(`おだい ${id} はありません`);
  return challengeStage(challenge);
}

/** 1 ステージを調べて 1 行で出す。 */
function report(id: string, plays: number): void {
  const stage = targetOf(id);
  const random = createRandom([...id].reduce((seed, c) => seed * 31 + c.charCodeAt(0), 7));
  // 初めて遊ぶ人は何となく狙って 3 度くらい外す。慣れた人は少し考えて、1.2 度くらい外す
  const beginner = Array.from({ length: plays }, () => playOnce(stage, random, 0.052, 1));
  const skilled = Array.from({ length: Math.ceil(plays / 3) }, () => playOnce(stage, random, 0.021, 4));
  const rate = (list: Play[]): string => `${Math.round((list.filter((p) => p.cleared).length / list.length) * 100)}%`.padStart(4);
  const wins = [...beginner, ...skilled].filter((p) => p.cleared).sort((a, b) => b.score - a.score);
  // 星の基準は、慣れた人の得点の広がりから決める
  const scores = skilled.filter((p) => p.cleared).map((p) => p.score).sort((a, b) => a - b);
  const gimmicks = [...new Set(wins.flatMap((p) => [...p.gimmicks]))].map((g) => `${g}${Math.round((wins.filter((p) => p.gimmicks.has(g)).length / wins.length) * 100)}%`);
  const verified = wins.map((p) => ({ ...p, shots: roundShots(p.shots) })).filter((p, i) => i < 40 && replay(stage, p.shots).result?.cleared);
  console.log(JSON.stringify({
    id, beginner: rate(beginner), skilled: rate(skilled),
    // 慣れた人が、クリアまでに飛ばした数の平均
    shots: Math.round((skilled.filter((p) => p.cleared).reduce((sum, p) => sum + p.shots.length, 0) / Math.max(1, scores.length)) * 10) / 10,
    p10: percentile(scores, 0.1), p50: percentile(scores, 0.5), p80: percentile(scores, 0.8), best: wins[0]?.score ?? 0, gimmicks,
    solutions: verified.slice(0, 3).map((p) => p.shots),
  }));
}

/** 入口。 */
export async function main(args: string[]): Promise<void> {
  const plays = Number(args.find((a) => a.startsWith('--plays='))?.slice(8) ?? 120);
  const all = args.includes('--daily') ? CHALLENGES.map((_, i) => `d${i + 1}`) : STAGES.map((s) => s.id as string);
  const chosen = args.filter((a) => !a.startsWith('--'));
  const ids = chosen.length > 0 ? chosen : all;
  if (args.includes('--single')) {
    report(ids[0]!, plays);
    return;
  }
  // 1 ステージごとに別のプロセスで、使えるだけの CPU を使って調べる
  const queue = [...ids];
  const results = new Map<string, string>();
  const work = async (): Promise<void> => {
    for (let id = queue.shift(); id; id = queue.shift()) {
      const current = id;
      await new Promise<void>((resolve) => {
        const child = spawn(process.execPath, ['scripts/run.mjs', 'scripts/solve.ts', current, '--single', `--plays=${plays}`], { stdio: ['ignore', 'pipe', 'inherit'] });
        let output = '';
        child.stdout.on('data', (chunk) => (output += chunk));
        child.on('close', () => {
          results.set(current, output.trim());
          resolve();
        });
      });
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, availableParallelism() - 2) }, work));
  const lines = ids.flatMap((id) => results.get(id) ?? []);
  for (const line of lines) console.log(line);
  if (!args.includes('--write')) return;
  writeSolutions(SOLUTIONS_FILE, lines.filter((line) => !line.startsWith('{"id":"d')));
  writeSolutions(DAILY_FILE, lines.filter((line) => line.startsWith('{"id":"d')));
}

const SOLUTIONS_FILE = 'src/game/stages/solutions.json';
const DAILY_FILE = 'src/rewards/dailySolutions.json';

/** 攻略の記録を書き出す。調べなかったステージの記録は残す。 */
function writeSolutions(file: string, lines: readonly string[]): void {
  if (lines.length === 0) return;
  const solutions = JSON.parse(readFileSync(file, 'utf8')) as Record<string, Shot[][]>;
  for (const line of lines) {
    const result = JSON.parse(line) as { id: string; solutions: Shot[][] };
    solutions[result.id] = result.solutions;
  }
  const body = Object.entries(solutions).sort(([a], [b]) => a.localeCompare(b, 'en', { numeric: true }))
    .map(([id, list]) => `  "${id}": [\n${list.map((shots) => `    ${JSON.stringify(shots)}`).join(',\n')}\n  ]`);
  writeFileSync(file, `{\n${body.join(',\n')}\n}\n`);
}
