import express from 'express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import { db, migrar, RECURSOS, limpar, normalizar, gerarRecorrentes, backup } from './db.js';
import { montarFisio, fisioInfo } from './fisio.js';
import { migrarViagem, montarLinkViagem, montarViagemPublica } from './viagem.js';

const PROD = process.env.NODE_ENV === 'production';
let SEGREDO = process.env.JWT_SECRET;
if (!SEGREDO) {
  // Sem JWT_SECRET definido: gera um e guarda em arquivo para os logins sobreviverem a reinícios
  const arq = path.join(path.resolve(process.env.DATA_DIR || 'data'), '.jwt_secret');
  fs.mkdirSync(path.dirname(arq), { recursive: true });
  if (fs.existsSync(arq)) SEGREDO = fs.readFileSync(arq, 'utf8').trim();
  else { SEGREDO = crypto.randomBytes(48).toString('hex'); fs.writeFileSync(arq, SEGREDO, { mode: 0o600 }); }
}
const CORES = ['#ff6b4a', '#4a7dff', '#22b07d', '#f5a623', '#a35cff', '#ff4fa3'];

const app = express();
app.set('trust proxy', 1);
app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: '200kb' }));
app.use(cookieParser());

const codigo = () => crypto.randomBytes(4).toString('hex').toUpperCase().slice(0, 6);
const emailOk = e => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
function emitir(res, user) {
  const token = jwt.sign({ uid: user.id, hh: user.household_id }, SEGREDO, { expiresIn: '90d' });
  res.cookie('sessao', token, { httpOnly: true, sameSite: 'lax', secure: PROD, maxAge: 90 * 864e5 });
}
async function perfil(uid) {
  const u = await db('users').where({ id: uid }).first();
  if (!u) return null;
  const hh = await db('households').where({ id: u.household_id }).first();
  const membros = await db('users').where({ household_id: u.household_id }).select('id', 'nome', 'cor');
  return { user: { id: u.id, nome: u.nome, email: u.email, cor: u.cor }, familia: { id: hh.id, nome: hh.nome, codigo: hh.codigo }, membros, fisio: await fisioInfo(u.household_id, u.id) };
}

const limiteAuth = rateLimit({ windowMs: 15 * 60e3, limit: 30, standardHeaders: true, legacyHeaders: false, message: { erro: 'Muitas tentativas. Espere alguns minutos.' } });

// Link da viagem para quem vai junto (sem login)
montarViagemPublica(app);

app.post('/api/auth/cadastro', limiteAuth, async (req, res) => {
  const nome = String(req.body.nome || '').trim().slice(0, 80);
  const email = String(req.body.email || '').trim().toLowerCase();
  const senha = String(req.body.senha || '');
  const cod = String(req.body.codigo || '').trim().toUpperCase();
  if (!nome || !emailOk(email)) return res.status(400).json({ erro: 'Preencha nome e um e-mail válido.' });
  if (senha.length < 6) return res.status(400).json({ erro: 'A senha precisa ter pelo menos 6 caracteres.' });
  if (await db('users').where({ email }).first()) return res.status(409).json({ erro: 'Esse e-mail já tem conta. Tente entrar.' });
  let hhId;
  if (cod) {
    const hh = await db('households').where({ codigo: cod }).first();
    if (!hh) return res.status(404).json({ erro: 'Código de convite não encontrado.' });
    const n = await db('users').where({ household_id: hh.id }).count({ c: '*' }).first();
    if (Number(n.c) >= 8) return res.status(400).json({ erro: 'Essa família já está cheia.' });
    hhId = hh.id;
  } else {
    const [id] = await db('households').insert({ nome: `Família de ${nome.split(' ')[0]}`, codigo: codigo() });
    hhId = typeof id === 'object' ? id.id : id;
  }
  const qtd = await db('users').where({ household_id: hhId }).count({ c: '*' }).first();
  const [uid] = await db('users').insert({ nome, email, senha_hash: await bcrypt.hash(senha, 10), household_id: hhId, cor: CORES[Number(qtd.c) % CORES.length] });
  const user = { id: typeof uid === 'object' ? uid.id : uid, household_id: hhId };
  emitir(res, user);
  res.json(await perfil(user.id));
});

app.post('/api/auth/entrar', limiteAuth, async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const u = await db('users').where({ email }).first();
  if (!u || !(await bcrypt.compare(String(req.body.senha || ''), u.senha_hash))) return res.status(401).json({ erro: 'E-mail ou senha incorretos.' });
  emitir(res, u);
  res.json(await perfil(u.id));
});

// Redefinir senha com o código que outra pessoa da família gerou
app.post('/api/auth/redefinir', limiteAuth, async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase(), cod = String(req.body.codigo || '').trim().toUpperCase(), senha = String(req.body.senha || '');
  if (senha.length < 6) return res.status(400).json({ erro: 'A nova senha precisa ter pelo menos 6 caracteres.' });
  const u = await db('users').where({ email }).first();
  if (!u || !u.reset_codigo || u.reset_codigo !== cod || Number(u.reset_expira) < Date.now()) return res.status(400).json({ erro: 'Código inválido ou vencido. Peça um novo.' });
  await db('users').where({ id: u.id }).update({ senha_hash: await bcrypt.hash(senha, 10), reset_codigo: null, reset_expira: null });
  emitir(res, u);
  res.json(await perfil(u.id));
});

app.post('/api/auth/sair', (req, res) => { res.clearCookie('sessao'); res.json({ ok: true }); });

