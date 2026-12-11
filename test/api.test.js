// Testes da API: sobe o servidor com um banco temporário e exercita os fluxos principais
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const PORTA = 3900 + Math.floor(Math.random() * 90);
const BASE = `http://127.0.0.1:${PORTA}/api`;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'familia-'));
let srv;

function cliente() {
  let cookie = '';
  return async (url, metodo = 'GET', corpo) => {
    const r = await fetch(BASE + url, { method: metodo, headers: { 'content-type': 'application/json', cookie }, body: corpo ? JSON.stringify(corpo) : undefined });
    const sc = r.headers.get('set-cookie'); if (sc) cookie = sc.split(';')[0];
    return { status: r.status, json: await r.json().catch(() => null) };
  };
}

before(async () => {
  srv = spawn(process.execPath, ['server/index.js'], { env: { ...process.env, PORT: String(PORTA), DATA_DIR: dir, NODE_ENV: 'test' }, stdio: 'pipe' });
  for (let i = 0; i < 50; i++) { try { await fetch(BASE + '/eu'); return; } catch { await new Promise(r => setTimeout(r, 100)); } }
  throw new Error('servidor não subiu');
});
after(() => { srv?.kill(); fs.rmSync(dir, { recursive: true, force: true }); });

test('cadastro, convite, dados compartilhados e isolamento', async () => {
  const a = cliente(), b = cliente(), c = cliente();
  const ra = await a('/auth/cadastro', 'POST', { nome: 'Guilherme', email: 'g@t.com', senha: '123456' });
  assert.equal(ra.status, 200);
  const rb = await b('/auth/cadastro', 'POST', { nome: 'Ana', email: 'a@t.com', senha: '123456', codigo: ra.json.familia.codigo });
  assert.equal(rb.json.familia.id, ra.json.familia.id);
  await c('/auth/cadastro', 'POST', { nome: 'Outro', email: 'o@t.com', senha: '123456' });
  const item = await a('/compras', 'POST', { nome: 'Leite', feito: false, campoInvalido: 'x' });
  assert.equal(item.json.campoInvalido, undefined);
  assert.equal((await b('/tudo')).json.compras.length, 1);
  assert.equal((await c('/tudo')).json.compras.length, 0);
  assert.equal((await c(`/compras/${item.json.id}`, 'PATCH', { nome: 'hack' })).status, 404);
});

test('login errado e senha curta', async () => {
  const x = cliente();
  assert.equal((await x('/auth/entrar', 'POST', { email: 'g@t.com', senha: 'errada' })).status, 401);
  assert.equal((await x('/auth/cadastro', 'POST', { nome: 'Z', email: 'z@t.com', senha: '1' })).status, 400);
  assert.equal((await x('/tudo')).status, 401);
});

test('contas fixas geram os próximos meses', async () => {
  const a = cliente(); await a('/auth/entrar', 'POST', { email: 'g@t.com', senha: '123456' });
  const d = new Date(); d.setMonth(d.getMonth() - 2);
  const venc = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-31`;
  await a('/contas', 'POST', { descricao: 'Aluguel', valor: 2000, vencimento: venc, recorrente: true, pago: false });
  const contas = (await a('/tudo')).json.contas.filter(c => c.descricao === 'Aluguel');
  assert.equal(contas.length, 4);
  assert.equal(new Set(contas.map(c => c.vencimento)).size, 4);
  assert.equal((await a('/tudo')).json.contas.filter(c => c.descricao === 'Aluguel').length, 4);
});

test('redefinir senha com código da outra pessoa', async () => {
  const a = cliente(), b = cliente();
  const eu = (await a('/auth/entrar', 'POST', { email: 'g@t.com', senha: '123456' })).json;
  const ana = eu.membros.find(m => m.nome === 'Ana');
  const { json } = await a(`/membros/${ana.id}/codigo-senha`, 'POST');
  assert.equal((await b('/auth/redefinir', 'POST', { email: 'a@t.com', codigo: 'ERRADO', senha: 'novasenha' })).status, 400);
  assert.equal((await b('/auth/redefinir', 'POST', { email: 'a@t.com', codigo: json.codigo, senha: 'novasenha' })).status, 200);
  assert.equal((await b('/auth/redefinir', 'POST', { email: 'a@t.com', codigo: json.codigo, senha: 'outra123' })).status, 400);
  assert.equal((await b('/auth/entrar', 'POST', { email: 'a@t.com', senha: 'novasenha' })).status, 200);
});

test('objetivos com etapas', async () => {
  const a = cliente(); await a('/auth/entrar', 'POST', { email: 'g@t.com', senha: '123456' });
  const o = (await a('/metas', 'POST', { nome: 'Bahia', alvo: 8000, atual: 1000, categoria: 'viagem' })).json;
  await a('/etapas', 'POST', { meta_id: o.id, titulo: 'Reservar hotel', feito: true });
  const t = (await a('/tudo')).json;
  assert.equal(t.etapas[0].feito, true);
  assert.equal(t.metas[0].alvo, 8000);
});
