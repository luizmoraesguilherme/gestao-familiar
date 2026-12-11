// Card "Fisio da Gabi": o app da família conversa com o painel do site da Gabi (projeto gabi-fisio)
// pelo servidor. A senha do painel fica só na variável de ambiente GABI_ADMIN_PASSWORD;
// o navegador nunca vê a senha nem o cookie do painel.
//
// Quem vê: households.fisio guarda null (card desligado), 'todos' ou uma lista de ids "3,7".
// Para ligar o card numa família alguém digita a senha do painel uma vez (prova que é da Gabi).
import crypto from 'node:crypto';
import { rateLimit } from 'express-rate-limit';
import { db } from './db.js';

const URL_GABI = (process.env.GABI_URL || 'http://host.docker.internal:3100').replace(/\/+$/, '');
const SENHA = process.env.GABI_ADMIN_PASSWORD || '';
const configurado = () => !!SENHA;

// Rotas do painel que o app pode usar (o resto do painel continua só no site dela)
const ROTAS = [
  ['GET', /^bookings$/], ['PATCH', /^bookings\/\d+$/],
  ['GET', /^clients$/], ['GET', /^clients\/\d+$/],
  ['GET', /^packages$/], ['PATCH', /^packages\/\d+$/],
  ['GET', /^blocks$/], ['POST', /^blocks$/], ['DELETE', /^blocks\/\d{4}-\d{2}-\d{2}$/],
  ['GET', /^prices$/]
];

const lerAcesso = v => !v ? null : v === 'todos' ? 'todos' : String(v).split(',').map(Number).filter(Boolean);
const pode = (acesso, uid) => acesso === 'todos' || (Array.isArray(acesso) && acesso.includes(uid));

export async function fisioInfo(hhId, uid) {
  if (!configurado()) return { ligado: false, disponivel: false, pode: false };
  const hh = await db('households').where({ id: hhId }).first();
  const acesso = lerAcesso(hh?.fisio);
  // Se já está ligado em outra família, as demais nem ficam sabendo que o card existe
  if (!acesso && await db('households').whereNotNull('fisio').first()) return { ligado: false, disponivel: false, pode: false };
  return { disponivel: true, ligado: !!acesso, pode: !!acesso && pode(acesso, uid), acesso: acesso && pode(acesso, uid) ? acesso : undefined };
}

const igual = (a, b) => { const x = crypto.createHash('sha256').update(String(a)).digest(), y = crypto.createHash('sha256').update(String(b)).digest(); return crypto.timingSafeEqual(x, y); };

