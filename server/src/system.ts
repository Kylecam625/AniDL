import os from 'node:os';
import { spawn } from 'node:child_process';
import type { DownloadManager } from './download-manager.js';
import type { SystemMetrics } from './types.js';

interface CpuSnapshot { idle: number; total: number }

function readCpu(): CpuSnapshot {
  let idle = 0;
  let total = 0;
  for (const cpu of os.cpus()) {
    idle += cpu.times.idle;
    total += Object.values(cpu.times).reduce((sum, value) => sum + value, 0);
  }
  return { idle, total };
}

export class MetricsSampler {
  private previous = readCpu();

  constructor(private readonly downloads: DownloadManager) {}

  sample(): SystemMetrics {
    const current = readCpu();
    const idleDelta = current.idle - this.previous.idle;
    const totalDelta = current.total - this.previous.total;
    this.previous = current;
    const cpuPercent = totalDelta > 0 ? (1 - idleDelta / totalDelta) * 100 : 0;
    const speed = this.downloads.getActiveSpeed();
    const counts = this.downloads.getCounts();
    return {
      cpuPercent: Math.max(0, Math.min(100, cpuPercent)),
      activeSpeedBytesPerSecond: speed,
      diskWriteBytesPerSecond: speed,
      activeDownloads: counts.active,
      queuedDownloads: counts.queued,
      timestamp: Date.now()
    };
  }
}

export function openPath(target: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const command = process.platform === 'darwin' ? 'open' : process.platform === 'win32' ? 'explorer.exe' : 'xdg-open';
    const child = spawn(command, [target], { detached: true, stdio: 'ignore', windowsHide: true });
    child.once('error', reject);
    child.once('spawn', () => {
      child.unref();
      resolve();
    });
  });
}
