const assert = require('node:assert/strict');
const test = require('node:test');
const {
  classifyFile,
  formatReport,
  isGeneratedPath,
  isSourcePath,
  lineCount,
  summarize,
} = require('./audit-structure.cjs');

test('clasifica producción, pruebas, esquemas y migraciones con prioridad estable', () => {
  assert.equal(classifyFile('apps/backend/src/modules/inventory/service.js'), 'backend');
  assert.equal(classifyFile('apps/frontend/src/pages/Inventory.jsx'), 'frontend');
  assert.equal(classifyFile('apps/backend/test/service.test.js'), 'tests');
  assert.equal(classifyFile('apps/frontend/test/e2e/authenticated-inventory.e2e'), 'tests');
  assert.equal(classifyFile('apps/backend/prisma/schema.prisma'), 'schemas');
  assert.equal(classifyFile('apps/backend/prisma/migrations/one/migration.sql'), 'migrations');
  assert.equal(classifyFile('tools/audit-structure.test.cjs'), 'tests');
  assert.equal(classifyFile('tools/audit-structure.cjs'), 'tooling');
  assert.equal(classifyFile('infrastructure/deploy.sh'), 'infrastructure');
  assert.equal(isSourcePath('infrastructure/deploy.sh'), true);
  assert.equal(isSourcePath('apps/frontend/test/e2e/authenticated-inventory.e2e'), true);
});

test('excluye artefactos generados y cuenta líneas como wc -l', () => {
  assert.equal(isGeneratedPath('apps/frontend/dist/assets/app.js'), true);
  assert.equal(isGeneratedPath('apps/backend/prisma/generated/client/index.js'), true);
  assert.equal(isGeneratedPath('apps/backend/src/inventory.js'), false);
  assert.equal(lineCount(Buffer.from('one\ntwo\n')), 2);
  assert.equal(lineCount(Buffer.from('one\ntwo')), 1);
});

test('informa archivos por umbral y ordena los mayores', () => {
  const result = summarize([
    { path: 'a.js', content: Buffer.from('x\n'.repeat(301)) },
    { path: 'b.js', content: Buffer.from('x\n'.repeat(501)) },
    { path: 'c.js', content: Buffer.from('x\n'.repeat(20)) },
  ]);
  assert.equal(result.files, 3);
  assert.equal(result.thresholds[300], 2);
  assert.equal(result.thresholds[500], 1);
  assert.equal(result.largest[0].path, 'b.js');

  const output = formatReport({
    method: { files: 'fixture method', extensions: ['.js'], generatedExcluded: ['dist'], ignoredFiles: 'ignored' },
    baseline: { files: 1, lines: 2 },
    current: result,
    delta: { files: 2, lines: 820 },
    generatedExcludedVisible: [],
  });
  assert.match(output, /Baseline HEAD/);
  assert.match(output, />1000: 0/);
});
