import { expect, test } from '@playwright/test';

test('loads starter shell and reacts to Mock MIDI bridge events without console errors', async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });
  page.on('pageerror', (error) => {
    pageErrors.push(error.message);
  });

  await page.goto('/?midi=mock');

  await expect(page.getByRole('heading', { name: 'Piano Trainer' })).toBeVisible();
  await expect(page.getByTestId('midi-mode')).toContainText('Mock MIDI');
  await expect(page.getByTestId('midi-status')).toHaveAttribute('data-status', 'ready');

  await page.evaluate(() => {
    const bridge = window.__PIANO_TRAINER_MIDI__;
    if (!bridge) {
      throw new Error('Mock MIDI test bridge is not attached');
    }
    bridge.connectDevice({ id: 'e2e-piano', name: 'Playwright Virtual Piano' });
    bridge.noteOn(60, 110);
    bridge.noteOn(67, 105);
    bridge.sustain(true);
  });

  await expect(page.getByTestId('midi-devices')).toContainText('Playwright Virtual Piano');
  await expect(page.getByTestId('active-note-60')).toHaveText('C4');
  await expect(page.getByTestId('active-note-67')).toHaveText('G4');
  await expect(page.getByTestId('sustain-status')).toHaveAttribute('data-pressed', 'true');

  await page.evaluate(() => {
    window.__PIANO_TRAINER_MIDI__?.noteOff(60);
    window.__PIANO_TRAINER_MIDI__?.noteOff(67);
    window.__PIANO_TRAINER_MIDI__?.sustain(false);
  });

  await expect(page.getByTestId('active-notes')).toContainText('Нет нажатых клавиш');
  await expect(page.getByTestId('sustain-status')).toHaveAttribute('data-pressed', 'false');

  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
});
