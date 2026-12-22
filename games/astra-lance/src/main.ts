/** ゲームの入口（開発中の仮の形）。 */
import { StageSession } from './app/session';
import { STAGES } from './app/stages';
import { SILENT_AUDIO } from './audio/output';
import { InputManager } from './core/input';
import { createDefaultSave } from './core/storage';
import { computeViewport } from './core/viewport';
import { Autopilot } from './dev/autopilot';
import { startViewer } from './dev/viewer';
import { Graphics } from './gfx/graphics';

const canvas = document.querySelector<HTMLCanvasElement>('#view')!;
const hash = window.location.hash;
if (hash.startsWith('#viewer-')) {
  startViewer(canvas, hash.replace('#viewer-', ''));
} else {
  const query = new URLSearchParams(window.location.search);
  const gfx = new Graphics(canvas, (query.get('q') as 'high') ?? 'ultra');
  const view = computeViewport(window.innerWidth, window.innerHeight, false);
  gfx.resize(view, window.devicePixelRatio);
  const input = new InputManager();
  input.attach(canvas, () => view);
  const stage = STAGES[Number(query.get('stage') ?? '1') as 1]!;
  gfx.setTheme(stage.atmosphere.sky, stage.atmosphere.lighting);
  const session = new StageSession(stage, gfx, SILENT_AUDIO, createDefaultSave().settings);
  const pilot = query.has('auto') ? new Autopilot() : null;
  await session.prepare();
  session.start();
  let last = performance.now();
  const step = (dt: number): void => {
    session.update(dt, pilot ? pilot.decide(dt, session) : input.update());
    gfx.update(dt);
  };
  Object.assign(window, { __session: session, __gfx: gfx, __step: step });
  const at = Number(query.get('at') ?? '0');
  if (at > 0) {
    session.player.invulnerable = 1e9;
    while (session.railFlight.distance < at && session.phase !== 'boss') step(1 / 30);
  }
  const frame = (now: number): void => {
    step(Math.min(0.05, (now - last) / 1000));
    last = now;
    gfx.render();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  document.body.dataset.ready = '1';
}
