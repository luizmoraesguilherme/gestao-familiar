// Link da viagem: quem viaja junto abre sem login, vê só aquela viagem e lança os próprios gastos.
import crypto from 'node:crypto';
import { rateLimit } from 'express-rate-limit';
import { db, limpar, normalizar } from './db.js';

const TOKEN = /^[A-Za-z0-9_-]{32}$/, APARELHO = /^[A-Za-z0-9-]{16,64}$/;
const hash = s => crypto.createHash('sha256').update(s).digest('hex');
const dia = 864e5, primeiro = n => String(n || '').split(' ')[0];

// O link vale até 60 dias depois da viagem; sem data marcada, 180 dias depois de criado
export function venceEm(v, criadoEm) {
  const ref = v.fim || v.inicio;
  return ref ? Date.parse(ref + 'T23:59:59Z') + 60 * dia : Number(criadoEm) + 180 * dia;
}
export async function migrarViagem() {
  if (!(await db.schema.hasTable('viagem_links'))) await db.schema.createTable('viagem_links', t => {
    t.increments('id'); t.integer('household_id').unsigned().notNullable(); t.integer('viagem_id').unsigned().notNullable().unique();
    t.string('token', 64).notNullable().unique(); t.string('criado_em', 20).notNullable();
  });
}

const leitura = rateLimit({ windowMs: 15 * 60e3, limit: 600, standardHeaders: true, legacyHeaders: false, message: { erro: 'Muitos acessos. Espere alguns minutos.' } });
const escrita = rateLimit({ windowMs: 15 * 60e3, limit: 120, standardHeaders: true, legacyHeaders: false, message: { erro: 'Muitos lançamentos seguidos. Espere alguns minutos.' } });

async function abrir(req, res, next) {
  res.set('cache-control', 'no-store');
  const link = TOKEN.test(req.params.token) && await db('viagem_links').where({ token: req.params.token }).first();
  const linha = link && await db('viagens').where({ id: link.viagem_id, household_id: link.household_id }).first();
  const v = linha && normalizar('viagens', linha);
  if (!v || venceEm(v, link.criado_em) < Date.now()) return res.status(404).json({ erro: 'Este link não vale mais. Peça um novo para quem organizou a viagem.' });
  req.v = v; req.onde = { household_id: v.household_id, viagem_id: v.id };
  const ap = String(req.get('x-aparelho') || ''); req.aparelho = APARELHO.test(ap) ? hash(ap) : null;
  next();
}
// Conta fechada: ninguém de fora entra nem mexe em gasto, senão o acerto combinado mudaria
const aberta = (req, res, next) => req.v.fechada_em ? res.status(409).json({ erro: 'A conta desta viagem já foi fechada. Peça para reabrirem se faltou algum gasto.' }) : next();
async function pessoas(req) {
  const familia = (await db('users').where({ household_id: req.v.household_id }).orderBy('id').select('id', 'nome', 'cor')).map(m => ({ ...m, nome: primeiro(m.nome) }));
  const convidados = await db('viagem_pessoas').where(req.onde).orderBy('id').select('id', 'nome', 'casal_id');
  return { familia, convidados, chaves: [...familia.map(m => String(m.id)), ...convidados.map(c => 'c' + c.id)] };
}
// Cada celular só mexe no que ele mesmo lançou, e só enquanto a família não ligou o gasto às Finanças
const dele = (req, g) => !!req.aparelho && g.aparelho === req.aparelho && !g.lancamento_id && !g.acerto;
const publico = (req, g) => ({ id: g.id, viagem_id: g.viagem_id, valor: g.valor, categoria: g.categoria, descricao: g.descricao, data: g.data, pago_por: g.pago_por, divide_com: g.divide_com, acerto: g.acerto, anotado_por: g.anotado_por, meu: dele(req, g) });

async function dadosDoGasto(req) {
  const { chaves } = await pessoas(req), b = req.body || {};
  const d = limpar('viagem_gastos', { valor: b.valor, categoria: b.categoria, descricao: b.descricao, data: b.data, pago_por: b.pago_por, anotado_por: b.anotado_por });
  if (!(d.valor > 0) || d.valor > 1e6) return { erro: 'Coloque um valor maior que zero.' };
  if (!d.data) return { erro: 'Escolha o dia do gasto.' };
  if (!chaves.includes(d.pago_por)) return { erro: 'Escolha quem pagou.' };
  if (!/^c\d+$/.test(d.anotado_por || '') || !chaves.includes(d.anotado_por)) return { erro: 'Diga quem é você antes de lançar.' };
  const entre = String(b.divide_com || '').split(',').filter(k => chaves.includes(k));
  d.divide_com = entre.length && entre.length < chaves.length ? [...new Set(entre)].join(',') : null;
  return { d };
}

