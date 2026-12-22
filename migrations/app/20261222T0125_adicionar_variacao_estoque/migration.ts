#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/7baed64dc031c18f6fd5ff640eeb8e8c4eccb3263fbf387c44a445a1d40000b9/contract';
import startContract from '../../snapshots/7baed64dc031c18f6fd5ff640eeb8e8c4eccb3263fbf387c44a445a1d40000b9/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/91c1bb5989c29494f35febcf8fc75e7d8d4a3b7c5730cca2a9833aa0fff3841d/contract';
import endContract from '../../snapshots/91c1bb5989c29494f35febcf8fc75e7d8d4a3b7c5730cca2a9833aa0fff3841d/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'MovimentacaoEstoque',
        column: col('variacaoEstoque', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
