import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pixCopiaECola, chavePix, crc16 } from '../client/pages/pix.js';

test('Pix copia e cola igual ao exemplo do manual do Banco Central', () => {
  const c = pixCopiaECola({ chave: '123e4567-e12b-12d1-a456-426655440000', nome: 'Fulano de Tal', cidade: 'BRASILIA' });
  assert.equal(c, '00020126580014br.gov.bcb.pix0136123e4567-e12b-12d1-a456-4266554400005204000053039865802BR5913Fulano de Tal6008BRASILIA62070503***63041D3D');
});

test('Pix com valor, descrição sem acento, txid e CRC conferido', () => {
  const c = pixCopiaECola({ chave: '11.222.333/0001-81', nome: 'Gabriela Conceição', valor: 150, txid: 'AT-42', descricao: 'Atendimento 10/12 – sessão' });
  assert.match(c, /^00020126640014br\.gov\.bcb\.pix011411222333000181/);
  assert.ok(c.includes('5406150.00'));
  assert.ok(c.includes('5918Gabriela Conceicao'));
  assert.ok(c.includes('6006BRASIL'));
  assert.ok(c.includes('62080504AT42'));
  assert.ok(c.includes('0224Atendimento 10/12 sessao'));
  assert.equal(c.slice(-4), '7BBF'); // conferido com binascii.crc_hqx do Python
  assert.equal(c.slice(-4), crc16(c.slice(0, -4)));
});

test('tipos de chave Pix', () => {
  assert.deepEqual(chavePix('11.222.333/0001-81'), { tipo: 'CNPJ', chave: '11222333000181' });
  assert.deepEqual(chavePix('529.982.247-25'), { tipo: 'CPF', chave: '52998224725' });
  assert.deepEqual(chavePix('(11) 98765-4321'), { tipo: 'celular', chave: '+5511987654321' });
  assert.deepEqual(chavePix('11 98765-4321'), { tipo: 'celular', chave: '+5511987654321' });
  assert.deepEqual(chavePix('+55 11 98765-4321'), { tipo: 'celular', chave: '+5511987654321' });
  assert.deepEqual(chavePix('11987654321'), { tipo: 'celular', chave: '+5511987654321' });
  assert.deepEqual(chavePix(' Gabi.Fisio@Email.com '), { tipo: 'e-mail', chave: 'gabi.fisio@email.com' });
  assert.equal(chavePix('123E4567-E12B-12D1-A456-426655440000').tipo, 'chave aleatória');
  for (const ruim of ['', 'abc', '1234', '11.222.333/0001-82', '(11) 3333-4444']) assert.equal(chavePix(ruim), null, ruim);
  assert.equal(pixCopiaECola({ chave: 'abc', valor: 10 }), null);
});
