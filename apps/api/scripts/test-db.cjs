const { execFileSync } = require('node:child_process');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const dotenv = require('dotenv');

const apiDirectory = path.resolve(__dirname, '..');
const repositoryDirectory = path.resolve(apiDirectory, '../..');
const environmentPath = path.join(repositoryDirectory, '.env.test');
const environment = dotenv.parse(readFileSync(environmentPath));
const databaseUrl = environment.AUTH_TEST_DATABASE_URL;

if (!databaseUrl || !URL.canParse(databaseUrl)) {
  throw new Error('AUTH_TEST_DATABASE_URL is missing or invalid in .env.test.');
}

const parsedDatabaseUrl = new URL(databaseUrl);
if (
  parsedDatabaseUrl.protocol !== 'mysql:' ||
  parsedDatabaseUrl.hostname !== '127.0.0.1' ||
  parsedDatabaseUrl.port !== '3307' ||
  parsedDatabaseUrl.pathname !== '/himalayan_crest_test' ||
  parsedDatabaseUrl.username !== 'himalayan_crest_test' ||
  !environment.TEST_DB_ROOT_PASSWORD ||
  !environment.TEST_DB_PASSWORD ||
  !environment.BETTER_AUTH_SECRET ||
  environment.BETTER_AUTH_SECRET.length < 32
) {
  throw new Error(
    '.env.test must contain secure credentials for the isolated MariaDB test service.',
  );
}

function compose(args) {
  execFileSync(
    'docker',
    ['compose', '--env-file', environmentPath, '--profile', 'test', ...args],
    { cwd: repositoryDirectory, stdio: 'inherit' },
  );
}

function run(command, args, extraEnvironment = {}) {
  execFileSync(command, args, {
    cwd: apiDirectory,
    stdio: 'inherit',
    env: {
      ...process.env,
      NODE_OPTIONS: [process.env.NODE_OPTIONS, '--experimental-vm-modules']
        .filter(Boolean)
        .join(' '),
      AUTH_TEST_DATABASE_URL: databaseUrl,
      BETTER_AUTH_SECRET: environment.BETTER_AUTH_SECRET,
      BETTER_AUTH_URL: environment.BETTER_AUTH_URL,
      BETTER_AUTH_TRUSTED_ORIGINS: environment.BETTER_AUTH_TRUSTED_ORIGINS,
      ...extraEnvironment,
    },
  });
}

async function main() {
  const action = process.argv[2];
  if (action === 'up') {
    compose(['up', '-d', '--wait', 'test-db']);
    return;
  }
  if (action === 'stop') {
    compose(['stop', 'test-db']);
    return;
  }
  if (action === 'migrate') {
    run(
      'npm',
      [
        'exec',
        '--',
        'prisma',
        'migrate',
        'deploy',
        '--config',
        'prisma7.config.ts',
      ],
      { DATABASE_URL: databaseUrl, SHADOW_DATABASE_URL: '' },
    );
    return;
  }
  if (['auth', 'catalog', 'integration', 'coverage'].includes(action)) {
    compose(['up', '-d', '--wait', 'test-db']);
    run(
      'npm',
      [
        'exec',
        '--',
        'prisma',
        'migrate',
        'deploy',
        '--config',
        'prisma7.config.ts',
      ],
      { DATABASE_URL: databaseUrl, SHADOW_DATABASE_URL: '' },
    );
    const testArguments = [
      'exec',
      '--',
      'jest',
      '--config',
      './test/jest-e2e.json',
      '--runInBand',
    ];
    if (action === 'coverage') testArguments.push('--coverage');
    if (action === 'auth' || action === 'catalog') {
      testArguments.push('--runTestsByPath', `test/${action}.e2e-spec.mts`);
    }
    run('npm', testArguments);
    return;
  }
  throw new Error(
    'Usage: node scripts/test-db.cjs up|stop|migrate|auth|catalog|integration|coverage',
  );
}

main().catch((error) => {
  process.stderr.write(`${error.message}\n`);
  process.exitCode = 1;
});
