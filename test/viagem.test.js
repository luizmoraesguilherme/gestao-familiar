// Rateio das viagens: quem pagou, a parte de cada um e o acerto
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { arrumarDatas, gruposDa, lado, pessoasDa, rateio, rateioDa, sugestoesViagem, viagemDestaque } from '../client/pages/viagem-util.js';

const F = [{ id: 1, nome: 'Guilherme Moraes' }, { id: 2, nome: 'Gabi' }];
const M = pessoasDa({ viagem_pessoas: [] }, { id: 1 }, F);

test('divide igual e diz quem passa quanto', () => {
  const r = rateio([{ valor: 200, pago_por: '1', categoria: 'gasolina' }, { valor: 30, pago_por: '2', categoria: 'pedagio' }], M);
  assert.equal(r.total, 230);
  assert.deepEqual(r.acertos, [{ de: '2', para: '1', valor: 85 }]);
  assert.deepEqual(r.pessoas.map(p => [p.pagou, p.parte]), [[200, 115], [30, 115]]);
  assert.deepEqual(r.porCat, [['gasolina', 200], ['pedagio', 30]]);
});
test('gasto só de um não entra na conta do outro', () => {
  assert.deepEqual(rateio([{ valor: 50, pago_por: '1', divide_com: '1' }], M).acertos, []);
  assert.deepEqual(rateio([{ valor: 50, pago_por: '1', divide_com: '2' }], M).acertos, [{ de: '2', para: '1', valor: 50 }]);
});
test('pago pelos dois não gera dívida, nem com centavo ímpar', () => {
  assert.deepEqual(rateio([{ valor: 10.01, pago_por: null }], M).acertos, []);
});
test('acerto zera o saldo sem mudar o total; acerto parcial deixa o resto', () => {
  const g = { valor: 100, pago_por: '1' }, ac = v => ({ valor: v, pago_por: '2', divide_com: '1', acerto: true });
  const r = rateio([g, ac(50)], M);
  assert.equal(r.total, 100); assert.deepEqual(r.acertos, []); assert.equal(r.pessoas[1].pagou, 0);
  assert.deepEqual(rateio([g, ac(20)], M).acertos, [{ de: '2', para: '1', valor: 30 }]);
});
test('centavos fecham com três pessoas', () => {
  const r = rateio([{ valor: 100, pago_por: '1' }, { valor: 0.1, pago_por: '2' }], [...M, { id: 'c3', nome: 'Ana', convidado: true }]);
  assert.equal(Math.round(r.pessoas.reduce((s, p) => s + p.parte, 0) * 100), 10010);
  assert.equal(Math.round(r.pessoas.reduce((s, p) => s + p.saldo, 0) * 100), 0);
});
test('destaque do Início: em andamento primeiro, depois a que falta acertar', () => {
  const t = { viagens: [{ id: 1, nome: 'Ouro Preto', inicio: '2026-12-01', fim: '2026-12-03' }, { id: 2, nome: 'Praia', inicio: '2026-12-20', fim: '2026-12-28' }], viagem_gastos: [{ viagem_id: 1, valor: 10, pago_por: '1' }], viagem_pessoas: [] };
  assert.equal(viagemDestaque(t, F, '2026-12-21').v.id, 2);
  assert.equal(viagemDestaque(t, F, '2026-12-30').v.id, 1);
  assert.equal(viagemDestaque(t, F, '2026-11-30'), null);
  t.viagens[0].fechada_em = '2026-12-04';
  assert.equal(viagemDestaque(t, F, '2026-12-30').v.id, 1);
  t.viagem_gastos.push({ viagem_id: 1, valor: 5, pago_por: '2', divide_com: '1', acerto: true });
  assert.equal(viagemDestaque(t, F, '2026-12-30'), null);
});
test('datas trocadas e sugestões sem repetir', () => {
  assert.deepEqual(arrumarDatas({ inicio: '2026-12-10', fim: '2026-12-08' }), { inicio: '2026-12-08', fim: '2026-12-10' });
  const t = { viagens: [{ nome: 'Bahia' }], eventos: [{ id: 5, titulo: 'Viagem Ouro Preto', data: '2027-01-10' }, { id: 6, titulo: 'Dentista' }], metas: [{ id: 1, nome: 'bahia', categoria: 'viagem' }], lugares: [{ nome: 'Tiradentes', categoria: 'viagens' }] };
  assert.deepEqual(sugestoesViagem(t).map(s => s.nome), ['Viagem Ouro Preto', 'Tiradentes']);
});
test('com amigos: todos dividem, a família pagando junto não cobra dos amigos a mais', () => {
  const P = pessoasDa({ viagem_pessoas: [{ id: 2, viagem_id: 9, nome: 'João' }, { id: 3, viagem_id: 8, nome: 'De outra viagem' }] }, { id: 9 }, F);
  assert.deepEqual(P.map(p => p.id), ['1', '2', 'c2']);
  assert.deepEqual(rateio([{ valor: 90, pago_por: 'c2' }], P).acertos, [{ de: '1', para: 'c2', valor: 30 }, { de: '2', para: 'c2', valor: 30 }]);
  const r = rateio([{ valor: 90, pago_por: null }], P);
  assert.deepEqual(r.acertos, [{ de: 'c2', para: '1', valor: 15 }, { de: 'c2', para: '2', valor: 15 }]);
});
test('fechamento por casal: soma o saldo de cada casal e ignora dívida dentro dele', () => {
  const v = { id: 9 }, t = { viagem_pessoas: [{ id: 2, viagem_id: 9, nome: 'Isa', casal_id: 2 }, { id: 3, viagem_id: 9, nome: 'Ge', casal_id: 2 }], viagem_gastos: [
    { viagem_id: 9, valor: 400, pago_por: 'c3' }, { viagem_id: 9, valor: 100, pago_por: '2' }] };
  const r = rateioDa(t, v, F);
  assert.deepEqual(r.lados.map(l => [l.nome, l.pagou, l.parte]), [['Guilherme e Gabi', 100, 250], ['Isa e Ge', 400, 250]]);
  assert.deepEqual(r.acertos, [{ de: '1', para: 'c2', valor: 150 }]);
  assert.deepEqual([lado(r.lados, '1', '2').nome, lado(r.lados, '1', 'c2').nome, lado(r.lados, 'c2', '1').para], ['Vocês', 'Guilherme e Gabi', 'Isa e Ge']);
  t.viagem_gastos.push({ viagem_id: 9, valor: 150, pago_por: '1', divide_com: 'c3', acerto: true });
  assert.deepEqual(rateioDa(t, v, F).acertos, []);
  assert.equal(rateioDa(t, { id: 9, por_pessoa: true }, F).lados.length, 4);
  // Só os dois na viagem: continua mostrando quem deve a quem
  assert.equal(gruposDa({ viagem_pessoas: [] }, v, F).length, 2);
});
