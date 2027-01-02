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
  metas:      { nome: 's', alvo: 'n', atual: 'n', prazo: 'd', cor: 's', descricao: 't', categoria: 's', concluido: 'b', concluido_em: 'd' },
  veiculos:   { nome: 's', modelo: 's', placa: 's', ano: 'i', km_atual: 'i', cor: 's' },
  manutencoes:{ veiculo_id: 'i', tipo: 's', titulo: 's', data_prevista: 'd', km_previsto: 'i', repetir_meses: 'i', repetir_km: 'i', valor: 'n', feito: 'b', feito_em: 'd', km_feito: 'i', nota: 't' },
  abastecimentos: { veiculo_id: 'i', data: 'd', km: 'i', litros: 'n', valor: 'n', posto: 's', tanque_cheio: 'b' },
  etapas:     { meta_id: 'i', titulo: 's', feito: 'b', ordem: 'i', responsavel_id: 'i', prazo: 'd' },
  eventos:    { titulo: 's', data: 'd', hora: 's', local: 's', descricao: 't', user_id: 'i' },
  lembretes:  { texto: 't', importante: 'b', feito: 'b', user_id: 'i' },
  compras:    { nome: 's', qtd: 's', categoria: 's', feito: 'b', refeicao_id: 'i' },
  despensa:   { nome: 's', categoria: 's' },
  lugares:    { nome: 's', categoria: 's', endereco: 's', link: 's', nota: 't', status: 's', avaliacao: 'i' },
  tarefas:    { titulo: 's', responsavel_id: 'i', frequencia: 's', ultima_vez: 'd' },
  pendencias: { titulo: 's', prioridade: 's', comodo: 's', responsavel_id: 'i', prazo: 'd', nota: 't', feito: 'b', feito_em: 'd' },
  // Cardápio: receitas guardadas e o que vai ter em cada refeição (os ingredientes vão para a lista de compras)
  receitas:   { nome: 's', ingredientes: 't', modo: 't', link: 's' },
  refeicoes:  { data: 'd', tipo: 's', titulo: 's', receita_id: 'i', ingredientes: 't', user_id: 'i', nota: 't' },
  // Treino: fichas da academia, cada treino feito e a meta de vezes por semana de cada um
  fichas:     { nome: 's', user_id: 'i', dias: 's', exercicios: 't' },
  treinos:    { data: 'd', user_id: 'i', tipo: 's', ficha_id: 'i', duracao: 'i', distancia: 'n', nota: 't' },
  treino_metas: { user_id: 'i', por_semana: 'i' },
  // Hábitos: pessoais, cada um só vê os seus (o servidor filtra por user_id). Marcas: (uma linha por pessoa e dia, com a quantidade; 0 = "hoje não"). Ver client/pages/habito-util.js
  habitos:    { nome: 's', icone: 's', tipo: 's', dias: 'i', vezes: 'i', limite: 'i', treino: 's', user_id: 'i' },
  habito_marcas: { habito_id: 'i', user_id: 'i', data: 'd', qtd: 'i' },
  // Viagens: rateio dos gastos. cada pessoa é uma chave: "3" (alguém da família) ou "c7" (convidado, em viagem_pessoas).
  // pago_por vazio = a família junta; divide_com = chaves separadas por vírgula (vazio = todos); acerto = dinheiro que um passou para o outro
  // No fechamento a conta é por casal: a família é um lado só e convidados com o mesmo casal_id formam outro (por_pessoa desliga isso)
  viagens:    { nome: 's', inicio: 'd', fim: 'd', fechada_em: 'd', por_pessoa: 'b', evento_id: 'i', meta_id: 'i' },
  viagem_pessoas: { viagem_id: 'i', nome: 's', casal_id: 'i' },
  viagem_gastos: { viagem_id: 'i', valor: 'n', categoria: 's', descricao: 's', data: 'd', pago_por: 's', divide_com: 's', acerto: 'b', lancamento_id: 'i', anotado_por: 's', aparelho: 's' }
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
  if (!(await s.hasTable('ajustes'))) await s.createTable('ajustes', t => { t.string('chave', 60).primary(); t.text('valor'); });
  if (!(await s.hasColumn('households', 'fisio'))) await s.alterTable('households', t => t.string('fisio', 255));
  for (const c of ['reset_codigo', 'reset_expira']) if (!(await s.hasColumn('users', c))) await s.alterTable('users', t => t.string(c, 40));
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

const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
function proxMes(s) {
  const [y, m, d] = s.split('-').map(Number), fim = new Date(y, m + 1, 0).getDate();
  return ymd(new Date(y, m, Math.min(d, fim)));
}
// Contas que repetem: garante que cada série tenha a conta do mês atual e do próximo
export async function gerarRecorrentes(hh) {
  const lista = (await db('contas').where({ household_id: hh })).map(c => normalizar('contas', c));
  const series = {};
  for (const c of lista) { const k = (c.descricao || '').trim().toLowerCase(); if (!series[k] || c.vencimento > series[k].vencimento) series[k] = c; }
  const hoje = new Date(), limite = ymd(new Date(hoje.getFullYear(), hoje.getMonth() + 2, 0));
  let criadas = 0;
  for (const ult of Object.values(series)) {
    if (!ult.recorrente || !ult.vencimento) continue;
    let v = ult.vencimento;
    while ((v = proxMes(v)) <= limite && criadas < 200) {
      await db('contas').insert({ household_id: hh, created_by: ult.created_by, descricao: ult.descricao, valor: ult.valor, categoria: ult.categoria,
        responsavel_id: ult.responsavel_id, recorrente: true, pago: false, vencimento: v });
      criadas++;
    }
  }
  return criadas;
}

// Backup diário do SQLite (guarda os últimos 14 dias dentro da pasta de dados)
export async function backup() {
  if (usaMysql) return;
  const pasta = path.join(DIR, 'backups'); fs.mkdirSync(pasta, { recursive: true });
  const conn = await db.client.acquireConnection();
  try { await conn.backup(path.join(pasta, `familia-${ymd(new Date())}.sqlite`)); } finally { await db.client.releaseConnection(conn); }
  const arqs = fs.readdirSync(pasta).filter(f => f.endsWith('.sqlite')).sort();
  for (const f of arqs.slice(0, Math.max(0, arqs.length - 14))) fs.unlinkSync(path.join(pasta, f));
}
