import { parseRawMidiMessage } from '@/domain/midi/parser';
import type {
  MidiAccessStatus,
  MidiDeviceInfo,
  MidiDevicesListener,
  MidiMessageListener,
  MidiProvider,
} from '@/domain/midi/types';

export class WebMidiProvider implements MidiProvider {
  readonly mode = 'web' as const;

  private status: MidiAccessStatus = 'idle';
  private access: MIDIAccess | null = null;
  private boundInputs = new Map<string, MIDIInput>();
  private messageListeners = new Set<MidiMessageListener>();
  private deviceListeners = new Set<MidiDevicesListener>();

  async connect(): Promise<MidiAccessStatus> {
    if (typeof navigator === 'undefined' || typeof navigator.requestMIDIAccess !== 'function') {
      this.status = 'unsupported';
      this.notifyDevices();
      return this.status;
    }

    try {
      const access = await navigator.requestMIDIAccess();
      this.access = access;
      this.status = 'ready';
      this.syncInputs();
      access.onstatechange = () => {
        this.syncInputs();
      };
      return this.status;
    } catch (error) {
      if (
        error instanceof DOMException &&
        (error.name === 'SecurityError' || error.name === 'NotAllowedError')
      ) {
        this.status = 'denied';
      } else {
        this.status = 'error';
      }
      this.notifyDevices();
      return this.status;
    }
  }

  getStatus(): MidiAccessStatus {
    return this.status;
  }

  getDevices(): MidiDeviceInfo[] {
    if (!this.access) {
      return [];
    }

    const devices: MidiDeviceInfo[] = [];
    for (const input of this.access.inputs.values()) {
      devices.push({
        id: input.id,
        name: input.name ?? 'Unnamed MIDI Input',
        manufacturer: input.manufacturer ?? '',
        state: input.state === 'connected' ? 'connected' : 'disconnected',
      });
    }
    return devices;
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

  dispose(): void {
    if (this.access) {
      this.access.onstatechange = null;
    }
    for (const input of this.boundInputs.values()) {
      input.onmidimessage = null;
    }
    this.boundInputs.clear();
    this.messageListeners.clear();
    this.deviceListeners.clear();
    this.access = null;
    this.status = 'idle';
  }

  private syncInputs(): void {
    if (!this.access) {
      return;
    }

    const currentIds = new Set<string>();

    for (const input of this.access.inputs.values()) {
      currentIds.add(input.id);
      if (!this.boundInputs.has(input.id)) {
        input.onmidimessage = (event: MIDIMessageEvent) => {
          if (!event.data) {
            return;
          }
          const parsed = parseRawMidiMessage(event.data, event.timeStamp, input.id);
          if (!parsed) {
            return;
          }
          for (const listener of this.messageListeners) {
            listener(parsed);
          }
        };
        this.boundInputs.set(input.id, input);
      }
    }

    for (const [id, input] of this.boundInputs.entries()) {
      if (!currentIds.has(id)) {
        input.onmidimessage = null;
        this.boundInputs.delete(id);
      }
    }

    this.notifyDevices();
  }

  private notifyDevices(): void {
    const snapshot = this.getDevices();
    for (const listener of this.deviceListeners) {
      listener(snapshot);
    }
  }
}