// Tudo abaixo exige login
app.use('/api', async (req, res, next) => {
  try {
    const p = jwt.verify(req.cookies.sessao || '', SEGREDO);
    const u = await db('users').where({ id: p.uid }).first();
    if (!u) throw new Error();
    req.uid = u.id; req.hh = u.household_id; next();
  } catch { res.status(401).json({ erro: 'Faça login de novo.' }); }
});

app.get('/api/eu', async (req, res) => res.json(await perfil(req.uid)));

app.patch('/api/familia', async (req, res) => {
  const nome = String(req.body.nome || '').trim().slice(0, 120);
  if (nome) await db('households').where({ id: req.hh }).update({ nome });
  res.json(await perfil(req.uid));
});
app.patch('/api/eu', async (req, res) => {
  const up = {};
  if (req.body.nome) up.nome = String(req.body.nome).trim().slice(0, 80);
  if (/^#[0-9a-f]{6}$/i.test(req.body.cor || '')) up.cor = req.body.cor;
  if (Object.keys(up).length) await db('users').where({ id: req.uid }).update(up);
  res.json(await perfil(req.uid));
});

app.post('/api/membros/:id/codigo-senha', async (req, res) => {
  const alvo = await db('users').where({ id: req.params.id, household_id: req.hh }).first();
  if (!alvo || alvo.id === req.uid) return res.status(404).json({ erro: 'Pessoa não encontrada na família.' });
  const cod = crypto.randomBytes(3).toString('hex').toUpperCase();
  await db('users').where({ id: alvo.id }).update({ reset_codigo: cod, reset_expira: String(Date.now() + 30 * 60e3) });
  res.json({ codigo: cod, validoMin: 30 });
});

montarFisio(app, { segredo: SEGREDO });

montarLinkViagem(app);

// Hábitos são pessoais: cada um só vê e mexe nos seus. O resto do app é da família toda
const PESSOAIS = new Set(['habitos', 'habito_marcas']);
const dono = (req, r) => ({ household_id: req.hh, ...(PESSOAIS.has(r) && { user_id: req.uid }) });

app.get('/api/tudo', async (req, res) => {
  await gerarRecorrentes(req.hh);
  const out = {};
  for (const r of Object.keys(RECURSOS)) out[r] = (await db(r).where(dono(req, r)).orderBy('id')).map(l => normalizar(r, l));
  res.json(out);
});

// Check-in de um hábito: grava a quantidade do dia de quem está logado (null tira o check-in)
app.post('/api/habitos/:id/marca', async (req, res) => {
  const { data, qtd } = limpar('habito_marcas', { data: req.body.data, qtd: req.body.qtd });
  if (!data || (qtd != null && qtd < 0)) return res.status(400).json({ erro: 'Dia ou quantidade inválida.' });
  const h = await db('habitos').where({ id: req.params.id, ...dono(req, 'habitos') }).first();
  if (!h) return res.status(404).json({ erro: 'Hábito não encontrado.' });
  const chave = { household_id: req.hh, habito_id: h.id, user_id: req.uid, data };
  await db.transaction(async trx => {
    await trx('habito_marcas').where(chave).del();
    if (qtd != null) await trx('habito_marcas').insert({ ...chave, qtd, created_by: req.uid });
  });
  res.json({ ok: true });
});

// As marcas dos hábitos só entram pela rota de check-in acima
const recurso = (req, res, next) => RECURSOS[req.params.r] && req.params.r !== 'habito_marcas' ? next() : res.status(404).json({ erro: 'Área desconhecida.' });

app.post('/api/:r', recurso, async (req, res) => {
  const r = req.params.r, dados = limpar(r, req.body);
  const [id] = await db(r).insert({ ...dados, ...dono(req, r), created_by: req.uid });
  const novo = await db(r).where({ id: typeof id === 'object' ? id.id : id }).first();
  res.json(normalizar(r, novo));
});
app.patch('/api/:r/:id', recurso, async (req, res) => {
  const r = req.params.r, dados = limpar(r, req.body);
  const n = await db(r).where({ id: req.params.id, ...dono(req, r) }).update({ ...dados, ...dono(req, r), updated_at: db.fn.now() });
  if (!n) return res.status(404).json({ erro: 'Não encontrado.' });
  res.json(normalizar(r, await db(r).where({ id: req.params.id }).first()));
});
app.delete('/api/:r/:id', recurso, async (req, res) => {
  const n = await db(req.params.r).where({ id: req.params.id, ...dono(req, req.params.r) }).del();
  if (n && req.params.r === 'habitos') await db('habito_marcas').where({ habito_id: req.params.id, household_id: req.hh }).del();
  res.json({ ok: true });
});

app.use('/api', (err, req, res, next) => { console.error(err); res.status(500).json({ erro: 'Algo deu errado no servidor.' }); });

const dist = path.resolve('dist');
app.use(express.static(dist, { maxAge: '1h', index: false }));
app.get(/^(?!\/api).*/, (req, res) => {
  const idx = path.join(dist, 'index.html');
  fs.existsSync(idx) ? res.sendFile(idx) : res.status(200).send('Rode "npm run build" para gerar o app.');
});

const porta = Number(process.env.PORT || 3000);
const fazerBackup = () => backup().then(() => console.log('Backup feito')).catch(e => console.error('Backup falhou:', e.message));
migrar().then(migrarViagem).then(() => { fazerBackup(); setInterval(fazerBackup, 24 * 3600e3); }).then(() => app.listen(porta, () => console.log(`Família Moraes rodando na porta ${porta}`)))
  .catch(e => { console.error('Falha ao preparar o banco:', e); process.exit(1); });
