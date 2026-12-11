// Treino: semana de segunda a domingo, meta, sequência e quem treinou junto
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { segunda, semana, somaDias } from '../client/util.js';
import { diasTreinados, sequencia, resumoTreino, duracao, exercicios, textoDias, frasePosTreino } from '../client/pages/treino-util.js';

test('semana começa na segunda', () => {
  assert.equal(segunda('2026-12-11'), '2026-12-07');
  assert.equal(segunda('2026-12-13'), '2026-12-07');
  assert.equal(segunda('2026-12-14'), '2026-12-14');
  assert.deepEqual(semana('2026-12-31').slice(0, 2), ['2026-12-28', '2026-12-29']);
});

test('conta dias (não treinos) e treino junto vale para os dois', () => {
  const treinos = [{ data: '2026-12-08', user_id: 1 }, { data: '2026-12-08', user_id: 1 }, { data: '2026-12-09', user_id: null }, { data: '2026-12-10', user_id: 2 }];
  assert.equal(diasTreinados(treinos, 1, '2026-12-07', '2026-12-13').size, 2);
  assert.equal(diasTreinados(treinos, 2, '2026-12-07', '2026-12-13').size, 2);
});

test('sequência de semanas batendo a meta', () => {
  const h = '2026-12-11', ini = segunda(h), t = [];
  for (let s = 1; s <= 3; s++) for (let d = 0; d < 3; d++) t.push({ data: somaDias(ini, -7 * s + d), user_id: 1 });
  assert.equal(sequencia(t, 1, 3, h), 3);
  t.push({ data: ini, user_id: 1 }, { data: somaDias(ini, 1), user_id: 1 }, { data: somaDias(ini, 2), user_id: 1 });
  assert.equal(sequencia(t, 1, 3, h), 4);
  assert.equal(sequencia(t, 1, 4, h), 0);
});

test('resumo: meta padrão 3, ficha do dia e se usa a área', () => {
  const t = { treinos: [], treino_metas: [], fichas: [{ id: 9, nome: 'Treino A', user_id: 1, dias: '1,3,5' }] };
  const r = resumoTreino(t, 1, '2026-12-11');
  assert.equal(r.meta, 3); assert.equal(r.fichaHoje?.nome, 'Treino A'); assert.equal(r.usa, true);
  assert.equal(resumoTreino(t, 2, '2026-12-11').usa, false);
  assert.equal(resumoTreino({ ...t, treino_metas: [{ user_id: 1, por_semana: 5 }] }, 1, '2026-12-12').fichaHoje, null);
});

test('textos: duração, exercícios, dias e mensagem da meta', () => {
  assert.equal(duracao(45), '45 min'); assert.equal(duracao(90), '1h30'); assert.equal(duracao(60), '1h'); assert.equal(duracao(0), '');
  assert.deepEqual(exercicios('1. Supino 4x10\n- Remada\n\n4x10 abdominal'), ['Supino 4x10', 'Remada', '4x10 abdominal']);
  assert.equal(textoDias('1,3,5'), 'seg, qua, sex');
  assert.match(frasePosTreino(2, 3, 3), /Meta da semana batida/);
  assert.match(frasePosTreino(0, 1, 3), /1 de 3.*Faltam 2/); assert.match(frasePosTreino(1, 2, 3), /Falta 1\./);
});
