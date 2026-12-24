import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { loadRootEnv, rootDir } from './load-root-env.mjs';

loadRootEnv();

const url = process.env.TEST_DATABASE_URL;
if (!url) {
  console.error(
    'TEST_DATABASE_URL is required. Set it to the isolated service_desk_test database.',
  );
  process.exit(1);
}

const prismaCli = path.join(rootDir, 'scripts', 'prisma-cli.mjs');
const env = { ...process.env, DATABASE_URL: url };

for (const args of [
  ['migrate', 'deploy'],
  ['db', 'seed'],
]) {
  const result = spawnSync(process.execPath, [prismaCli, ...args], {
    cwd: rootDir,
    stdio: 'inherit',
    env,
  });
  if (result.status !== 0) process.exit(result.status ?? 1);
}
