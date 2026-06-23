#!/usr/bin/env node
import { createHash } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { access, chmod, mkdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(SCRIPT_DIR, '..');
const TOOLS_DIR = path.join(ROOT_DIR, 'tools');
const force = process.argv.includes('--force');
const NIGHTLY_REPO = 'yt-dlp/yt-dlp-nightly-builds';
const STABLE_REPO = 'yt-dlp/yt-dlp';

const platformAsset = () => {
  if (process.platform === 'darwin') return 'yt-dlp_macos';
  if (process.platform === 'win32') return 'yt-dlp.exe';
  if (process.platform === 'linux') {
    if (process.arch === 'arm64') return 'yt-dlp_linux_aarch64';
    if (process.arch === 'x64') return 'yt-dlp_linux';
  }
  throw new Error(`Unsupported platform for automatic setup: ${process.platform}/${process.arch}. Install yt-dlp manually and make sure it is on PATH.`);
};

const outputName = process.platform === 'win32' ? 'yt-dlp.exe' : 'yt-dlp';
const outputPath = path.join(TOOLS_DIR, outputName);

function runVersion(binary) {
  return new Promise(resolve => {
    const child = spawn(binary, ['--version'], { stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true });
    let text = '';
    child.stdout.on('data', chunk => { text += chunk.toString(); });
    child.on('error', () => resolve(null));
    child.on('close', code => resolve(code === 0 ? text.trim() : null));
  });
}

async function exists(file) {
  try { await access(file); return true; }
  catch { return false; }
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 45_000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function download(url, destination) {
  const response = await fetchWithTimeout(url, {
    redirect: 'follow',
    headers: {
      'User-Agent': 'AniDL-Local/1.0',
      'Accept': 'application/octet-stream, application/vnd.github+json'
    }
  }, 120_000);
  if (!response.ok || !response.body) throw new Error(`Download failed (${response.status}) for ${url}`);
  await pipeline(Readable.fromWeb(response.body), createWriteStream(destination));
}

async function sha256(file) {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  return hash.digest('hex');
}

async function releaseMetadata(repo) {
  const response = await fetchWithTimeout(`https://api.github.com/repos/${repo}/releases/latest`, {
    headers: {
      'User-Agent': 'AniDL-Local/1.0',
      'Accept': 'application/vnd.github+json'
    }
  });
  if (!response.ok) throw new Error(`GitHub API returned ${response.status}`);
  return response.json();
}

async function installFromRepository(repo, channel, assetName, tempPath) {
  let release = null;
  try {
    release = await releaseMetadata(repo);
  } catch (error) {
    console.warn(`Could not read ${channel} release metadata (${error.message}); using GitHub's latest-download URL.`);
  }

  const asset = release?.assets?.find(item => item.name === assetName);
  const sumsAsset = release?.assets?.find(item => item.name === 'SHA2-256SUMS');
  const downloadUrl = asset?.browser_download_url ?? `https://github.com/${repo}/releases/latest/download/${assetName}`;
  await download(downloadUrl, tempPath);

  if (sumsAsset?.browser_download_url) {
    const sumsPath = path.join(TOOLS_DIR, `SHA2-256SUMS.${channel}.download`);
    await rm(sumsPath, { force: true });
    try {
      await download(sumsAsset.browser_download_url, sumsPath);
      const sumsText = await readFile(sumsPath, 'utf8');
      const expected = sumsText
        .split(/\r?\n/)
        .map(line => line.trim().split(/\s+/))
        .find(parts => parts.at(-1)?.replace(/^\*/, '') === assetName)?.[0];
      if (!expected) throw new Error(`No checksum entry was published for ${assetName}.`);
      const actual = await sha256(tempPath);
      if (actual.toLowerCase() !== expected.toLowerCase()) throw new Error('The downloaded yt-dlp checksum did not match the official SHA-256 checksum.');
      console.log('✓ Verified the official SHA-256 checksum.');
    } finally {
      await rm(sumsPath, { force: true });
    }
  } else {
    console.warn('Release metadata was unavailable, so checksum verification could not be performed automatically.');
  }

  return { channel, tag: release?.tag_name ?? 'latest', repo };
}

async function main() {
  await mkdir(TOOLS_DIR, { recursive: true });

  if (!force && await exists(outputPath)) {
    const version = await runVersion(outputPath);
    if (version) {
      console.log(`✓ yt-dlp ${version} is already installed locally.`);
      console.log('  Run npm run update:tools whenever YouTube changes break extraction.');
      return;
    }
  }

  const assetName = platformAsset();
  const tempPath = `${outputPath}.download`;
  await rm(tempPath, { force: true });
  console.log(`Installing the latest official yt-dlp nightly for ${process.platform}/${process.arch}…`);

  let source;
  try {
    try {
      source = await installFromRepository(NIGHTLY_REPO, 'nightly', assetName, tempPath);
    } catch (nightlyError) {
      await rm(tempPath, { force: true });
      console.warn(`Nightly download failed (${nightlyError.message}). Trying the official stable channel…`);
      source = await installFromRepository(STABLE_REPO, 'stable', assetName, tempPath);
    }

    if (process.platform !== 'win32') await chmod(tempPath, 0o755);
    await rm(outputPath, { force: true });
    await rename(tempPath, outputPath);
    if (process.platform !== 'win32') await chmod(outputPath, 0o755);

    const version = await runVersion(outputPath);
    if (!version) throw new Error('yt-dlp was downloaded but could not be executed.');

    const fileStat = await stat(outputPath);
    await writeFile(path.join(TOOLS_DIR, 'tool-info.json'), JSON.stringify({
      ytDlpVersion: version,
      installedAt: new Date().toISOString(),
      asset: assetName,
      bytes: fileStat.size,
      ...source
    }, null, 2));

    console.log(`✓ Installed yt-dlp ${version} from the ${source.channel} channel.`);
    console.log('✓ AniDL will use bundled FFmpeg when available, or a system FFmpeg installation.');
    console.log('\nSetup complete. Run: npm run dev');
  } catch (error) {
    await rm(tempPath, { force: true });
    console.error(`\nSetup failed: ${error.message}`);
    console.error('You can alternatively install yt-dlp with Homebrew (`brew install yt-dlp`) and AniDL will find it on PATH.');
    process.exitCode = 1;
  }
}

await main();
