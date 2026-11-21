import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';

const sourceDir = process.cwd();
const defaultTempDir = process.platform === 'win32'
  ? 'C:\\tmp\\danawargax-portable-build'
  : path.join(os.tmpdir(), 'danawargax-portable-build');
const tempDir = process.env.DANAWARGA_PORTABLE_BUILD_DIR || defaultTempDir;
const cacheDir = path.join(tempDir, '.npm-cache');

const copyFilter = (src) => {
  const rel = path.relative(sourceDir, src);
  if (!rel) return true;
  const parts = rel.split(path.sep);
  const blocked = new Set(['node_modules', 'dist', '.git', '.npm-cache']);
  return !parts.some(part => blocked.has(part));
};

function removeDir(target) {
  fs.rmSync(target, { recursive: true, force: true });
}

function run(cmd, args, cwd) {
  const result = spawnSync(cmd, args, {
    cwd,
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });

  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

console.log(`[build:portable] Source   : ${sourceDir}`);
console.log(`[build:portable] Temp     : ${tempDir}`);

removeDir(tempDir);
fs.mkdirSync(tempDir, { recursive: true });

fs.cpSync(sourceDir, tempDir, {
  recursive: true,
  filter: copyFilter,
});

fs.mkdirSync(cacheDir, { recursive: true });

const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';

console.log('[build:portable] Installing dependencies in temp workspace...');
run(npmCmd, ['install', '--cache', cacheDir], tempDir);

console.log('[build:portable] Running production build...');
run(npmCmd, ['run', 'build'], tempDir);

console.log('[build:portable] Syncing dist back to source workspace...');
removeDir(path.join(sourceDir, 'dist'));
fs.cpSync(path.join(tempDir, 'dist'), path.join(sourceDir, 'dist'), {
  recursive: true,
});

console.log('[build:portable] Done.');
