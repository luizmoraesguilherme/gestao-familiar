// Cardápio: leitura dos ingredientes, seção do mercado e receitas prontas
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lerIngrediente, lerLista, secao, chave, RECEITAS_PRONTAS } from '../client/pages/cozinha.js';

const ler = l => { const i = lerIngrediente(l); return [i.qtd, i.nome, i.secao]; };

test('separa quantidade, unidade e nome do ingrediente', () => {
  assert.deepEqual(ler('500 g de carne'), ['500 g', 'Carne', 'Açougue']);
  assert.deepEqual(ler('1 caixinha de creme de leite'), ['1 caixinha', 'Creme de leite', 'Mercado']);
  assert.deepEqual(ler('3 colheres de sopa de ketchup'), ['3 colheres de sopa', 'Ketchup', 'Mercado']);
  assert.deepEqual(ler('1/2 cebola'), ['1/2', 'Cebola', 'Hortifrúti']);
  assert.deepEqual(ler('meia xícara de leite'), ['meia xícara', 'Leite', 'Mercado']);
  assert.deepEqual(ler('4 pães de hambúrguer'), ['4', 'Pães de hambúrguer', 'Padaria']);
  assert.deepEqual(ler('- 2 tomates'), ['2', 'Tomates', 'Hortifrúti']);
  assert.deepEqual(ler('Batata palha'), ['', 'Batata palha', 'Mercado']);
  assert.deepEqual(ler('1 limão'), ['1', 'Limão', 'Hortifrúti']);
});

test('o que é de casa ou opcional vem desmarcado', () => {
  const sal = lerIngrediente('Sal a gosto');
  assert.equal(sal.nome, 'Sal'); assert.equal(sal.basico, true);
  const ch = lerIngrediente('1 vidro de champignon (opcional)');
  assert.equal(ch.nome, 'Champignon'); assert.equal(ch.opcional, true); assert.equal(ch.basico, false); assert.equal(ch.secao, 'Mercado');
  assert.equal(lerIngrediente('500 g de frango').basico, false);
});

test('mesma chave para plural, acento e maiúscula; lista sem repetidos', () => {
  assert.equal(chave('Cebolas'), chave('cebola'));
  assert.equal(chave('FEIJÃO'), chave('feijao'));
  assert.equal(chave('Limões'), chave('limão'));
  assert.equal(lerLista('1 cebola\n\n2 cebolas\nAlho').length, 2);
});

test('seção do mercado pelo nome e pela embalagem', () => {
  assert.equal(secao('Batata'), 'Hortifrúti');
  assert.equal(secao('Molho de tomate'), 'Mercado');
  assert.equal(secao('Peito de frango'), 'Açougue');
  assert.equal(secao('Peito de peru'), 'Mercado');
  assert.equal(secao('Milho', 'lata'), 'Mercado');
  assert.equal(secao('Desodorante'), 'Mercado');
});

test('receitas prontas: todas as linhas viram itens com nome', () => {
  assert.ok(RECEITAS_PRONTAS.some(r => /strogonoff/i.test(r.nome)));
  for (const r of RECEITAS_PRONTAS) {
    const itens = lerLista(r.ingredientes);
    assert.ok(itens.length >= 3, r.nome);
    for (const i of itens) assert.ok(i.nome && i.k, `${r.nome}: ${i.linha}`);
  }
});
