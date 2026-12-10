import type { MidiDeviceInfo, MidiProviderMode } from '@/domain/midi/types';
import type { MockMidiProvider } from './mockMidiProvider';

export interface PianoTrainerMidiBridge {
  connectDevice: (device?: Partial<MidiDeviceInfo>) => MidiDeviceInfo;
  disconnectDevice: (deviceId: string) => void;
  noteOn: (note: number, velocity?: number, channel?: number) => void;
  noteOff: (note: number, channel?: number) => void;
  sustain: (pressed: boolean, channel?: number) => void;
  getDevices: () => MidiDeviceInfo[];
  reset: () => void;
}

declare global {
  interface Window {
    __PIANO_TRAINER_MIDI__?: PianoTrainerMidiBridge;
  }
}

export function resolveInitialMidiMode(search: string): MidiProviderMode {
  const params = new URLSearchParams(search);
  return params.get('midi') === 'mock' ? 'mock' : 'web';
}

export function attachMidiTestBridge(provider: MockMidiProvider): () => void {
  if (typeof window === 'undefined') {
    return () => {};
  }

  window.__PIANO_TRAINER_MIDI__ = {
    connectDevice: (device) => provider.connectDevice(device),
    disconnectDevice: (deviceId) => provider.disconnectDevice(deviceId),
    noteOn: (note, velocity = 100, channel = 0) => {
      provider.emitNoteOn(note, velocity, { channel });
    },
    noteOff: (note, channel = 0) => {
      provider.emitNoteOff(note, { channel });
    },
    sustain: (pressed, channel = 0) => {
      provider.emitSustain(pressed, { channel });
    },
    getDevices: () => provider.getDevices(),
    reset: () => provider.reset(),
  };

  return () => {
    delete window.__PIANO_TRAINER_MIDI__;
  };
}
