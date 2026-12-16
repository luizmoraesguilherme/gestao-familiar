import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lerVCard, foneBR } from '../client/pages/vcard.js';

test('vCard 3.0 do iPhone: nome, celular preferido e endereço', () => {
  const vcf = [
    'BEGIN:VCARD', 'VERSION:3.0', 'PRODID:-//Apple Inc.//iPhone OS 18.0//EN',
    'N:Souza;Ana;Maria;;', 'FN:Ana Maria Souza',
    'TEL;type=HOME;type=VOICE:(12) 3922-1111',
    'item1.TEL;type=CELL;type=pref:+55 12 99111-2222',
    'item2.ADR;type=HOME;type=pref:;;Rua das Flores\\, 10;São José dos Campos;SP;12200-000;Brasil',
    'END:VCARD',
    'BEGIN:VCARD', 'VERSION:3.0', 'N:;Bia;;;', 'TEL;type=CELL:011 98888-7777', 'END:VCARD',
    'BEGIN:VCARD', 'VERSION:3.0', 'FN:Sem telefone', 'END:VCARD',
  ].join('\r\n');
  const r = lerVCard(vcf);
  assert.equal(r.length, 3);
  assert.deepEqual(r[0], { name: 'Ana Maria Souza', phone: '12991112222', original: '+55 12 99111-2222', address: 'Rua das Flores, 10, São José dos Campos, SP' });
  assert.equal(r[1].name, 'Bia'); assert.equal(r[1].phone, '11988887777');
  assert.equal(r[2].phone, '');
});

test('vCard 2.1 com quoted-printable e linha dobrada', () => {
  const vcf = 'BEGIN:VCARD\nVERSION:2.1\nFN;CHARSET=UTF-8;ENCODING=QUOTED-PRINTABLE:Jo=C3=A3o Concei=C3=A7=\n=C3=A3o\nTEL;CELL:+5512\n 988776655\nEND:VCARD\n';
  const r = lerVCard(vcf);
  assert.equal(r[0].name, 'João Conceição'); assert.equal(r[0].phone, '12988776655');
});

test('telefone sem DDD não serve', () => {
  assert.equal(foneBR('99111-2222'), '');
  assert.equal(foneBR('0 15 12 99111-2222'), '12991112222');
  assert.equal(foneBR('(12) 3922-1111'), '1239221111');
});
