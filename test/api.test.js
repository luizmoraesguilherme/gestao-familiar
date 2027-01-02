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

test('cardápio liga a compra à refeição e treino guarda tudo', async () => {
  const a = cliente(); await a('/auth/entrar', 'POST', { email: 'g@t.com', senha: '123456' });
  const b = cliente(); await b('/auth/entrar', 'POST', { email: 'o@t.com', senha: '123456' });
  const eu = (await a('/eu')).json.user.id;
  const r = (await a('/receitas', 'POST', { nome: 'Strogonoff', ingredientes: '500 g de frango\n1 caixinha de creme de leite' })).json;
  const ref = (await a('/refeicoes', 'POST', { data: '2026-12-15', tipo: 'jantar', titulo: 'Strogonoff', receita_id: r.id, ingredientes: r.ingredientes, user_id: eu })).json;
  await a('/compras', 'POST', { nome: 'Frango', qtd: '500 g', categoria: 'Açougue', feito: false, refeicao_id: ref.id });
  const f = (await a('/fichas', 'POST', { nome: 'Treino A', exercicios: 'Supino 4x10\nRemada 4x10', dias: '1,3,5', user_id: eu })).json;
  await a('/treinos', 'POST', { data: '2026-12-11', tipo: 'academia', ficha_id: f.id, duracao: 50, distancia: '', user_id: eu });
  await a('/treino_metas', 'POST', { user_id: eu, por_semana: 4 });
  const t = (await a('/tudo')).json;
  assert.equal(t.refeicoes[0].data, '2026-12-15');
  assert.equal(t.compras.find(c => c.nome === 'Frango').refeicao_id, ref.id);
  assert.equal(t.fichas[0].dias, '1,3,5');
  assert.equal(t.treinos[0].duracao, 50);
  assert.equal(t.treinos[0].distancia, null);
  assert.equal(t.treino_metas[0].por_semana, 4);
  const outro = (await b('/tudo')).json;
  assert.equal(outro.refeicoes.length + outro.treinos.length + outro.receitas.length, 0);
  assert.equal((await b(`/treinos/${t.treinos[0].id}`, 'PATCH', { duracao: 1 })).status, 404);
});

test('viagem com gastos fica na família e guarda quem pagou e a divisão', async () => {
  const a = cliente(); await a('/auth/entrar', 'POST', { email: 'g@t.com', senha: '123456' });
  const b = cliente(); await b('/auth/entrar', 'POST', { email: 'o@t.com', senha: '123456' });
  const eu = (await a('/eu')).json.user.id;
  const v = (await a('/viagens', 'POST', { nome: 'Ouro Preto', inicio: '2027-01-10', fim: '2027-01-12' })).json;
  const g = (await a('/viagem_gastos', 'POST', { viagem_id: v.id, valor: 210.55, categoria: 'gasolina', data: '2027-01-10', pago_por: String(eu), divide_com: String(eu) })).json;
  const t = (await a('/tudo')).json;
  assert.equal(t.viagens[0].fim, '2027-01-12');
  assert.deepEqual([t.viagem_gastos[0].valor, t.viagem_gastos[0].pago_por, t.viagem_gastos[0].divide_com, t.viagem_gastos[0].acerto], [210.55, String(eu), String(eu), false]);
  assert.equal((await b('/tudo')).json.viagem_gastos.length, 0);
  assert.equal((await b(`/viagem_gastos/${g.id}`, 'PATCH', { valor: 1 })).status, 404);
});

