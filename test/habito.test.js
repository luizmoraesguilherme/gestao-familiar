// Hábitos: meta por semana, contagem para diminuir, sequência e ligação com o Treino
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { somaDias } from '../client/util.js';
import { marcas, menos, media, placarHoje, resumoHab, sequenciaHab, textoHab } from '../client/pages/habito-util.js';

const H = '2027-01-08'; // sexta
const base = { habitos: [], habito_marcas: [], treinos: [] };
const com = (h, qs) => ({ ...base, habitos: [h], habito_marcas: qs.map(([n, qtd, user_id = 1]) => ({ habito_id: h.id, user_id, data: somaDias(H, n), qtd })) });

test('alguns dias por semana: conta a semana e a sequência em semanas', () => {
  const h = { id: 1, tipo: 'fazer', dias: 3, vezes: 1, user_id: 1 };
  const t = com(h, [[0, 1], [-2, 1], [-7, 1], [-8, 1], [-9, 1]]), r = resumoHab(t, h, 1, H);
  assert.equal(r.feitos, 2); assert.equal(r.seq, 1);
  assert.equal(textoHab(h, r), '2 de 3 dias na semana');
});

test('todo dia: hoje em aberto não quebra, um dia pulado quebra', () => {
  const h = { id: 1, tipo: 'fazer', dias: 7, vezes: 8 };
  assert.equal(sequenciaHab(h, marcas(com(h, [[0, 3], [-1, 8], [-2, 9], [-4, 8]]), h, 1), H), 2);
});

test('diminuir: sem check-in não é zero, e passar do limite zera', () => {
  const h = { id: 1, tipo: 'reduzir', limite: 5 };
  let r = resumoHab(com(h, [[-1, 5], [-2, 0], [-3, 6]]), h, 1, H);
  assert.equal(r.q, undefined); assert.equal(r.marcado, false); assert.equal(r.seq, 2);
  r = resumoHab(com(h, [[0, 6], [-1, 5]]), h, 1, H);
  assert.equal(r.seq, 0); assert.equal(r.ok, false); assert.equal(r.marcado, true);
  assert.equal(media(marcas(com(h, [[0, 4], [-2, 0]]), h, 1), H), 2);
  assert.equal(menos(1), null); assert.equal(menos(0), null); assert.equal(menos(3), 2);
});

test('dos dois: cada um tem o seu check-in', () => {
  const h = { id: 1, tipo: 'fazer', dias: 7, user_id: null }, t = com(h, [[0, 1, 2]]);
  assert.equal(placarHoje(t, 1, H).feitos, 0); assert.equal(placarHoje(t, 2, H).feitos, 1);
  assert.equal(placarHoje({ ...t, habitos: [{ ...h, user_id: 2 }] }, 1, H).total, 0);
});

test('ligado ao Treino: o treino anotado vale como check-in', () => {
  const h = { id: 1, tipo: 'fazer', dias: 3, treino: 'academia' };
  const t = { ...base, treinos: [{ data: H, user_id: null, tipo: 'academia' }, { data: somaDias(H, -1), user_id: 1, tipo: 'corrida' }, { data: somaDias(H, -2), user_id: 2, tipo: 'academia' }] };
  assert.deepEqual([...marcas(t, h, 1).keys()], [H]);
  assert.equal(marcas(t, { ...h, treino: 'tudo' }, 1).size, 2);
});
