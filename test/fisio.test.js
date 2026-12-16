// Card da Gabi: sobe um painel falso no lugar do site dela e confere acesso e repasse
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const PORTA = 4000 + Math.floor(Math.random() * 90);
const BASE = `http://127.0.0.1:${PORTA}/api`;
const SENHA = 'senha-do-painel-teste';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'familia-fisio-'));
let srv, painel, portaPainel;
const vistos = []; let logins = 0, expirar = false, senhaPainel = SENHA;

function cliente() {
  let cookie = '';
  return async (url, metodo = 'GET', corpo) => {
    const r = await fetch(BASE + url, { method: metodo, headers: { 'content-type': 'application/json', cookie }, body: corpo ? JSON.stringify(corpo) : undefined });
    const sc = r.headers.get('set-cookie'); if (sc) cookie = sc.split(';')[0];
    return { status: r.status, json: await r.json().catch(() => null) };
  };
}

before(async () => {
  painel = http.createServer(async (req, res) => {
    let corpo = ''; for await (const c of req) corpo += c;
    const send = (s, j, h = {}) => { res.writeHead(s, { 'content-type': 'application/json', ...h }); res.end(JSON.stringify(j)); };
    if (req.url === '/api/admin/login') {
      logins++;
      return JSON.parse(corpo).password === senhaPainel ? send(200, { ok: true }, { 'set-cookie': `gabi_session=tok${logins}; HttpOnly; SameSite=Strict; Path=/` }) : send(401, { error: 'Senha incorreta.' });
    }
    if (expirar || !/gabi_session=tok\d+/.test(req.headers.cookie || '')) { expirar = false; return send(401, { error: 'Entre com a senha do painel.' }); }
    vistos.push({ m: req.method, url: req.url, corpo });
    if (req.url.startsWith('/api/admin/bookings') && req.method === 'GET') return send(200, { bookings: [{ id: 1, name: 'Maria', slot: '2026-12-12T09:00', status: 'pendente', service: 'idosos' }], total: 1, counts: { pendente: 1 } });
    if (req.url === '/api/admin/bookings/1' && req.method === 'PATCH') return send(200, { booking: { id: 1, status: JSON.parse(corpo).status } });
    if (req.url === '/api/admin/bookings' && req.method === 'POST' && !JSON.parse(corpo).force) return send(409, { error: 'Fica apertado.', conflito: { slot: '2026-12-12T09:00', name: 'Maria', gap: 0 }, forcar: true });
    send(200, { ok: true });
  });
  await new Promise(r => painel.listen(0, '127.0.0.1', r));
  portaPainel = painel.address().port;
  srv = spawn(process.execPath, ['server/index.js'], { env: { ...process.env, PORT: String(PORTA), DATA_DIR: dir, NODE_ENV: 'test', GABI_URL: `http://127.0.0.1:${portaPainel}` }, stdio: 'pipe' });
  for (let i = 0; i < 50; i++) { try { await fetch(BASE + '/eu'); return; } catch { await new Promise(r => setTimeout(r, 100)); } }
  throw new Error('servidor não subiu');
});
after(() => { srv?.kill(); painel?.close(); fs.rmSync(dir, { recursive: true, force: true }); });

