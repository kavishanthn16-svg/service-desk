import { spawnSync } from 'node:child_process';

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

const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const result = spawnSync(
  npm,
  ['--workspace', 'apps/api', 'exec', 'prisma', 'migrate', 'reset', '--force'],
  {
    stdio: 'inherit',
    env: { ...process.env, DATABASE_URL: url },
  },
);
process.exit(result.status ?? 1);
