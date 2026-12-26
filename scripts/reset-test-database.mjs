import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { loadRootEnv, rootDir } from './load-root-env.mjs';

loadRootEnv();

const url = process.env.TEST_DATABASE_URL;
if (!url) {
  console.error('TEST_DATABASE_URL is required to reset the isolated test database.');
  process.exit(1);
}

const databaseName = new URL(url).pathname.replace(/^\//, '');
if (databaseName !== 'service_desk_test') {
  console.error(`Refusing test reset for database '${databaseName}'.`);
  process.exit(1);
}

const result = spawnSync(
  process.execPath,
  [path.join(rootDir, 'scripts', 'prisma-cli.mjs'), 'migrate', 'reset', '--force', '--skip-seed'],
  {
    cwd: rootDir,
    stdio: 'inherit',
    env: { ...process.env, DATABASE_URL: url },
  },
);
process.exit(result.status ?? 1);
