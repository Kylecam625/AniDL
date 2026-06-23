import os from 'node:os';
import path from 'node:path';
import type { HistoryItem, Settings } from './types.js';
import { HISTORY_FILE, SETTINGS_FILE } from './paths.js';
import { normalizeAudioFormat, normalizeVideoFormat } from './output-formats.js';
import { readJson, writeJsonAtomic } from './utils.js';

const DEFAULT_SETTINGS: Settings = {
  downloadDirectory: path.join(os.homedir(), 'Downloads', 'AniDL'),
  highSpeed: true,
  concurrentFragments: 16,
  filenameTemplate: '%(title).180B [%(id)s].%(ext)s',
  embedMetadata: true
};

export class AppStore {
  settings: Settings = { ...DEFAULT_SETTINGS };
  history: HistoryItem[] = [];

  async load(): Promise<void> {
    const loadedSettings = await readJson<Partial<Settings>>(SETTINGS_FILE, {});
    this.settings = this.normalizeSettings({ ...DEFAULT_SETTINGS, ...loadedSettings });
    this.history = await readJson<HistoryItem[]>(HISTORY_FILE, []);
    if (!Array.isArray(this.history)) this.history = [];
    this.history = this.history.slice(0, 100).map(item => ({
      ...item,
      videoFormat: normalizeVideoFormat(item.videoFormat),
      audioFormat: normalizeAudioFormat(item.audioFormat)
    }));
  }

  normalizeSettings(value: Partial<Settings>): Settings {
    const fragments = Number(value.concurrentFragments);
    return {
      downloadDirectory: typeof value.downloadDirectory === 'string' && value.downloadDirectory.trim()
        ? path.resolve(value.downloadDirectory.trim())
        : DEFAULT_SETTINGS.downloadDirectory,
      highSpeed: value.highSpeed !== false,
      concurrentFragments: [1, 2, 4, 8, 16, 24, 32].includes(fragments) ? fragments : 16,
      filenameTemplate: typeof value.filenameTemplate === 'string' && value.filenameTemplate.includes('%(')
        ? value.filenameTemplate.slice(0, 300)
        : DEFAULT_SETTINGS.filenameTemplate,
      embedMetadata: value.embedMetadata !== false
    };
  }

  async updateSettings(patch: Partial<Settings>): Promise<Settings> {
    this.settings = this.normalizeSettings({ ...this.settings, ...patch });
    await writeJsonAtomic(SETTINGS_FILE, this.settings);
    return this.settings;
  }

  async addHistory(item: HistoryItem): Promise<void> {
    this.history = [item, ...this.history.filter(existing => existing.id !== item.id)].slice(0, 100);
    await writeJsonAtomic(HISTORY_FILE, this.history);
  }

  async clearHistory(): Promise<void> {
    this.history = [];
    await writeJsonAtomic(HISTORY_FILE, this.history);
  }
}
