import { spawnSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { chromium } from '@playwright/test';
import { prepareDatabase } from '../stack/database/prepare-database.ts';
import { stackServers } from '../stack/stack-servers.ts';
import { readStackSettings } from '../stack/stack-settings.ts';
import { startStack } from '../stack/start-stack.ts';
import { assertEveryAuditLanded } from './landed-urls.ts';
import { lhciConfig, type FormFactor, type LhciConfigInput } from './lhci-config.ts';
import { storedSessionCookieHeader } from './stored-session.ts';

const PACKAGE_DIRECTORY = join(import.meta.dirname, '..');
const WORK_DIRECTORY = join(PACKAGE_DIRECTORY, '.lighthouseci');
const REPORTS_DIRECTORY = join(PACKAGE_DIRECTORY, 'lighthouse-reports');

const lhciEntryPoint = (): string => {
  const require = createRequire(import.meta.url);
  return join(dirname(require.resolve('@lhci/cli/package.json')), 'src', 'cli.js');
};

const lhci = (command: string, configPath: string, ...flags: string[]): void => {
  const result = spawnSync(
    process.execPath,
    [lhciEntryPoint(), command, `--config=${configPath}`, ...flags],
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

type Audience = { name: string; urls: string[]; extraHeaders?: Record<string, string> };

/**
 * One form factor: the sign-in page as a visitor, then (`--additive`, so the first results stay)
 * the home and business pages signed in as a pricing manager, three runs each; then a check that
 * every audit stayed on its page, one upload and one assert over every URL against
 * lighthouse/budgets.ts.
 */
const audit = (formFactor: FormFactor, audiences: Audience[]): void => {
  rmSync(WORK_DIRECTORY, { recursive: true, force: true });
  mkdirSync(WORK_DIRECTORY, { recursive: true });
  const configs = audiences.map(({ name, urls, extraHeaders }) =>
    writeConfig(`${formFactor}.${name}`, {
      formFactor,
      urls,
      chromePath: chromium.executablePath(),
      outputDirectory: join(REPORTS_DIRECTORY, formFactor),
      ...(extraHeaders === undefined ? {} : { extraHeaders }),
    }),
  );
  configs.forEach((config, index) => {
    lhci('collect', config, ...(index === 0 ? [] : ['--additive']));
  });
  assertEveryAuditLanded(WORK_DIRECTORY);
  const [first] = configs;
  if (first !== undefined) {
    lhci('upload', first);
    lhci('assert', first);
  }
};

/** Lighthouse CI on the production build: desktop gates the budgets, mobile only warns. */
const main = async (): Promise<void> => {
  const settings = readStackSettings();
  const sessionCookie = storedSessionCookieHeader();
  await prepareDatabase(settings.databaseUrl);
  const stack = await startStack(stackServers(settings));
  try {
    const audiences: Audience[] = [
      { name: 'visitor', urls: [`${settings.frontOrigin}/en/sign-in`] },
      {
        name: 'signed-in',
        urls: [
          `${settings.frontOrigin}/en`,
          `${settings.frontOrigin}/fr`,
          `${settings.frontOrigin}/en/rules`,
          `${settings.frontOrigin}/en/rules/1`,
          `${settings.frontOrigin}/en/simulator`,
          `${settings.frontOrigin}/en/reports?from=2026-11-01&to=2026-11-30`,
        ],
        extraHeaders: { Cookie: sessionCookie },
      },
    ];
    audit('mobile', audiences);
    audit('desktop', audiences);
  } finally {
    stack.stop();
  }
};

await main();
