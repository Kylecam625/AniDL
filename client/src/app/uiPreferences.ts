export type EffectsLevel = 'off' | 'balanced' | 'high';
export type MotionMode = 'system' | 'reduced';

export interface StoredUiPreferences {
  effectsLevel: EffectsLevel;
  motionMode: MotionMode;
  compactTelemetry: boolean;
}

export const UI_PREFERENCES_KEY = 'anidl.ui.v1';

export const DEFAULT_UI_PREFERENCES: StoredUiPreferences = {
  effectsLevel: 'balanced',
  motionMode: 'system',
  compactTelemetry: true
};

type PreferenceStorage = Pick<Storage, 'getItem' | 'setItem'>;

function isEffectsLevel(value: unknown): value is EffectsLevel {
  return value === 'off' || value === 'balanced' || value === 'high';
}

function isMotionMode(value: unknown): value is MotionMode {
  return value === 'system' || value === 'reduced';
}

function sanitizePreferences(value: unknown): StoredUiPreferences {
  if (!value || typeof value !== 'object') return DEFAULT_UI_PREFERENCES;
  const record = value as Record<string, unknown>;
  return {
    effectsLevel: isEffectsLevel(record.effectsLevel) ? record.effectsLevel : DEFAULT_UI_PREFERENCES.effectsLevel,
    motionMode: isMotionMode(record.motionMode) ? record.motionMode : DEFAULT_UI_PREFERENCES.motionMode,
    compactTelemetry: typeof record.compactTelemetry === 'boolean' ? record.compactTelemetry : DEFAULT_UI_PREFERENCES.compactTelemetry
  };
}

export function readUiPreferences(storage: PreferenceStorage = window.localStorage): StoredUiPreferences {
  try {
    const raw = storage.getItem(UI_PREFERENCES_KEY);
    return raw ? sanitizePreferences(JSON.parse(raw)) : DEFAULT_UI_PREFERENCES;
  } catch {
    return DEFAULT_UI_PREFERENCES;
  }
}

export function saveUiPreferences(
  storage: PreferenceStorage,
  patch: Partial<StoredUiPreferences>
): StoredUiPreferences {
  const next = sanitizePreferences({ ...readUiPreferences(storage), ...patch });
  storage.setItem(UI_PREFERENCES_KEY, JSON.stringify(next));
  return next;
}

export function resolveEffectiveMotion({
  motionMode,
  systemReduced
}: {
  motionMode: MotionMode;
  systemReduced: boolean;
}): boolean {
  return systemReduced || motionMode === 'reduced';
}
