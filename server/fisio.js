// Card "Fisio da Gabi": o app da família conversa com o painel do site da Gabi (projeto gabi-fisio)
// pelo servidor. O navegador nunca vê a senha nem o cookie do painel.
//
// A senha do painel é digitada uma vez no app ("Ligar"): o servidor confere entrando no painel
// e guarda a senha cifrada no banco (tabela ajustes). GABI_ADMIN_PASSWORD no ambiente, se existir, tem prioridade.
// Quem vê: households.fisio guarda null (card desligado), 'todos' ou uma lista de ids "3,7".
import crypto from 'node:crypto';
import { rateLimit } from 'express-rate-limit';
import { db } from './db.js';

const URL_GABI = (process.env.GABI_URL || 'http://host.docker.internal:3100').replace(/\/+$/, '');
let CHAVE = null; // derivada do segredo do servidor
const configurado = () => !!URL_GABI;

function cifrar(txt) {
  const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', CHAVE, iv);
  const dados = Buffer.concat([c.update(String(txt), 'utf8'), c.final()]);
  return [iv, c.getAuthTag(), dados].map(b => b.toString('base64')).join('.');
}
function decifrar(v) {
  try { const [iv, tag, dados] = v.split('.').map(x => Buffer.from(x, 'base64')); const d = crypto.createDecipheriv('aes-256-gcm', CHAVE, iv); d.setAuthTag(tag); return Buffer.concat([d.update(dados), d.final()]).toString('utf8'); }
  catch { return ''; }
}
async function senhaGuardada() {
  if (process.env.GABI_ADMIN_PASSWORD) return process.env.GABI_ADMIN_PASSWORD;
  const r = await db('ajustes').where({ chave: 'gabi_senha' }).first();
  return r ? decifrar(r.valor) : '';
}
async function guardarSenha(senha) {
  const valor = cifrar(senha);
  const n = await db('ajustes').where({ chave: 'gabi_senha' }).update({ valor });
  if (!n) await db('ajustes').insert({ chave: 'gabi_senha', valor });
}

