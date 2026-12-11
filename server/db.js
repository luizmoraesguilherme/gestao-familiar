import knexLib from 'knex';
import fs from 'node:fs';
import path from 'node:path';

const usaMysql = !!process.env.DB_HOST;
const DIR = path.resolve(process.env.DATA_DIR || 'data');
if (!usaMysql) fs.mkdirSync(DIR, { recursive: true });

export const db = knexLib(usaMysql ? {
  client: 'mysql2',
  connection: {
    host: process.env.DB_HOST, port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER, password: process.env.DB_PASSWORD, database: process.env.DB_NAME,
    dateStrings: true, charset: 'utf8mb4'
  },
  pool: { min: 0, max: 5 }
} : {
  client: 'better-sqlite3',
  connection: { filename: path.join(DIR, 'familia.sqlite') },
  useNullAsDefault: true
});

// Campos aceitos em cada área do app. Tipos: s (texto curto), t (texto longo), n (número), d (data), b (sim/não), i (inteiro)
export const RECURSOS = {
  contas:     { descricao: 's', valor: 'n', categoria: 's', vencimento: 'd', pago: 'b', recorrente: 'b', responsavel_id: 'i' },
  lancamentos:{ tipo: 's', descricao: 's', valor: 'n', categoria: 's', data: 'd', user_id: 'i' },
  orcamentos: { categoria: 's', limite: 'n' },
  metas:      { nome: 's', alvo: 'n', atual: 'n', prazo: 'd', cor: 's' },
  eventos:    { titulo: 's', data: 'd', hora: 's', local: 's', descricao: 't', user_id: 'i' },
  lembretes:  { texto: 't', importante: 'b', feito: 'b', user_id: 'i' },
  compras:    { nome: 's', qtd: 's', categoria: 's', feito: 'b' },
  despensa:   { nome: 's', categoria: 's' },
  lugares:    { nome: 's', categoria: 's', endereco: 's', link: 's', nota: 't', status: 's', avaliacao: 'i' },
  tarefas:    { titulo: 's', responsavel_id: 'i', frequencia: 's', ultima_vez: 'd' },
  pendencias: { titulo: 's', prioridade: 's', comodo: 's', responsavel_id: 'i', prazo: 'd', nota: 't', feito: 'b', feito_em: 'd' }
};

export async function migrar() {
  const s = { hasTable: n => db.schema.hasTable(n), hasColumn: (a, b) => db.schema.hasColumn(a, b), createTable: (n, f) => db.schema.createTable(n, f), alterTable: (n, f) => db.schema.alterTable(n, f) };
  if (!(await s.hasTable('households'))) await s.createTable('households', t => {
    t.increments('id'); t.string('nome', 120); t.string('codigo', 16).unique(); t.timestamp('created_at').defaultTo(db.fn.now());
  });
  if (!(await s.hasTable('users'))) await s.createTable('users', t => {
    t.increments('id'); t.string('nome', 80); t.string('email', 190).unique(); t.string('senha_hash', 100);
    t.integer('household_id').unsigned().references('households.id'); t.string('cor', 16);
    t.timestamp('created_at').defaultTo(db.fn.now());
  });
  for (const [nome, campos] of Object.entries(RECURSOS)) {
    if (await s.hasTable(nome)) {
      for (const [c, tipo] of Object.entries(campos)) if (!(await s.hasColumn(nome, c))) await s.alterTable(nome, t => coluna(t, c, tipo));
      continue;
    }
    await s.createTable(nome, t => {
      t.increments('id');
      t.integer('household_id').unsigned().notNullable().index();
      t.integer('created_by').unsigned();
      for (const [c, tipo] of Object.entries(campos)) coluna(t, c, tipo);
      t.timestamp('created_at').defaultTo(db.fn.now());
      t.timestamp('updated_at').defaultTo(db.fn.now());
    });
  }
}
function coluna(t, c, tipo) {
  if (tipo === 's') t.string(c, 255);
  else if (tipo === 't') t.text(c);
  else if (tipo === 'n') t.decimal(c, 12, 2);
  else if (tipo === 'd') t.date(c);
  else if (tipo === 'b') t.boolean(c).defaultTo(false);
  else if (tipo === 'i') t.integer(c);
}

// Limpa e converte o que chega do app antes de gravar
export function limpar(recurso, corpo) {
  const campos = RECURSOS[recurso], out = {};
  for (const [c, tipo] of Object.entries(campos)) {
    if (!(c in corpo)) continue;
    let v = corpo[c];
    if (v === '' || v === undefined) v = null;
    if (v !== null) {
      if (tipo === 's') v = String(v).slice(0, 255);
      else if (tipo === 't') v = String(v).slice(0, 5000);
      else if (tipo === 'n') { v = Number(v); if (!isFinite(v)) v = 0; }
      else if (tipo === 'i') { v = parseInt(v, 10); if (!isFinite(v)) v = null; }
      else if (tipo === 'b') v = v === true || v === 1 || v === '1' || v === 'true';
      else if (tipo === 'd') v = /^\d{4}-\d{2}-\d{2}$/.test(String(v).slice(0, 10)) ? String(v).slice(0, 10) : null;
    }
    out[c] = v;
  }
  return out;
}

// Deixa as linhas do banco no mesmo formato para MySQL e SQLite
export function normalizar(recurso, linha) {
  const campos = RECURSOS[recurso], o = { ...linha };
  for (const [c, tipo] of Object.entries(campos)) {
    if (o[c] == null) continue;
    if (tipo === 'b') o[c] = !!Number(o[c]);
    else if (tipo === 'n') o[c] = Number(o[c]);
    else if (tipo === 'd') o[c] = String(o[c]).slice(0, 10);
  }
  return o;
}