export function montarViagemPublica(app) {
  const base = '/api/publico/viagem/:token';
  app.get(base, leitura, abrir, async (req, res) => {
    const { familia, convidados } = await pessoas(req);
    const gastos = (await db('viagem_gastos').where(req.onde).orderBy('id')).map(g => publico(req, normalizar('viagem_gastos', g)));
    res.json({ viagem: { id: req.v.id, nome: req.v.nome, inicio: req.v.inicio, fim: req.v.fim, fechada_em: req.v.fechada_em, por_pessoa: req.v.por_pessoa }, familia, convidados, gastos });
  });
  app.post(base + '/pessoas', escrita, abrir, aberta, async (req, res) => {
    const nome = String(req.body?.nome || '').trim().slice(0, 40);
    if (!nome) return res.status(400).json({ erro: 'Escreva seu nome.' });
    const { familia, convidados } = await pessoas(req);
    if ([...familia, ...convidados].some(p => p.nome.toLowerCase() === nome.toLowerCase())) return res.status(409).json({ erro: 'Já tem alguém com esse nome na viagem. Escolha na lista ou use um apelido.' });
    if (convidados.length >= 30) return res.status(400).json({ erro: 'Essa viagem já está cheia.' });
    const [id] = await db('viagem_pessoas').insert({ ...req.onde, nome });
    res.json({ id: typeof id === 'object' ? id.id : id, nome });
  });
  app.post(base + '/gastos', escrita, abrir, aberta, async (req, res) => {
    if (!req.aparelho) return res.status(400).json({ erro: 'Recarregue a página e tente de novo.' });
    const { d, erro } = await dadosDoGasto(req);
    if (erro) return res.status(400).json({ erro });
    const n = await db('viagem_gastos').where(req.onde).count({ c: '*' }).first();
    if (Number(n.c) >= 1000) return res.status(400).json({ erro: 'Essa viagem já tem gastos demais.' });
    const [id] = await db('viagem_gastos').insert({ ...d, ...req.onde, acerto: false, aparelho: req.aparelho });
    res.json(publico(req, normalizar('viagem_gastos', await db('viagem_gastos').where({ id: typeof id === 'object' ? id.id : id }).first())));
  });
  const meu = async (req, res, next) => {
    const g = await db('viagem_gastos').where({ ...req.onde, id: Number(req.params.id) || 0 }).first();
    if (!g) return res.status(404).json({ erro: 'Esse gasto não existe mais.' });
    if (!dele(req, normalizar('viagem_gastos', g))) return res.status(403).json({ erro: 'Só quem lançou esse gasto pode mudar.' });
    next();
  };
  app.patch(base + '/gastos/:id', escrita, abrir, aberta, meu, async (req, res) => {
    const { d, erro } = await dadosDoGasto(req);
    if (erro) return res.status(400).json({ erro });
    await db('viagem_gastos').where({ ...req.onde, id: req.params.id }).update({ ...d, updated_at: db.fn.now() });
    res.json(publico(req, normalizar('viagem_gastos', await db('viagem_gastos').where({ id: req.params.id }).first())));
  });
  app.delete(base + '/gastos/:id', escrita, abrir, aberta, meu, async (req, res) => {
    await db('viagem_gastos').where({ ...req.onde, id: req.params.id }).del();
    res.json({ ok: true });
  });
  // Nada mais passa daqui sem login
  app.use('/api/publico/viagem', (req, res) => res.status(404).json({ erro: 'Link inválido.' }));
}

// Criar, ver e desligar o link: só a família, com login
export function montarLinkViagem(app) {
  const minha = async (req, res, next) => {
    const v = await db('viagens').where({ id: req.params.id, household_id: req.hh }).first();
    if (!v) return res.status(404).json({ erro: 'Viagem não encontrada.' });
    req.v = normalizar('viagens', v); next();
  };
  const atual = async req => { const l = await db('viagem_links').where({ viagem_id: req.v.id, household_id: req.hh }).first(); return l && venceEm(req.v, l.criado_em) > Date.now() ? l : null; };
  const resposta = (req, l) => ({ token: l?.token || null, vence: l ? new Date(venceEm(req.v, l.criado_em)).toISOString().slice(0, 10) : null });
  app.get('/api/viagens/:id/link', minha, async (req, res) => res.json(resposta(req, await atual(req))));
  app.post('/api/viagens/:id/link', minha, async (req, res) => {
    if (venceEm(req.v, Date.now()) < Date.now()) return res.status(400).json({ erro: 'Essa viagem terminou há mais de 60 dias. Confira a data da volta para criar o link.' });
    let l = await atual(req);
    if (!l) {
      await db('viagem_links').where({ viagem_id: req.v.id }).del();
      l = { household_id: req.hh, viagem_id: req.v.id, token: crypto.randomBytes(24).toString('base64url'), criado_em: String(Date.now()) };
      await db('viagem_links').insert(l);
    }
    res.json(resposta(req, l));
  });
  app.delete('/api/viagens/:id/link', minha, async (req, res) => { await db('viagem_links').where({ viagem_id: req.v.id }).del(); res.json({ token: null, vence: null }); });
}
