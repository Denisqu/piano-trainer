import type { MidiMessageEvent } from './types';

export const SUSTAIN_PEDAL_CC = 64;

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;

export function parseRawMidiMessage(
  data: Uint8Array,
  timestamp: number,
  deviceId: string,
): MidiMessageEvent | null {
  if (data.length < 3) {
    return null;
  }

  const statusByte = data[0];
  const data1 = data[1];
  const data2 = data[2];

  if (statusByte === undefined || data1 === undefined || data2 === undefined) {
    return null;
  }

  const command = statusByte & 0xf0;
  const channel = statusByte & 0x0f;

  if (command === 0x90) {
    if (data2 > 0) {
      return {
        type: 'noteon',
        note: data1,
        velocity: data2,
        channel,
        timestamp,
        deviceId,
      };
    }

    return {
      type: 'noteoff',
      note: data1,
      velocity: 0,
      channel,
      timestamp,
      deviceId,
    };
  }

  if (command === 0x80) {
    return {
      type: 'noteoff',
      note: data1,
      velocity: data2,
      channel,
      timestamp,
      deviceId,
    };
  }

  if (command === 0xb0) {
    return {
      type: 'controlchange',
      controller: data1,
      value: data2,
      channel,
      timestamp,
      deviceId,
    };
  }

  return null;
}

export function midiNoteToName(note: number): string {
  if (!Number.isInteger(note) || note < 0 || note > 127) {
    throw new RangeError(`MIDI note must be an integer between 0 and 127, received ${note}`);
  }

  const pitchClass = NOTE_NAMES[note % 12];
  const octave = Math.floor(note / 12) - 1;
  return `${pitchClass}${octave}`;
}

export function isSustainPedalPressed(value: number): boolean {
  return value >= 64;
}
