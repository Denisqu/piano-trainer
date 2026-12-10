import { Piano, PlugZap, Radio } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { isSustainPedalPressed, midiNoteToName, SUSTAIN_PEDAL_CC } from '@/domain/midi/parser';
import type {
  MidiAccessStatus,
  MidiDeviceInfo,
  MidiProvider,
  MidiProviderMode,
} from '@/domain/midi/types';
import { MockMidiProvider } from '@/infrastructure/midi/mockMidiProvider';
import { attachMidiTestBridge, resolveInitialMidiMode } from '@/infrastructure/midi/testBridge';
import { WebMidiProvider } from '@/infrastructure/midi/webMidiProvider';

export interface AppProps {
  initialProvider?: MidiProvider;
}

const STATUS_LABELS: Record<MidiAccessStatus, string> = {
  idle: 'Подключение…',
  ready: 'Готов к работе',
  unsupported: 'Web MIDI не поддерживается браузером',
  denied: 'Доступ к MIDI запрещён',
  error: 'Ошибка инициализации MIDI',
};

export function App({ initialProvider }: AppProps) {
  const [mode, setMode] = useState<MidiProviderMode>(() =>
    initialProvider ? initialProvider.mode : resolveInitialMidiMode(window.location.search),
  );
  const [status, setStatus] = useState<MidiAccessStatus>('idle');
  const [devices, setDevices] = useState<MidiDeviceInfo[]>([]);
  const [activeNotes, setActiveNotes] = useState<number[]>([]);
  const [sustainPressed, setSustainPressed] = useState(false);

  const mockProviderRef = useRef<MockMidiProvider | null>(null);

  useEffect(() => {
    let cancelled = false;
    const ownedProvider = !initialProvider || initialProvider.mode !== mode;
    const provider: MidiProvider = ownedProvider
      ? mode === 'mock'
        ? new MockMidiProvider()
        : new WebMidiProvider()
      : initialProvider;

    const detachBridge =
      provider instanceof MockMidiProvider ? attachMidiTestBridge(provider) : () => {};
    mockProviderRef.current = provider instanceof MockMidiProvider ? provider : null;

    const unsubscribeDevices = provider.subscribeDevices((nextDevices) => {
      if (!cancelled) {
        setDevices(nextDevices);
      }
    });

    const unsubscribeMessages = provider.subscribeMessages((event) => {
      if (cancelled) {
        return;
      }

      if (event.type === 'noteon') {
        setActiveNotes((prev) =>
          prev.includes(event.note) ? prev : [...prev, event.note].sort((a, b) => a - b),
        );
      } else if (event.type === 'noteoff') {
        setActiveNotes((prev) => prev.filter((note) => note !== event.note));
      } else if (event.type === 'controlchange' && event.controller === SUSTAIN_PEDAL_CC) {
        setSustainPressed(isSustainPedalPressed(event.value));
      }
    });

    void provider.connect().then((nextStatus) => {
      if (!cancelled) {
        setStatus(nextStatus);
        setDevices(provider.getDevices());
      }
    });

    return () => {
      cancelled = true;
      unsubscribeMessages();
      unsubscribeDevices();
      detachBridge();
      mockProviderRef.current = null;
      if (ownedProvider) {
        provider.dispose();
      }
    };
  }, [initialProvider, mode]);

  const handleToggleMode = () => {
    setStatus('idle');
    setDevices([]);
    setActiveNotes([]);
    setSustainPressed(false);
    setMode((prev) => (prev === 'mock' ? 'web' : 'mock'));
  };

  const handleConnectMockDevice = () => {
    mockProviderRef.current?.connectDevice();
  };

  const handlePlaySampleNote = () => {
    const provider = mockProviderRef.current;
    if (!provider) {
      return;
    }
    if (provider.getDevices().length === 0) {
      provider.connectDevice();
    }
    provider.emitNoteOn(60, 100);
    window.setTimeout(() => {
      provider.emitNoteOff(60);
    }, 250);
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Piano className="size-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-lg font-semibold leading-tight">Piano Trainer</h1>
              <p className="text-xs text-muted-foreground">Базовый каркас SPA и MIDI-диагностика</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span
              data-testid="midi-mode"
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary px-3 py-1 text-xs font-medium text-secondary-foreground"
            >
              <Radio className="size-3.5" aria-hidden="true" />
              {mode === 'mock' ? 'Mock MIDI' : 'Web MIDI'}
            </span>
            <Button variant="outline" size="sm" onClick={handleToggleMode}>
              {mode === 'mock' ? 'Переключить на Web MIDI' : 'Переключить на Mock MIDI'}
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex max-w-4xl flex-col gap-6 px-6 py-8">
        <section
          aria-labelledby="midi-diagnostics-heading"
          className="rounded-lg border border-border bg-card p-6 shadow-xs"
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 id="midi-diagnostics-heading" className="text-base font-semibold">
              Состояние MIDI-входа
            </h2>
            <span
              data-testid="midi-status"
              data-status={status}
              className="text-sm text-muted-foreground"
            >
              {STATUS_LABELS[status]}
            </span>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-md border border-border bg-muted/40 p-4">
              <div className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Подключённые устройства
              </div>
              <ul data-testid="midi-devices" className="space-y-1 text-sm">
                {devices.length === 0 ? (
                  <li className="text-muted-foreground">Устройства не обнаружены</li>
                ) : (
                  devices.map((device) => (
                    <li key={device.id} className="flex items-center gap-2 font-medium">
                      <PlugZap className="size-4 text-primary" aria-hidden="true" />
                      <span>{device.name}</span>
                    </li>
                  ))
                )}
              </ul>
            </div>

            <div className="rounded-md border border-border bg-muted/40 p-4">
              <div className="mb-2 flex items-center justify-between text-xs font-medium uppercase tracking-wide text-muted-foreground">
                <span>Активные ноты</span>
                <span data-testid="sustain-status" data-pressed={String(sustainPressed)}>
                  Педаль: {sustainPressed ? 'нажата' : 'отпущена'}
                </span>
              </div>
              <div data-testid="active-notes" className="flex min-h-8 flex-wrap items-center gap-2">
                {activeNotes.length === 0 ? (
                  <span className="text-sm text-muted-foreground">Нет нажатых клавиш</span>
                ) : (
                  activeNotes.map((note) => (
                    <span
                      key={note}
                      data-testid={`active-note-${note}`}
                      className="rounded-md bg-primary px-2.5 py-1 text-xs font-semibold text-primary-foreground"
                    >
                      {midiNoteToName(note)}
                    </span>
                  ))
                )}
              </div>
            </div>
          </div>

          {mode === 'mock' && (
            <div className="mt-4 flex flex-wrap gap-2 border-t border-border pt-4">
              <Button variant="secondary" size="sm" onClick={handleConnectMockDevice}>
                Подключить виртуальное пианино
              </Button>
              <Button variant="default" size="sm" onClick={handlePlaySampleNote}>
                Сыграть тестовую ноту C4
              </Button>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

export default App;
