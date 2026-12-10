import { SUSTAIN_PEDAL_CC } from '@/domain/midi/parser';
import type {
  MidiAccessStatus,
  MidiControlChangeEvent,
  MidiDeviceInfo,
  MidiDevicesListener,
  MidiMessageEvent,
  MidiMessageListener,
  MidiNoteOffEvent,
  MidiNoteOnEvent,
  MidiProvider,
} from '@/domain/midi/types';

export interface MockMidiEmitOptions {
  channel?: number;
  deviceId?: string;
  timestamp?: number;
}

const DEFAULT_DEVICE: MidiDeviceInfo = {
  id: 'mock-piano-1',
  name: 'Virtual MIDI Piano',
  manufacturer: 'Piano Trainer Mock',
  state: 'connected',
};

export class MockMidiProvider implements MidiProvider {
  readonly mode = 'mock' as const;

  private status: MidiAccessStatus = 'idle';
  private devices = new Map<string, MidiDeviceInfo>();
  private messageListeners = new Set<MidiMessageListener>();
  private deviceListeners = new Set<MidiDevicesListener>();

  async connect(): Promise<MidiAccessStatus> {
    this.status = 'ready';
    this.notifyDevices();
    return this.status;
  }

  getStatus(): MidiAccessStatus {
    return this.status;
  }

  getDevices(): MidiDeviceInfo[] {
    return Array.from(this.devices.values());
  }

  subscribeMessages(listener: MidiMessageListener): () => void {
    this.messageListeners.add(listener);
    return () => {
      this.messageListeners.delete(listener);
    };
  }

  subscribeDevices(listener: MidiDevicesListener): () => void {
    this.deviceListeners.add(listener);
    return () => {
      this.deviceListeners.delete(listener);
    };
  }

  connectDevice(partial?: Partial<MidiDeviceInfo>): MidiDeviceInfo {
    const device: MidiDeviceInfo = {
      ...DEFAULT_DEVICE,
      ...partial,
      state: 'connected',
    };
    this.devices.set(device.id, device);
    this.notifyDevices();
    return device;
  }

  disconnectDevice(deviceId: string): void {
    if (this.devices.delete(deviceId)) {
      this.notifyDevices();
    }
  }

  emitNoteOn(note: number, velocity = 100, options: MockMidiEmitOptions = {}): MidiNoteOnEvent {
    const event: MidiNoteOnEvent = {
      type: 'noteon',
      note,
      velocity,
      channel: options.channel ?? 0,
      timestamp: options.timestamp ?? performance.now(),
      deviceId: options.deviceId ?? this.getDefaultDeviceId(),
    };
    this.emit(event);
    return event;
  }

  emitNoteOff(
    note: number,
    options: MockMidiEmitOptions & { velocity?: number } = {},
  ): MidiNoteOffEvent {
    const event: MidiNoteOffEvent = {
      type: 'noteoff',
      note,
      velocity: options.velocity ?? 0,
      channel: options.channel ?? 0,
      timestamp: options.timestamp ?? performance.now(),
      deviceId: options.deviceId ?? this.getDefaultDeviceId(),
    };
    this.emit(event);
    return event;
  }

  emitSustain(pressed: boolean, options: MockMidiEmitOptions = {}): MidiControlChangeEvent {
    const event: MidiControlChangeEvent = {
      type: 'controlchange',
      controller: SUSTAIN_PEDAL_CC,
      value: pressed ? 127 : 0,
      channel: options.channel ?? 0,
      timestamp: options.timestamp ?? performance.now(),
      deviceId: options.deviceId ?? this.getDefaultDeviceId(),
    };
    this.emit(event);
    return event;
  }

  reset(): void {
    this.devices.clear();
    this.notifyDevices();
  }

  dispose(): void {
    this.messageListeners.clear();
    this.deviceListeners.clear();
    this.devices.clear();
    this.status = 'idle';
  }

  private getDefaultDeviceId(): string {
    const first = this.devices.values().next().value;
    return first ? first.id : DEFAULT_DEVICE.id;
  }

  private emit(event: MidiMessageEvent): void {
    for (const listener of this.messageListeners) {
      listener(event);
    }
  }

  private notifyDevices(): void {
    const snapshot = this.getDevices();
    for (const listener of this.deviceListeners) {
      listener(snapshot);
    }
  }
}
