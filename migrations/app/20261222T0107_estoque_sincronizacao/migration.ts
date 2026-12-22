#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/7baed64dc031c18f6fd5ff640eeb8e8c4eccb3263fbf387c44a445a1d40000b9/contract';
import endContract from '../../snapshots/7baed64dc031c18f6fd5ff640eeb8e8c4eccb3263fbf387c44a445a1d40000b9/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/d2b8b96a78504b574255554d2d3b69dd3ee73e53b164b7e10155e4de0fa89a20/contract';
import startContract from '../../snapshots/d2b8b96a78504b574255554d2d3b69dd3ee73e53b164b7e10155e4de0fa89a20/contract.json' with { type: 'json' };
import {
  Migration,
  MigrationCLI,
  checkExpression,
  col,
  fn,
  lit,
  primaryKey,
  sql,
} from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'MovimentacaoEstoque',
        columns: [
          col('criadoEm', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('observacao', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('produtoId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('quantidade', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('sincronizado', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('sincronizadoEm', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('tipo', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'MovimentacaoEstoque_tipo_check_77f14c3c',
            sql`"tipo" IN ('ENTRADA', 'SAIDA_VENDA', 'AJUSTE')`,
          ),
        ],
      }),
      this.addColumn({
        schema: 'public',
        table: 'Comanda',
        column: col('sincronizado', 'bool', {
          notNull: true,
          default: lit(false),
          codecRef: { codecId: 'pg/bool@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'Comanda',
        column: col('sincronizadoEm', 'timestamptz(3)', {
          codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'Produto',
        column: col('controlarEstoque', 'bool', {
          notNull: true,
          default: lit(false),
          codecRef: { codecId: 'pg/bool@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'Produto',
        column: col('descricaoEmbalagem', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'Produto',
        column: col('estoqueAtual', 'int4', {
          notNull: true,
          default: lit(0),
          codecRef: { codecId: 'pg/int4@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'Produto',
        column: col('estoqueMinimo', 'int4', {
          notNull: true,
          default: lit(0),
          codecRef: { codecId: 'pg/int4@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'Produto',
        column: col('imagemUrl', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.createIndex({
        schema: 'public',
        table: 'MovimentacaoEstoque',
        index: 'MovimentacaoEstoque_produtoId_idx_eb62fdb9',
        columns: ['produtoId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'MovimentacaoEstoque',
        foreignKey: {
          name: 'MovimentacaoEstoque_produtoId_fkey',
          columns: ['produtoId'],
          references: { schema: 'public', table: 'Produto', columns: ['id'] },
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
