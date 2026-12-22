import { describe, expect, it, vi } from 'vitest';
import type { GameEvent } from '../game/events';
import { deviceVibrate, Haptics } from './haptics';

const hit = (strength: number, mochi: boolean): GameEvent => ({ type: 'impact', x: 0, y: 0, strength, surface: 'wood', mochi: (mochi ? {} : null) as never });

describe('振動', () => {
  it('もちうさが強く当たったときだけ、手に伝える', () => {
    const vibrate = vi.fn();
    const haptics = new Haptics({ vibration: true }, vibrate);
    haptics.handle(hit(0.2, true));
    haptics.handle(hit(0.9, false));
    expect(vibrate).not.toHaveBeenCalled();
    haptics.handle(hit(0.9, true));
    haptics.handle({ type: 'victory' });
    expect(vibrate).toHaveBeenCalledTimes(2);
  });

  it('設定で切ると、すぐに止まる', () => {
    const vibrate = vi.fn();
    const settings = { vibration: true };
    const haptics = new Haptics(settings, vibrate);
    settings.vibration = false;
    haptics.handle({ type: 'victory' });
    expect(vibrate).not.toHaveBeenCalled();
  });

  it('使えない端末では、何もしない', () => {
    const haptics = new Haptics({ vibration: true }, null);
    expect(haptics.supported).toBe(false);
    expect(() => haptics.handle({ type: 'victory' })).not.toThrow();
  });

  it('命令があっても、指で操作しない端末では使わない', () => {
    vi.stubGlobal('navigator', { vibrate: vi.fn(), maxTouchPoints: 0 });
    expect(deviceVibrate()).toBeNull();
    vi.stubGlobal('navigator', { vibrate: vi.fn(), maxTouchPoints: 5 });
    expect(deviceVibrate()).not.toBeNull();
    vi.unstubAllGlobals();
  });
});
