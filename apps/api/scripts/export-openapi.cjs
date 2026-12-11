const { writeFile } = require('node:fs/promises');
const { resolve } = require('node:path');
const { AuthService } = require('@thallesp/nestjs-better-auth');
const { createApp, openApiModules } = require('../dist/src/main.js');
const { buildOpenApi } = require('../dist/src/system/openapi.js');

async function exportSpecification() {
  const app = await createApp();
  try {
    await app.init();
    const auth = await app.get(AuthService).instance.$context;
    const spec = buildOpenApi(
      app,
      auth.authCookies.sessionToken.name,
      openApiModules,
    );
    await writeFile(
      resolve(__dirname, '../openapi.json'),
      JSON.stringify(spec, null, 2) + '\n',
    );
    process.stdout.write('Wrote apps/api/openapi.json\n');
  } finally {
    await app.close();
  }
}

void exportSpecification().catch((error) => {
  process.stderr.write('OpenAPI export failed (' + error.name + ').\n');
  process.exitCode = 1;
});
