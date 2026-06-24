import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

function findProjectRoot(start: string): string {
  let current = start;
  while (true) {
    if (existsSync(path.join(current, 'package.json'))) return current;
    const parent = path.dirname(current);
    if (parent === current) throw new Error('Could not locate the AniDL project root.');
    current = parent;
  }
}

const here = path.dirname(fileURLToPath(import.meta.url));
export const ROOT_DIR = findProjectRoot(here);
export const DATA_DIR = path.join(ROOT_DIR, 'data');
export const TOOLS_DIR = path.join(ROOT_DIR, 'tools');
export const DIST_CLIENT_DIR = path.join(ROOT_DIR, 'dist', 'client');
export const SETTINGS_FILE = path.join(DATA_DIR, 'settings.json');
export const HISTORY_FILE = path.join(DATA_DIR, 'history.json');
export const LOG_FILE = path.join(DATA_DIR, 'anidl.log');
export const CAPTIONS_DIR = path.join(DATA_DIR, 'captions');
export const LOCAL_YTDLP_PATH = path.join(TOOLS_DIR, process.platform === 'win32' ? 'yt-dlp.exe' : 'yt-dlp');