test('link da viagem: sem login, só aquela viagem, cada celular mexe só no que lançou', async () => {
  const a = cliente(); const { user, familia } = (await a('/auth/entrar', 'POST', { email: 'g@t.com', senha: '123456' })).json;
  const outra = cliente(); await outra('/auth/entrar', 'POST', { email: 'o@t.com', senha: '123456' });
  const ano = new Date().getFullYear() + 1;
  const v = (await a('/viagens', 'POST', { nome: 'Tiradentes', inicio: `${ano}-03-01` })).json, v2 = (await a('/viagens', 'POST', { nome: 'Secreta' })).json;
  const gFam = (await a('/viagem_gastos', 'POST', { viagem_id: v.id, valor: 100, categoria: 'gasolina', data: `${ano}-03-01`, pago_por: String(user.id) })).json;
  const gOutra = (await a('/viagem_gastos', 'POST', { viagem_id: v2.id, valor: 77, data: `${ano}-03-01`, pago_por: String(user.id) })).json;
  assert.equal((await outra(`/viagens/${v.id}/link`, 'POST')).status, 404);
  const { token } = (await a(`/viagens/${v.id}/link`, 'POST')).json;
  assert.equal((await a(`/viagens/${v.id}/link`, 'POST')).json.token, token);
  const pub = ap => async (rota, method = 'GET', b) => { const r = await fetch(`${BASE}/publico/viagem/${token}${rota}`, { method, headers: { 'content-type': 'application/json', 'x-aparelho': ap }, body: b && JSON.stringify(b) }); return { status: r.status, json: await r.json() }; };
  const j = pub('aparelho-do-joao-1'), m = pub('aparelho-da-maria-1');

  const ini = (await j('')).json;
  assert.deepEqual(Object.keys(ini).sort(), ['convidados', 'familia', 'gastos', 'viagem']);
  assert.deepEqual(ini.gastos.map(g => g.id), [gFam.id]);
  const txt = JSON.stringify(ini); for (const s of ['@', 'household', familia.codigo, 'Secreta', 'lancamento', 'aparelho']) assert.ok(!txt.includes(s), s);

  const joao = (await j('/pessoas', 'POST', { nome: 'João' })).json;
  assert.equal((await m('/pessoas', 'POST', { nome: 'joão' })).status, 409);
  const novo = { valor: 60, categoria: 'pedagio', data: `${ano}-03-01`, pago_por: 'c' + joao.id, anotado_por: 'c' + joao.id, viagem_id: v2.id, household_id: 999, acerto: true, lancamento_id: 1 };
  const g = (await j('/gastos', 'POST', novo)).json;
  assert.deepEqual([g.viagem_id, g.acerto, g.meu], [v.id, false, true]);
  assert.equal((await m('')).json.gastos.find(x => x.id === g.id).meu, false);
  assert.equal((await j('/gastos', 'POST', { ...novo, valor: -5 })).status, 400);
  assert.equal((await j('/gastos', 'POST', { ...novo, pago_por: 'c9999' })).status, 400);
  assert.equal((await m('/gastos/' + g.id, 'PATCH', novo)).status, 403);
  assert.equal((await j('/gastos/' + gFam.id, 'DELETE')).status, 403);
  assert.equal((await j('/gastos/' + gOutra.id, 'DELETE')).status, 404);
  assert.equal((await j('/gastos/' + g.id, 'PATCH', { ...novo, valor: 65 })).json.valor, 65);
  assert.equal((await a('/tudo')).json.viagem_gastos.find(x => x.id === g.id).valor, 65);
  assert.equal((await fetch(`${BASE}/publico/viagem/${token}/tudo`)).status, 404);

  await a(`/viagens/${v.id}`, 'PATCH', { fechada_em: `${ano}-03-05` });
  assert.equal((await j('/gastos', 'POST', novo)).status, 409);
  assert.equal((await j('/gastos/' + g.id, 'DELETE')).status, 409);
  assert.equal((await j('/pessoas', 'POST', { nome: 'Atrasado' })).status, 409);
  assert.equal((await j('')).json.viagem.fechada_em, `${ano}-03-05`);
  await a(`/viagens/${v.id}`, 'PATCH', { fechada_em: null });
  assert.equal((await j('/gastos/' + g.id, 'DELETE')).status, 200);

  await a(`/viagens/${v.id}/link`, 'DELETE');
  assert.equal((await j('')).status, 404);
  await a(`/viagens/${v.id}`, 'PATCH', { inicio: '2020-01-01' });
  assert.equal((await a(`/viagens/${v.id}/link`, 'POST')).status, 400);
});

test('hábitos são pessoais: um check-in por dia, e ninguém vê nem mexe no do outro', async () => {
  const a = cliente(), b = cliente();
  const ra = await a('/auth/cadastro', 'POST', { nome: 'Leo', email: 'hab1@t.com', senha: '123456' });
  const rb = await b('/auth/cadastro', 'POST', { nome: 'Bia', email: 'hab2@t.com', senha: '123456', codigo: ra.json.familia.codigo });
  const A = ra.json.user.id, B = rb.json.user.id, data = '2027-01-02';
  const h = (await a('/habitos', 'POST', { nome: 'Cigarro', tipo: 'reduzir', limite: 0, user_id: B })).json;
  assert.equal(h.user_id, A); assert.equal(h.limite, 0);
  const url = `/habitos/${h.id}/marca`, tudo = async c => (await c('/tudo')).json;
  for (const qtd of [1, 2, 3]) assert.equal((await a(url, 'POST', { data, qtd })).status, 200);
  assert.deepEqual((await tudo(a)).habito_marcas.map(x => [x.qtd, x.data, x.user_id]), [[3, data, A]]);
  const deB = await tudo(b);
  assert.deepEqual([deB.habitos, deB.habito_marcas], [[], []]);
  assert.equal((await b(url, 'POST', { data, qtd: 1 })).status, 404);
  assert.equal((await b(`/habitos/${h.id}`, 'PATCH', { nome: 'x' })).status, 404);
  await b(`/habitos/${h.id}`, 'DELETE');
  const marca = (await tudo(a)).habito_marcas[0];
  assert.equal((await b(`/habito_marcas/${marca.id}`, 'PATCH', { qtd: 9 })).status, 404);
  assert.equal((await b('/habito_marcas', 'POST', { habito_id: h.id, user_id: A, data, qtd: 9 })).status, 404);
  assert.equal((await a(`/habitos/${h.id}`, 'PATCH', { nome: 'Fumar', user_id: B })).json.user_id, A);
  assert.equal((await tudo(a)).habito_marcas.length, 1);
  assert.equal((await a(url, 'POST', { data: 'x', qtd: 1 })).status, 400);
  await a(url, 'POST', { data, qtd: 0 });
  assert.equal((await tudo(a)).habito_marcas[0].qtd, 0);
  await a(url, 'POST', { data, qtd: null });
  assert.equal((await tudo(a)).habito_marcas.length, 0);
  await a(url, 'POST', { data, qtd: 1 });
  await a(`/habitos/${h.id}`, 'DELETE');
  const fim = await tudo(a);
  assert.deepEqual([fim.habitos, fim.habito_marcas], [[], []]);
});