// Rotas do painel que o app pode usar (o resto do painel continua só no site dela)
const ROTAS = [
  ['GET', /^bookings$/], ['POST', /^bookings$/], ['PATCH', /^bookings\/\d+$/], ['GET', /^day-slots$/],
  ['GET', /^clients$/], ['POST', /^clients\/import$/], ['POST', /^clients\/\d+\/form-link$/], ['GET', /^clients\/\d+$/], ['PATCH', /^clients\/\d+$/], ['DELETE', /^clients\/\d+$/], ['DELETE', /^bookings\/\d+$/], ['DELETE', /^packages\/\d+$/],
  ['GET', /^packages$/], ['PATCH', /^packages\/\d+$/],
  ['GET', /^blocks$/], ['POST', /^blocks$/], ['DELETE', /^blocks\/\d{4}-\d{2}-\d{2}$/],
  ['GET', /^prices$/], ['PUT', /^prices$/],
  ['GET', /^settings$/], ['PUT', /^settings$/],
  ['GET', /^payments$/], ['POST', /^payments$/], ['DELETE', /^payments\/\d+$/],
  ['GET', /^finance$/], ['GET', /^expenses$/], ['POST', /^expenses$/], ['DELETE', /^expenses\/\d+$/]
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

let cookieGabi = null;
// Entra no painel da Gabi; devolve o cookie ou lança erro com status
async function login(senha) {
  const r = await fetch(URL_GABI + '/api/admin/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password: senha }), signal: AbortSignal.timeout(8000) });
  if (r.status === 429) throw Object.assign(new Error('O painel da Gabi bloqueou por muitas tentativas. Espere 15 minutos.'), { status: 429 });
  if (r.status === 401) throw Object.assign(new Error('Senha do painel incorreta.'), { status: 401 });
  if (!r.ok) throw Object.assign(new Error('O painel da Gabi não respondeu.'), { status: 502 });
  const m = /gabi_session=([^;]+)/.exec(r.headers.get('set-cookie') || '');
  return m ? m[1] : null;
}
async function entrar() {
  const senha = await senhaGuardada();
  if (!senha) throw Object.assign(new Error('Falta a senha do painel da Gabi. Digite de novo para religar.'), { status: 409, religar: true });
  try { cookieGabi = await login(senha); }
  catch (e) { if (e.status === 401) throw Object.assign(new Error('A senha do painel da Gabi mudou. Digite a nova para religar.'), { status: 409, religar: true }); throw e; }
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

// Ficha de anamnese que a cliente abre pelo link, sem login. Só estas duas chamadas passam, com o token do link.
const limiteFicha = rateLimit({ windowMs: 15 * 60e3, limit: 40, standardHeaders: true, legacyHeaders: false, message: { erro: 'Muitas tentativas. Espere alguns minutos.' } });
const TOKEN = /^[A-Za-z0-9_-]{20,64}$/;
export function montarFichaPublica(app) {
  app.all('/api/publico/anamnese/:token', limiteFicha, async (req, res) => {
    if (!['GET', 'POST'].includes(req.method)) return res.status(405).json({ erro: 'Método não permitido.' });
    if (!configurado() || !TOKEN.test(req.params.token)) return res.status(404).json({ erro: 'Link inválido.' });
    try {
      const corpo = req.method === 'POST' ? { anamnese: req.body?.anamnese } : undefined;
      const { status, j } = await chamar(req.method, 'forms/' + req.params.token, '', corpo);
      if (status >= 400) return res.status(status === 401 ? 502 : status).json({ erro: j.error || 'Não consegui abrir a ficha agora.' });
      res.set('cache-control', 'no-store');
      res.json(req.method === 'GET' ? { nome: j.firstName, profissional: j.profissional, validoAte: j.expiresAt } : { ok: true });
    } catch (e) {
      res.status(502).json({ erro: 'Não consegui abrir a ficha agora. Tente de novo em instantes.' });
    }
  });
}

export function montarFisio(app, { segredo }) {
  CHAVE = crypto.createHash('sha256').update('fisio-gabi:' + segredo).digest();
  app.get('/api/fisio/acesso', async (req, res) => res.json(await fisioInfo(req.hh, req.uid)));

  // Liga o card nesta família (ou devolve o acesso a quem digitou) com a senha do painel
  app.post('/api/fisio/ligar', limiteLigar, async (req, res) => {
    if (!configurado()) return res.status(503).json({ erro: 'O card da Gabi ainda não foi configurado no servidor.' });
    // Depois de ligado numa família, nenhuma outra consegue nem tentar a senha
    if (await db('households').whereNot({ id: req.hh }).whereNotNull('fisio').first()) return res.status(403).json({ erro: 'Card indisponível.' });
    const senha = String(req.body.senha || '');
    if (!senha) return res.status(400).json({ erro: 'Digite a senha do painel.' });
    try { cookieGabi = await login(senha); }
    catch (e) { return res.status(e.status === 401 ? 401 : e.status === 429 ? 429 : 502).json({ erro: e.status ? e.message : 'Não consegui falar com o site da Gabi agora.' }); }
    if (!process.env.GABI_ADMIN_PASSWORD) await guardarSenha(senha);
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
      // Conflito de horário vem com os detalhes para o app perguntar "marcar mesmo assim?"
      if (status >= 400) return res.status(status === 401 ? 502 : status).json({ erro: j.error || 'O painel da Gabi não respondeu.', conflito: j.conflito, forcar: j.forcar });
      res.json(j);
    } catch (e) {
      if (e.status) return res.status(e.status === 401 ? 502 : e.status).json({ erro: e.message, religar: e.religar || undefined });
      console.error('Fisio:', e.message);
      res.status(502).json({ erro: 'Não consegui falar com o sistema da Gabi agora. Tente de novo.' });
    }
  });
}
