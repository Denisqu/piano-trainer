export type MidiProviderMode = 'web' | 'mock';

export type MidiAccessStatus = 'idle' | 'ready' | 'unsupported' | 'denied' | 'error';

export interface MidiDeviceInfo {
  id: string;
  name: string;
  manufacturer: string;
  state: 'connected' | 'disconnected';
}

export interface MidiNoteOnEvent {
  type: 'noteon';
  note: number;
  velocity: number;
  channel: number;
  timestamp: number;
  deviceId: string;
}

export interface MidiNoteOffEvent {
  type: 'noteoff';
  note: number;
  velocity: number;
  channel: number;
  timestamp: number;
  deviceId: string;
}

export interface MidiControlChangeEvent {
  type: 'controlchange';
  controller: number;
  value: number;
  channel: number;
  timestamp: number;
  deviceId: string;
}

export type MidiMessageEvent = MidiNoteOnEvent | MidiNoteOffEvent | MidiControlChangeEvent;

export type MidiMessageListener = (event: MidiMessageEvent) => void;
export type MidiDevicesListener = (devices: MidiDeviceInfo[]) => void;

export interface MidiProvider {
  readonly mode: MidiProviderMode;
  connect(): Promise<MidiAccessStatus>;
  getStatus(): MidiAccessStatus;
  getDevices(): MidiDeviceInfo[];
  subscribeMessages(listener: MidiMessageListener): () => void;
  subscribeDevices(listener: MidiDevicesListener): () => void;
  dispose(): void;
}
