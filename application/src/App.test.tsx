import { act, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from './App';
import { MockMidiProvider } from './infrastructure/midi/mockMidiProvider';

describe('App starter shell', () => {
  it('displays connected devices, active notes, and sustain state from MockMidiProvider', async () => {
    const provider = new MockMidiProvider();

    render(<App initialProvider={provider} />);

    expect(await screen.findByTestId('midi-status')).toHaveAttribute('data-status', 'ready');
    expect(screen.getByTestId('midi-mode')).toHaveTextContent('Mock MIDI');

    act(() => {
      provider.connectDevice({ name: 'Stage Piano 88' });
      provider.emitNoteOn(60, 100);
      provider.emitNoteOn(64, 90);
      provider.emitSustain(true);
    });

    expect(screen.getByTestId('midi-devices')).toHaveTextContent('Stage Piano 88');
    expect(screen.getByTestId('active-note-60')).toHaveTextContent('C4');
    expect(screen.getByTestId('active-note-64')).toHaveTextContent('E4');
    expect(screen.getByTestId('sustain-status')).toHaveAttribute('data-pressed', 'true');

    act(() => {
      provider.emitNoteOff(60);
      provider.emitSustain(false);
    });

    expect(screen.queryByTestId('active-note-60')).not.toBeInTheDocument();
    expect(screen.getByTestId('active-note-64')).toHaveTextContent('E4');
    expect(screen.getByTestId('sustain-status')).toHaveAttribute('data-pressed', 'false');
  });
});
