import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_UI_PREFERENCES,
  readUiPreferences,
  resolveEffectiveMotion,
  saveUiPreferences,
  type StoredUiPreferences
} from './uiPreferences';

class MemoryStorage implements Pick<Storage, 'getItem' | 'setItem'> {
  readonly values = new Map<string, string>();

  getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.values.set(key, value);
  }
}

test('readUiPreferences returns balanced defaults when storage is empty or malformed', () => {
  const storage = new MemoryStorage();

  assert.deepEqual(readUiPreferences(storage), DEFAULT_UI_PREFERENCES);

  storage.setItem('anidl.ui.v1', '{bad json');

  assert.deepEqual(readUiPreferences(storage), DEFAULT_UI_PREFERENCES);
});

test('readUiPreferences sanitizes unknown persisted values', () => {
  const storage = new MemoryStorage();
  storage.setItem('anidl.ui.v1', JSON.stringify({
    effectsLevel: 'extreme',
    motionMode: 'reduced',
    compactTelemetry: false
  }));

  assert.deepEqual(readUiPreferences(storage), {
    effectsLevel: 'balanced',
    motionMode: 'reduced',
    compactTelemetry: false
  } satisfies StoredUiPreferences);
});

test('saveUiPreferences merges patches with sanitized existing preferences', () => {
  const storage = new MemoryStorage();
  storage.setItem('anidl.ui.v1', JSON.stringify({ effectsLevel: 'off', motionMode: 'system' }));

  const saved = saveUiPreferences(storage, { effectsLevel: 'high', compactTelemetry: false });

  assert.deepEqual(saved, {
    effectsLevel: 'high',
    motionMode: 'system',
    compactTelemetry: false
  } satisfies StoredUiPreferences);
  assert.equal(storage.getItem('anidl.ui.v1'), JSON.stringify(saved));
});

test('resolveEffectiveMotion makes the system reduced-motion preference authoritative', () => {
  assert.equal(resolveEffectiveMotion({ motionMode: 'system', systemReduced: false }), false);
  assert.equal(resolveEffectiveMotion({ motionMode: 'system', systemReduced: true }), true);
  assert.equal(resolveEffectiveMotion({ motionMode: 'reduced', systemReduced: false }), true);
});