test('card da Gabi: ligar com a senha, repassar ao painel e restringir a uma pessoa', async () => {
  const g = cliente(), gabi = cliente(), fora = cliente();
  const rg = await g('/auth/cadastro', 'POST', { nome: 'Guilherme', email: 'g@f.com', senha: '123456' });
  const rb = await gabi('/auth/cadastro', 'POST', { nome: 'Gabi', email: 'gabi@f.com', senha: '123456', codigo: rg.json.familia.codigo });
  await fora('/auth/cadastro', 'POST', { nome: 'Outro', email: 'x@f.com', senha: '123456' });
  assert.deepEqual(rg.json.fisio, { disponivel: true, ligado: false, pode: false });

  assert.equal((await g('/fisio/painel/bookings')).status, 403);
  assert.equal((await g('/fisio/ligar', 'POST', { senha: 'errada' })).status, 401);
  const lig = await g('/fisio/ligar', 'POST', { senha: SENHA });
  assert.equal(lig.json.pode, true); assert.equal(lig.json.acesso, 'todos');
  assert.equal((await gabi('/eu')).json.fisio.pode, true);

  const ag = await gabi('/fisio/painel/bookings?from=2026-12-11&status=pendente,confirmado');
  assert.equal(ag.status, 200); assert.equal(ag.json.bookings[0].name, 'Maria');
  assert.equal(vistos.at(-1).url, '/api/admin/bookings?from=2026-12-11&status=pendente,confirmado');
  const conf = await g('/fisio/painel/bookings/1', 'PATCH', { status: 'confirmado' });
  assert.equal(conf.json.booking.status, 'confirmado');

  // Só as rotas liberadas passam; produtos, pedidos e fotos continuam só no site dela
  assert.equal((await g('/fisio/painel/orders')).status, 404);
  assert.equal((await g('/fisio/painel/products', 'POST', {})).status, 404);
  assert.equal((await g('/fisio/painel/payments/1', 'PATCH', {})).status, 404);
  // Ajustes, tabela de preços e pagamentos passam
  assert.equal((await g('/fisio/painel/settings')).status, 200);
  assert.equal((await g('/fisio/painel/prices', 'PUT', { service: 'idosos', plan: 'avulso', price: '150' })).status, 200);
  assert.equal((await g('/fisio/painel/payments', 'POST', { packageId: 1, amount: '100', method: 'pix' })).status, 200);
  assert.equal(vistos.at(-1).url, '/api/admin/payments');
  // Link da ficha de anamnese: criar passa pelo proxy logado
  assert.equal((await g('/fisio/painel/clients/12991112222/form-link', 'POST', {})).status, 200);
  assert.equal(vistos.at(-1).url, '/api/admin/clients/12991112222/form-link');
  // A cliente abre e envia sem login; token estranho nem chega no painel
  const tk = 'abcdefghijklmnopqrstuvwxyz012345';
  const pub = await fetch(BASE + '/publico/anamnese/' + tk);
  assert.equal(pub.status, 200); assert.equal(vistos.at(-1).url, '/api/admin/forms/' + tk);
  const pubPost = await fetch(BASE + '/publico/anamnese/' + tk, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ anamnese: { queixa: 'joelho' } }) });
  assert.equal(pubPost.status, 200); assert.deepEqual(JSON.parse(vistos.at(-1).corpo), { anamnese: { queixa: 'joelho' } });
  const n = vistos.length;
  assert.equal((await fetch(BASE + '/publico/anamnese/curto')).status, 404);
  await fetch(BASE + '/publico/anamnese/' + tk + '/x');
  assert.equal(vistos.length, n);
  // Importar contatos da agenda passa
  assert.equal((await g('/fisio/painel/clients/import', 'POST', { contacts: [] })).status, 200);
  assert.equal(vistos.at(-1).url, '/api/admin/clients/import');
  // Horário apertado: o app recebe os detalhes para perguntar "marcar mesmo assim?"
  const ap = await g('/fisio/painel/bookings', 'POST', { slots: ['2026-12-12T08:00'] });
  assert.equal(ap.status, 409); assert.equal(ap.json.forcar, true); assert.equal(ap.json.conflito.name, 'Maria'); assert.equal(ap.json.erro, 'Fica apertado.');
  assert.equal((await g('/fisio/painel/bookings', 'POST', { slots: ['2026-12-12T08:00'], force: true })).status, 200);
  assert.equal((await g('/fisio/painel/../login', 'POST', {})).status, 404);

  // Sessão do painel expirou: entra de novo sozinho
  const antes = logins; expirar = true;
  assert.equal((await g('/fisio/painel/clients')).status, 200);
  assert.equal(logins, antes + 1);

  // Outra família não vê nada
  assert.equal((await fora('/fisio/painel/bookings')).status, 403);
  assert.deepEqual((await fora('/eu')).json.fisio, { ligado: false, disponivel: false, pode: false });
  assert.equal((await fora('/fisio/ligar', 'POST', { senha: SENHA })).status, 403);

  // Deixa só para a Gabi
  const so = await gabi('/fisio/acesso', 'PATCH', { acesso: [rb.json.user.id] });
  assert.deepEqual(so.json.acesso, [rb.json.user.id]);
  assert.equal((await g('/fisio/painel/bookings')).status, 403);
  assert.equal((await g('/eu')).json.fisio.pode, false);
  assert.equal((await g('/fisio/acesso', 'PATCH', { acesso: 'todos' })).status, 403);
  assert.equal((await gabi('/fisio/acesso', 'PATCH', { acesso: [rg.json.user.id] })).status, 400);
  assert.equal((await gabi('/fisio/painel/bookings')).status, 200);

  // A Gabi trocou a senha do painel: o app pede a nova e volta a funcionar
  senhaPainel = 'senha-nova'; expirar = true;
  const r = await gabi('/fisio/painel/bookings');
  assert.equal(r.status, 409); assert.equal(r.json.religar, true);
  assert.equal((await gabi('/fisio/ligar', 'POST', { senha: 'senha-nova' })).json.pode, true);
  assert.equal((await gabi('/fisio/painel/bookings')).status, 200);
  assert.deepEqual((await gabi('/eu')).json.fisio.acesso, [rb.json.user.id]);
});
