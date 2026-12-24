import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { loadRootEnv, rootDir } from './load-root-env.mjs';

loadRootEnv();

const url = process.env.DATABASE_URL;
if (!url) {
  console.error('Refusing demo reset: DATABASE_URL is not set.');
  process.exit(1);
}

const databaseName = new URL(url).pathname.replace(/^\//, '');
if (databaseName !== 'service_desk_demo') {
  console.error(
    `Refusing demo reset for database '${databaseName}'. Only service_desk_demo is disposable.`,
  );
  process.exit(1);
}

const result = spawnSync(
  process.execPath,
  [path.join(rootDir, 'scripts', 'prisma-cli.mjs'), 'migrate', 'reset', '--force'],
  {
    cwd: rootDir,
    stdio: 'inherit',
    env: { ...process.env, DATABASE_URL: url },
  },
);
process.exit(result.status ?? 1);
