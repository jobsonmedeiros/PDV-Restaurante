#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/d2b8b96a78504b574255554d2d3b69dd3ee73e53b164b7e10155e4de0fa89a20/contract';
import endContract from '../../snapshots/d2b8b96a78504b574255554d2d3b69dd3ee73e53b164b7e10155e4de0fa89a20/contract.json' with { type: 'json' };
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

export default class M extends Migration<never, End> {
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createSchema({ schema: 'public' }),
      this.createTable({
        schema: 'public',
        table: 'CategoriaProduto',
        columns: [
          col('ativa', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('nome', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('ordem', 'int4', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/int4@1' },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'Comanda',
        columns: [
          col('abertaEm', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('chaveOperacao', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('codigoDiario', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('criadoPorId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('fechadaEm', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('mesaId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('nomeResponsavel', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('numeroComandaPapel', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('resumoOperacao', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('status', 'text', {
            notNull: true,
            default: lit('ABERTA'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('trocoCentavos', 'int4', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('turnoId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('valorTotalCentavos', 'int4', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('versao', 'int4', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/int4@1' },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'Comanda_status_check_04faf3ee',
            sql`"status" IN ('ABERTA', 'FECHADA', 'CANCELADA')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'ConfiguracaoRestaurante',
        columns: [
          col('atualizadoEm', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'int4', { notNull: true, default: lit(1), codecRef: { codecId: 'pg/int4@1' } }),
          col('modoOperacao', 'text', {
            notNull: true,
            default: lit('COMANDA_PAPEL'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('totalMesas', 'int4', {
            notNull: true,
            default: lit(15),
            codecRef: { codecId: 'pg/int4@1' },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'ConfiguracaoRestaurante_modoOperacao_check_cc4754db',
            sql`"modoOperacao" IN ('COMANDA_PAPEL', 'PEDIDOS_SALAO')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'EventoCedula',
        columns: [
          col('criadoEm', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('pagamentoId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('tipo', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('valorCentavos', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression('EventoCedula_tipo_check_6796b0d5', sql`"tipo" IN ('RECEBI', 'DEVOLVI')`),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'ItemComanda',
        columns: [
          col('autorId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('autorNome', 'text', {
            notNull: true,
            default: lit(''),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('cancelado', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('canceladoPorId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('comandaId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('criadoEm', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('entregue', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('entregueEm', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('entreguePorId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('nomeHistorico', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('observacao', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('precoUnitarioCentavos', 'int4', {
            notNull: true,
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('produtoId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('quantidade', 'int4', {
            notNull: true,
            default: lit(1),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('quantidadeEntregue', 'int4', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('subtotalCentavos', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'LogAuditoria',
        columns: [
          col('acao', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('criadoEm', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('detalhes', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('usuarioId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'Mesa',
        columns: [
          col('ativa', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('numero', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'MovimentacaoCaixa',
        columns: [
          col('criadoEm', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('motivo', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('tipo', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('turnoId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('valorCentavos', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'MovimentacaoCaixa_tipo_check_fed940cd',
            sql`"tipo" IN ('REFORCO', 'SANGRIA', 'DEVOLUCAO')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'Pagamento',
        columns: [
          col('comandaId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('confirmadoManualmente', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('criadoEm', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('forma', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('turnoId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('valorCentavos', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'Pagamento_forma_check_6bb2ff39',
            sql`"forma" IN ('DINHEIRO', 'PIX', 'CREDITO', 'DEBITO')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'Produto',
        columns: [
          col('ativo', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('categoriaId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('codigoRapido', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('criadoEm', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('disponivel', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('nome', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('precoCentavos', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'SessaoAcesso',
        columns: [
          col('credencialHash', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('criadoEm', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('expiraEm', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('tokenHash', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('usuarioId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [primaryKey(['tokenHash'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'TentativaAcesso',
        columns: [
          col('chave', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('inicioJanela', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('quantidade', 'int4', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/int4@1' },
          }),
        ],
        constraints: [primaryKey(['chave'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'TurnoCaixa',
        columns: [
          col('abertoEm', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('fechadoEm', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('operadorId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('saldoFinalCentavos', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('saldoInicialCentavos', 'int4', {
            notNull: true,
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('status', 'text', {
            notNull: true,
            default: lit('ABERTO'),
            codecRef: { codecId: 'pg/text@1' },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'TurnoCaixa_status_check_832b3649',
            sql`"status" IN ('ABERTO', 'BLOQUEADO', 'FECHADO')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'Usuario',
        columns: [
          col('ativo', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('criadoEm', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('nome', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('perfil', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('pinHash', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'Usuario_perfil_check_9acf8114',
            sql`"perfil" IN ('GERENTE', 'CAIXA', 'GARCOM', 'COZINHA', 'BUFE')`,
          ),
        ],
      }),
      this.addUnique({
        schema: 'public',
        table: 'CategoriaProduto',
        constraint: 'CategoriaProduto_nome_key',
        columns: ['nome'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'Comanda',
        constraint: 'Comanda_codigoDiario_key',
        columns: ['codigoDiario'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'Comanda',
        constraint: 'Comanda_chaveOperacao_key',
        columns: ['chaveOperacao'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'Mesa',
        constraint: 'Mesa_numero_key',
        columns: ['numero'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'Produto',
        constraint: 'Produto_codigoRapido_key',
        columns: ['codigoRapido'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Comanda',
        index: 'Comanda_criadoPorId_idx_b3526585',
        columns: ['criadoPorId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Comanda',
        index: 'Comanda_mesaId_idx_81c645f6',
        columns: ['mesaId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Comanda',
        index: 'Comanda_turnoId_idx_52a60591',
        columns: ['turnoId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'EventoCedula',
        index: 'EventoCedula_pagamentoId_idx_e79e4f15',
        columns: ['pagamentoId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ItemComanda',
        index: 'ItemComanda_autorId_idx_be130d49',
        columns: ['autorId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ItemComanda',
        index: 'ItemComanda_canceladoPorId_idx_262c11d8',
        columns: ['canceladoPorId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ItemComanda',
        index: 'ItemComanda_comandaId_idx_f7c18942',
        columns: ['comandaId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ItemComanda',
        index: 'ItemComanda_entreguePorId_idx_d0db8591',
        columns: ['entreguePorId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ItemComanda',
        index: 'ItemComanda_produtoId_idx_eb62fdb9',
        columns: ['produtoId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'LogAuditoria',
        index: 'LogAuditoria_usuarioId_idx_5f01c7d6',
        columns: ['usuarioId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'MovimentacaoCaixa',
        index: 'MovimentacaoCaixa_turnoId_idx_52a60591',
        columns: ['turnoId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Pagamento',
        index: 'Pagamento_comandaId_idx_f7c18942',
        columns: ['comandaId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Pagamento',
        index: 'Pagamento_turnoId_idx_52a60591',
        columns: ['turnoId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Produto',
        index: 'Produto_categoriaId_idx_63b46427',
        columns: ['categoriaId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'SessaoAcesso',
        index: 'SessaoAcesso_expiraEm_idx_775818ab',
        columns: ['expiraEm'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'SessaoAcesso',
        index: 'SessaoAcesso_usuarioId_idx_5f01c7d6',
        columns: ['usuarioId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'TurnoCaixa',
        index: 'TurnoCaixa_operadorId_idx_b7d31568',
        columns: ['operadorId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Comanda',
        foreignKey: {
          name: 'Comanda_mesaId_fkey',
          columns: ['mesaId'],
          references: { schema: 'public', table: 'Mesa', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Comanda',
        foreignKey: {
          name: 'Comanda_turnoId_fkey',
          columns: ['turnoId'],
          references: { schema: 'public', table: 'TurnoCaixa', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Comanda',
        foreignKey: {
          name: 'Comanda_criadoPorId_fkey',
          columns: ['criadoPorId'],
          references: { schema: 'public', table: 'Usuario', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'EventoCedula',
        foreignKey: {
          name: 'EventoCedula_pagamentoId_fkey',
          columns: ['pagamentoId'],
          references: { schema: 'public', table: 'Pagamento', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ItemComanda',
        foreignKey: {
          name: 'ItemComanda_comandaId_fkey',
          columns: ['comandaId'],
          references: { schema: 'public', table: 'Comanda', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ItemComanda',
        foreignKey: {
          name: 'ItemComanda_produtoId_fkey',
          columns: ['produtoId'],
          references: { schema: 'public', table: 'Produto', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ItemComanda',
        foreignKey: {
          name: 'ItemComanda_autorId_fkey',
          columns: ['autorId'],
          references: { schema: 'public', table: 'Usuario', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ItemComanda',
        foreignKey: {
          name: 'ItemComanda_entreguePorId_fkey',
          columns: ['entreguePorId'],
          references: { schema: 'public', table: 'Usuario', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ItemComanda',
        foreignKey: {
          name: 'ItemComanda_canceladoPorId_fkey',
          columns: ['canceladoPorId'],
          references: { schema: 'public', table: 'Usuario', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'LogAuditoria',
        foreignKey: {
          name: 'LogAuditoria_usuarioId_fkey',
          columns: ['usuarioId'],
          references: { schema: 'public', table: 'Usuario', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'MovimentacaoCaixa',
        foreignKey: {
          name: 'MovimentacaoCaixa_turnoId_fkey',
          columns: ['turnoId'],
          references: { schema: 'public', table: 'TurnoCaixa', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Pagamento',
        foreignKey: {
          name: 'Pagamento_comandaId_fkey',
          columns: ['comandaId'],
          references: { schema: 'public', table: 'Comanda', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Pagamento',
        foreignKey: {
          name: 'Pagamento_turnoId_fkey',
          columns: ['turnoId'],
          references: { schema: 'public', table: 'TurnoCaixa', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Produto',
        foreignKey: {
          name: 'Produto_categoriaId_fkey',
          columns: ['categoriaId'],
          references: { schema: 'public', table: 'CategoriaProduto', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'SessaoAcesso',
        foreignKey: {
          name: 'SessaoAcesso_usuarioId_fkey',
          columns: ['usuarioId'],
          references: { schema: 'public', table: 'Usuario', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'TurnoCaixa',
        foreignKey: {
          name: 'TurnoCaixa_operadorId_fkey',
          columns: ['operadorId'],
          references: { schema: 'public', table: 'Usuario', columns: ['id'] },
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
