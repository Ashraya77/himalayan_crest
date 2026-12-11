const assert = require('node:assert/strict');
const { test } = require('node:test');
const { Prisma } = require('../dist/src/generated/prisma/client.js');
const { csvCell } = require('../dist/src/reports/csv.js');

test('CSV neutralizes text formulas and preserves signed decimals and dates', () => {
  assert.equal(
    csvCell(' \t=HYPERLINK("https://example.test")'),
    '"\' \t=HYPERLINK(""https://example.test"")"',
  );
  assert.equal(csvCell('+1'), '"\'+1"');
  assert.equal(csvCell('A, B'), '"A, B"');
  assert.equal(csvCell(new Prisma.Decimal('-1234.5678')), '-1234.5678');
  assert.equal(
    csvCell(new Date('2026-12-09T00:00:00Z')),
    '2026-12-09T00:00:00.000Z',
  );
});
