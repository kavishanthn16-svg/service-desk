import { spawn } from 'node:child_process';
import path from 'node:path';
import { loadRootEnv, rootDir } from './load-root-env.mjs';

loadRootEnv();

const prismaEntrypoint = path.join(rootDir, 'node_modules', 'prisma', 'build', 'index.js');
const child = spawn(process.execPath, [prismaEntrypoint, ...process.argv.slice(2)], {
  cwd: path.join(rootDir, 'apps', 'api'),
  env: process.env,
  stdio: 'inherit',
});

child.on('exit', (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  else process.exit(code ?? 1);
});
