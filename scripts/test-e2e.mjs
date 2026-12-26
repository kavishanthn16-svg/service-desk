import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { loadRootEnv, rootDir } from './load-root-env.mjs';

loadRootEnv();

if (!process.env.TEST_DATABASE_URL) {
  console.error('TEST_DATABASE_URL is required for E2E tests.');
  process.exit(1);
}

const apiDir = path.join(rootDir, 'apps', 'api');
const jestPath = path.join(rootDir, 'node_modules', 'jest', 'bin', 'jest.js');
const result = spawnSync(
  process.execPath,
  [jestPath, '--config', './test/jest-e2e.json', '--runInBand', ...process.argv.slice(2)],
  {
    cwd: apiDir,
    stdio: 'inherit',
    env: { ...process.env, DATABASE_URL: process.env.TEST_DATABASE_URL },
  },
);

process.exit(result.status ?? 1);
