import { appendFile, readFile, stat, truncate } from 'node:fs/promises';
import { ensureDirectory } from './utils.js';
import { DATA_DIR, LOG_FILE } from './paths.js';

const MAX_LOG_BYTES = 2_000_000;
let queue = Promise.resolve();

export async function log(level: 'INFO' | 'WARN' | 'ERROR', message: string): Promise<void> {
  const clean = message.replace(/[\r\n]+/g, ' ').slice(0, 4_000);
  const line = `${new Date().toISOString()} [${level}] ${clean}\n`;
  queue = queue.then(async () => {
    await ensureDirectory(DATA_DIR);
    try {
      const info = await stat(LOG_FILE);
      if (info.size > MAX_LOG_BYTES) await truncate(LOG_FILE, 0);
    } catch {
      // First log entry.
    }
    await appendFile(LOG_FILE, line, 'utf8');
  }).catch(() => undefined);
  await queue;
}

export async function readLogTail(maxLines = 250): Promise<string[]> {
  try {
    const text = await readFile(LOG_FILE, 'utf8');
    return text.split(/\r?\n/).filter(Boolean).slice(-maxLines);
  } catch {
    return [];
  }
}
