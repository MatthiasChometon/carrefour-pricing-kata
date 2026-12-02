import { spawnSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { chromium } from '@playwright/test';
import { prepareDatabase } from '../stack/prepare-database.ts';
import { stackServers } from '../stack/stack-servers.ts';
import { readStackSettings } from '../stack/stack-settings.ts';
import { startStack } from '../stack/start-stack.ts';
import { lhciConfig, type LhciConfigInput } from './lhci-config.ts';
import { signedInCookieHeader } from './session-cookie.ts';

const PACKAGE_DIRECTORY = join(import.meta.dirname, '..');
const WORK_DIRECTORY = join(PACKAGE_DIRECTORY, '.lighthouseci');
const REPORTS_DIRECTORY = join(PACKAGE_DIRECTORY, 'lighthouse-reports');

const lhciEntryPoint = (): string => {
  const require = createRequire(import.meta.url);
  return join(dirname(require.resolve('@lhci/cli/package.json')), 'src', 'cli.js');
};

const lhci = (command: string, configPath: string): void => {
  const result = spawnSync(
    process.execPath,
    [lhciEntryPoint(), command, `--config=${configPath}`],
    {
      cwd: PACKAGE_DIRECTORY,
      stdio: 'inherit',
    },
  );
  if (result.status !== 0) {
    throw new Error(`lhci ${command} failed with exit code ${String(result.status)}`);
  }
};

const writeConfig = (name: string, input: LhciConfigInput): string => {
  const path = join(WORK_DIRECTORY, `lighthouserc.${name}.json`);
  writeFileSync(path, JSON.stringify(lhciConfig(input), null, 2));
  return path;
};

/**
 * Lighthouse CI on the production build: the sign-in page as a visitor, then the signed-in pages
 * with the session cookie, three runs each. Both collections land in `.lighthouseci`, so one
 * assert checks every URL against lighthouse/budgets.ts.
 */
const main = async (): Promise<void> => {
  const settings = readStackSettings();
  await prepareDatabase(settings.databaseUrl);
  const stack = await startStack(stackServers(settings));
  try {
    rmSync(WORK_DIRECTORY, { recursive: true, force: true });
    mkdirSync(WORK_DIRECTORY, { recursive: true });
    const common = { chromePath: chromium.executablePath(), outputDirectory: REPORTS_DIRECTORY };
    const visitor = writeConfig('visitor', {
      ...common,
      urls: [`${settings.frontOrigin}/en/sign-in`],
    });
    const signedIn = writeConfig('signed-in', {
      ...common,
      urls: [`${settings.frontOrigin}/en`, `${settings.frontOrigin}/fr`],
      extraHeaders: { Cookie: await signedInCookieHeader(settings.frontOrigin) },
    });
    lhci('collect', visitor);
    lhci('collect', signedIn);
    lhci('upload', visitor);
    lhci('assert', visitor);
  } finally {
    stack.stop();
  }
};

await main();
