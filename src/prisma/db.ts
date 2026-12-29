import 'dotenv/config';
import postgres from '@prisma/orm-postgres/runtime';
import { contractFromJson } from '@prisma/orm-postgres/static';
import type { Contract } from './contract.d.js';
import contractJson from './contract.json' with { type: 'json' };

export const contract = contractFromJson<Contract>(contractJson);

const url = process.env['DATABASE_URL']?.trim();
if (!url) throw new Error('Configure DATABASE_URL com a conexão do PostgreSQL local.');

export const db = postgres({
  contract,
  url,
});
