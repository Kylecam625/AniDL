import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_UI_PREFERENCES,
  readUiPreferences,
  resolveEffectiveMotion,
  saveUiPreferences,
  type StoredUiPreferences
} from '../app/uiPreferences';

export function useMotionPreferences() {
  const [preferences, setPreferences] = useState<StoredUiPreferences>(DEFAULT_UI_PREFERENCES);
  const [systemReduced, setSystemReduced] = useState(false);

  useEffect(() => {
    setPreferences(readUiPreferences());

    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const applySystemMotion = () => setSystemReduced(query.matches);
    applySystemMotion();
    query.addEventListener('change', applySystemMotion);
    return () => query.removeEventListener('change', applySystemMotion);
  }, []);

  const updatePreferences = useCallback((patch: Partial<StoredUiPreferences>) => {
    setPreferences(saveUiPreferences(window.localStorage, patch));
  }, []);

  const reducedMotion = useMemo(() => resolveEffectiveMotion({
    motionMode: preferences.motionMode,
    systemReduced
  }), [preferences.motionMode, systemReduced]);

  return {
    preferences,
    reducedMotion,
    updatePreferences
  };
}
