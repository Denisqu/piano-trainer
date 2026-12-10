import { describe, expect, it } from 'vitest';
import { isSustainPedalPressed, midiNoteToName, parseRawMidiMessage } from './parser';

describe('MIDI parser domain logic', () => {
  it('parses Note On messages with positive velocity', () => {
    const event = parseRawMidiMessage(new Uint8Array([0x90, 60, 100]), 12.5, 'dev-1');
    expect(event).toEqual({
      type: 'noteon',
      note: 60,
      velocity: 100,
      channel: 0,
      timestamp: 12.5,
      deviceId: 'dev-1',
    });
  });

  it('normalizes Note On with velocity 0 to Note Off', () => {
    const event = parseRawMidiMessage(new Uint8Array([0x92, 64, 0]), 25, 'dev-1');
    expect(event).toEqual({
      type: 'noteoff',
      note: 64,
      velocity: 0,
      channel: 2,
      timestamp: 25,
      deviceId: 'dev-1',
    });
  });

  it('parses Note Off and Control Change messages', () => {
    const offEvent = parseRawMidiMessage(new Uint8Array([0x80, 60, 40]), 30, 'dev-1');
    expect(offEvent).toEqual({
      type: 'noteoff',
      note: 60,
      velocity: 40,
      channel: 0,
      timestamp: 30,
      deviceId: 'dev-1',
    });

    const ccEvent = parseRawMidiMessage(new Uint8Array([0xb0, 64, 127]), 35, 'dev-1');
    expect(ccEvent).toEqual({
      type: 'controlchange',
      controller: 64,
      value: 127,
      channel: 0,
      timestamp: 35,
      deviceId: 'dev-1',
    });
  });

  it('returns null for short or unsupported MIDI messages', () => {
    expect(parseRawMidiMessage(new Uint8Array([0xf8]), 1, 'dev-1')).toBeNull();
    expect(parseRawMidiMessage(new Uint8Array([0xc0, 5, 0]), 2, 'dev-1')).toBeNull();
  });

  it('converts MIDI note numbers to scientific pitch names', () => {
    expect(midiNoteToName(21)).toBe('A0');
    expect(midiNoteToName(60)).toBe('C4');
    expect(midiNoteToName(61)).toBe('C#4');
    expect(midiNoteToName(69)).toBe('A4');
    expect(midiNoteToName(108)).toBe('C8');
    expect(() => midiNoteToName(-1)).toThrow(RangeError);
    expect(() => midiNoteToName(128)).toThrow(RangeError);
  });

  it('interprets sustain pedal threshold at CC value 64', () => {
    expect(isSustainPedalPressed(0)).toBe(false);
    expect(isSustainPedalPressed(63)).toBe(false);
    expect(isSustainPedalPressed(64)).toBe(true);
    expect(isSustainPedalPressed(127)).toBe(true);
  });
});
