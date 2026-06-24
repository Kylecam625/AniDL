import type { Express, NextFunction, Request, Response } from 'express';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import path from 'node:path';
import type { AppStore } from './store.js';

const MIME_BY_EXTENSION: Record<string, string> = {
  '.mp4': 'video/mp4',
  '.m4v': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.mkv': 'video/x-matroska',
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
  '.aac': 'audio/aac',
  '.alac': 'audio/mp4',
  '.flac': 'audio/flac',
  '.wav': 'audio/wav',
  '.opus': 'audio/ogg',
  '.ogg': 'audio/ogg'
};

interface ByteRange {
  start: number;
  end: number;
}

function encodedFilename(filePath: string): string {
  return encodeURIComponent(path.basename(filePath)).replace(/[!'()*]/g, character =>
    `%${character.charCodeAt(0).toString(16).toUpperCase()}`
  );
}

function parseRange(header: string, size: number): ByteRange | null {
  if (!header.startsWith('bytes=') || header.includes(',')) return null;

  const [startText = '', endText = ''] = header.slice(6).split('-', 2);
  if (!startText && !endText) return null;

  let start: number;
  let end: number;

  if (!startText) {
    const suffixLength = Number(endText);
    if (!Number.isInteger(suffixLength) || suffixLength <= 0) return null;
    start = Math.max(size - suffixLength, 0);
    end = size - 1;
  } else {
    start = Number(startText);
    end = endText ? Number(endText) : size - 1;
  }

  if (!Number.isInteger(start) || !Number.isInteger(end)) return null;
  if (start < 0 || end < start || start >= size) return null;

  return { start, end: Math.min(end, size - 1) };
}

function findHistoryFile(store: AppStore, id: string): string {
  const item = store.history.find(entry => entry.id === id);
  if (!item) throw new Error('That media item is not in AniDL history.');
  return path.resolve(item.filePath);
}

async function sendMedia(
  store: AppStore,
  req: Request,
  res: Response,
  next: NextFunction,
  headOnly: boolean
): Promise<void> {
  try {
    const filePath = findHistoryFile(store, String(req.params.id));
    const fileInfo = await stat(filePath);
    if (!fileInfo.isFile()) throw new Error('The downloaded media file no longer exists.');

    const size = fileInfo.size;
    const mimeType = MIME_BY_EXTENSION[path.extname(filePath).toLowerCase()] ?? 'application/octet-stream';
    const rangeHeader = req.headers.range;

    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('Content-Type', mimeType);
    res.setHeader('Content-Disposition', `inline; filename*=UTF-8''${encodedFilename(filePath)}`);
    res.setHeader('Content-Encoding', 'identity');

    if (!rangeHeader) {
      res.status(200);
      res.setHeader('Content-Length', String(size));
      if (headOnly) {
        res.end();
        return;
      }

      const stream = createReadStream(filePath);
      stream.on('error', error => {
        if (res.headersSent) res.destroy(error);
        else next(error);
      });
      res.on('close', () => {
        if (!res.writableEnded) stream.destroy();
      });
      stream.pipe(res);
      return;
    }

    const range = parseRange(rangeHeader, size);
    if (!range) {
      res.status(416);
      res.setHeader('Content-Range', `bytes */${size}`);
      res.end();
      return;
    }

    const chunkLength = range.end - range.start + 1;
    res.status(206);
    res.setHeader('Content-Range', `bytes ${range.start}-${range.end}/${size}`);
    res.setHeader('Content-Length', String(chunkLength));

    if (headOnly) {
      res.end();
      return;
    }

    const stream = createReadStream(filePath, { start: range.start, end: range.end });
    stream.on('error', error => {
      if (res.headersSent) res.destroy(error);
      else next(error);
    });
    res.on('close', () => {
      if (!res.writableEnded) stream.destroy();
    });
    stream.pipe(res);
  } catch (error) {
    next(error);
  }
}

export function registerMediaRoutes(app: Express, store: AppStore): void {
  app.head('/api/media/:id', (req, res, next) => {
    void sendMedia(store, req, res, next, true);
  });

  app.get('/api/media/:id', (req, res, next) => {
    void sendMedia(store, req, res, next, false);
  });
}
