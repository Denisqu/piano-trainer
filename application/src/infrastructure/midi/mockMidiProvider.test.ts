import { describe, expect, it, vi } from 'vitest';
import { MockMidiProvider } from './mockMidiProvider';

describe('MockMidiProvider', () => {
  it('connects virtual devices and emits note and sustain events', async () => {
    const provider = new MockMidiProvider();
    const deviceListener = vi.fn();
    const messageListener = vi.fn();

    provider.subscribeDevices(deviceListener);
    provider.subscribeMessages(messageListener);

    const status = await provider.connect();
    expect(status).toBe('ready');

    const device = provider.connectDevice({ id: 'mock-1', name: 'Test Digital Piano' });
    expect(provider.getDevices()).toEqual([device]);
    expect(deviceListener).toHaveBeenLastCalledWith([device]);

    provider.emitNoteOn(60, 96, { timestamp: 100 });
    provider.emitSustain(true, { timestamp: 110 });
    provider.emitNoteOff(60, { timestamp: 200 });

    expect(messageListener).toHaveBeenNthCalledWith(1, {
      type: 'noteon',
      note: 60,
      velocity: 96,
      channel: 0,
      timestamp: 100,
      deviceId: 'mock-1',
    });
    expect(messageListener).toHaveBeenNthCalledWith(2, {
      type: 'controlchange',
      controller: 64,
      value: 127,
      channel: 0,
      timestamp: 110,
      deviceId: 'mock-1',
    });
    expect(messageListener).toHaveBeenNthCalledWith(3, {
      type: 'noteoff',
      note: 60,
      velocity: 0,
      channel: 0,
      timestamp: 200,
      deviceId: 'mock-1',
    });

    provider.disconnectDevice('mock-1');
    expect(provider.getDevices()).toEqual([]);
    provider.dispose();
  });
});
