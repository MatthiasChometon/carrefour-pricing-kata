import { spawn, type ChildProcess } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import type { StackServer } from './stack-servers.ts';

const READY_TIMEOUT_MS = 120_000;
const POLL_INTERVAL_MS = 500;

export type RunningStack = { stop: () => void };

const isUp = async (url: string): Promise<boolean> => {
  try {
    const response = await fetch(url, { redirect: 'manual' });
    return response.status < 500;
  } catch {
    return false;
  }
};

/** Polls the server's ready URL until it answers, as Playwright's `webServer.url` does. */
const waitUntilReady = async (server: StackServer, child: ChildProcess): Promise<void> => {
  const deadline = Date.now() + READY_TIMEOUT_MS;
  while (!(await isUp(server.readyUrl))) {
    if (child.exitCode !== null) {
      throw new Error(`${server.name} exited with code ${child.exitCode} before being ready`);
    }
    if (Date.now() > deadline) throw new Error(`${server.name} not ready at ${server.readyUrl}`);
    await delay(POLL_INTERVAL_MS);
  }
};

/**
 * Starts the stack outside Playwright (for the Lighthouse runner): each server is a direct child
 * `node` process, so stopping it never touches another process on the machine.
 */
export const startStack = async (servers: StackServer[]): Promise<RunningStack> => {
  const children: ChildProcess[] = [];
  const stop = (): void => {
    for (const child of children) child.kill();
  };
  try {
    for (const server of servers) {
      const child = spawn(process.execPath, server.nodeArgs, {
        cwd: server.cwd,
        env: { ...process.env, ...server.env },
        stdio: ['ignore', 'ignore', 'inherit'],
      });
      children.push(child);
      await waitUntilReady(server, child);
    }
  } catch (error) {
    stop();
    throw error;
  }
  return { stop };
};
