import { describe, expect, it, vi } from 'vitest';
import { deviceVibrate, Haptics } from './haptics';

describe('振動', () => {
  it('つないだときは軽く、長くつないで消したときほど強く伝える', () => {
    const vibrate = vi.fn<(pattern: number | readonly number[]) => void>();
    const haptics = new Haptics({ vibration: true }, vibrate);
    const cleared = (count: number): number => {
      haptics.handle({ type: 'cleared', count, points: 0, coins: 0, combo: 1, x: 0, y: 0, source: 'chain', fever: false });
      return vibrate.mock.calls.at(-1)![0] as number;
    };
    expect(cleared(8)).toBeGreaterThan(cleared(3));
    haptics.handle({ type: 'refuse' });
    expect(vibrate).toHaveBeenCalledTimes(2);
  });

  it('設定で切ると、すぐに止まる', () => {
    const vibrate = vi.fn();
    const settings = { vibration: true };
    const haptics = new Haptics(settings, vibrate);
    settings.vibration = false;
    haptics.handle({ type: 'fever' });
    expect(vibrate).not.toHaveBeenCalled();
  });

  it('使えない端末や、指で操作しない端末では使わない', () => {
    expect(new Haptics({ vibration: true }, null).supported).toBe(false);
    vi.stubGlobal('navigator', { vibrate: vi.fn(), maxTouchPoints: 0 });
    expect(deviceVibrate()).toBeNull();
    vi.stubGlobal('navigator', { vibrate: vi.fn(), maxTouchPoints: 5 });
    expect(deviceVibrate()).not.toBeNull();
    vi.unstubAllGlobals();
  });
});