let cookieGabi = null;
async function entrar() {
  const r = await fetch(URL_GABI + '/api/admin/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password: SENHA }), signal: AbortSignal.timeout(8000) });
  if (r.status === 429) throw Object.assign(new Error('O painel da Gabi bloqueou por muitas tentativas. Espere 15 minutos.'), { status: 503 });
  if (!r.ok) throw Object.assign(new Error('A senha do painel da Gabi mudou. Atualize no servidor.'), { status: 502 });
  const m = /gabi_session=([^;]+)/.exec(r.headers.get('set-cookie') || '');
  cookieGabi = m ? m[1] : null;
}
async function chamar(metodo, caminho, query, corpo, tentou) {
  if (!cookieGabi) await entrar();
  const r = await fetch(`${URL_GABI}/api/admin/${caminho}${query}`, {
    method: metodo, headers: { 'content-type': 'application/json', cookie: `gabi_session=${cookieGabi}` },
    body: corpo ? JSON.stringify(corpo) : undefined, signal: AbortSignal.timeout(10000)
  });
  if (r.status === 401 && !tentou) { cookieGabi = null; return chamar(metodo, caminho, query, corpo, true); }
  const j = await r.json().catch(() => ({}));
  return { status: r.status, j };
}

// Poucas tentativas de senha: 5 por hora por pessoa
const limiteLigar = rateLimit({ windowMs: 3600e3, limit: 5, keyGenerator: req => 'u' + req.uid, standardHeaders: true, legacyHeaders: false, message: { erro: 'Muitas tentativas. Tente de novo daqui a uma hora.' } });

export function montarFisio(app) {
  app.get('/api/fisio/acesso', async (req, res) => res.json(await fisioInfo(req.hh, req.uid)));

  // Liga o card nesta família (ou devolve o acesso a quem digitou) com a senha do painel
  app.post('/api/fisio/ligar', limiteLigar, async (req, res) => {
    if (!configurado()) return res.status(503).json({ erro: 'O card da Gabi ainda não foi configurado no servidor.' });
    // Depois de ligado numa família, nenhuma outra consegue nem tentar a senha
    if (await db('households').whereNot({ id: req.hh }).whereNotNull('fisio').first()) return res.status(403).json({ erro: 'Card indisponível.' });
    if (!igual(req.body.senha || '', SENHA)) return res.status(401).json({ erro: 'Senha do painel incorreta.' });
    const hh = await db('households').where({ id: req.hh }).first();
    let acesso = lerAcesso(hh.fisio);
    if (!acesso) acesso = 'todos';
    else if (Array.isArray(acesso) && !acesso.includes(req.uid)) acesso = [...acesso, req.uid];
    await db('households').where({ id: req.hh }).update({ fisio: acesso === 'todos' ? 'todos' : acesso.join(',') });
    res.json(await fisioInfo(req.hh, req.uid));
  });

  // Quem pode ver: 'todos' ou lista de ids da família. Só quem já vê pode mudar.
  app.patch('/api/fisio/acesso', async (req, res) => {
    const info = await fisioInfo(req.hh, req.uid);
    if (!info.pode) return res.status(403).json({ erro: 'Você não tem acesso ao card da Gabi.' });
    let novo;
    if (req.body.acesso === 'todos') novo = 'todos';
    else if (Array.isArray(req.body.acesso)) {
      const membros = (await db('users').where({ household_id: req.hh }).select('id')).map(m => m.id);
      const ids = [...new Set(req.body.acesso.map(Number))].filter(id => membros.includes(id));
      if (!ids.includes(req.uid)) return res.status(400).json({ erro: 'Você precisa continuar na lista para não perder o acesso.' });
      novo = ids.join(',');
    } else if (req.body.acesso === null) novo = null;
    else return res.status(400).json({ erro: 'Escolha quem pode ver.' });
    await db('households').where({ id: req.hh }).update({ fisio: novo });
    res.json(await fisioInfo(req.hh, req.uid));
  });

  app.all(/^\/api\/fisio\/painel\/(.+)$/, async (req, res, next) => {
    try {
      const info = await fisioInfo(req.hh, req.uid);
      if (!configurado()) return res.status(503).json({ erro: 'O card da Gabi ainda não foi configurado no servidor.' });
      if (!info.pode) return res.status(403).json({ erro: 'Você não tem acesso ao card da Gabi.' });
      const caminho = req.params[0];
      if (!ROTAS.some(([m, re]) => m === req.method && re.test(caminho))) return res.status(404).json({ erro: 'Não encontrado.' });
      const qs = req.originalUrl.includes('?') ? req.originalUrl.slice(req.originalUrl.indexOf('?')) : '';
      const corpo = ['POST', 'PATCH', 'PUT'].includes(req.method) ? req.body : undefined;
      const { status, j } = await chamar(req.method, caminho, qs, corpo);
      if (status >= 400) return res.status(status === 401 ? 502 : status).json({ erro: j.error || 'O painel da Gabi não respondeu.' });
      res.json(j);
    } catch (e) {
      if (e.status) return res.status(e.status).json({ erro: e.message });
      console.error('Fisio:', e.message);
      res.status(502).json({ erro: 'Não consegui falar com o sistema da Gabi agora. Tente de novo.' });
    }
  });
}
