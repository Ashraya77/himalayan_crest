import { Readable } from 'node:stream';
import { StreamableFile } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';

export type Cell = string | number | Date | Prisma.Decimal | null | undefined;
export function csvCell(value: Cell) {
  if (value === undefined || value === null) return '';
  if (typeof value === 'number' || Prisma.Decimal.isDecimal(value))
    return value.toString();
  if (value instanceof Date) return value.toISOString();
  // Force text when spreadsheet clients would interpret the value as a formula.
  const text = /^[\s\uFEFF]*[=+@-]|^[\t\r\n]/.test(value) ? "'" + value : value;
  return '"' + text.replace(/"/g, '""') + '"';
}

export function csvFile(name: string, columns: string[], rows: Cell[][]) {
  function* lines() {
    yield columns.join(',') + '\r\n';
    for (const row of rows) yield row.map(csvCell).join(',') + '\r\n';
  }
  return new StreamableFile(Readable.from(lines()), {
    type: 'text/csv; charset=utf-8',
    disposition: `attachment; filename="${name}.csv"`,
  });
}
