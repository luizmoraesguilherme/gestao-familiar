// Pix copia e cola (BR Code estático) montado no próprio app, com a chave cadastrada e o valor certo.
// Não passa por nenhum banco nem API: o dinheiro cai direto na conta dona da chave.
// Formato do Banco Central (EMV): cada campo é ID (2 dígitos) + tamanho (2 dígitos) + valor; no fim vem o CRC16.

const campo = (id, v) => id + String(v.length).padStart(2, '0') + v;
// Bancos leem melhor sem acento: "São José" vira "Sao Jose"
const semAcento = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\x20-\x7E]/g, '').replace(/\s+/g, ' ').trim();

export const crc16 = s => {
  let c = 0xFFFF;
  for (let i = 0; i < s.length; i++) {
    c ^= s.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) c = c & 0x8000 ? ((c << 1) ^ 0x1021) & 0xFFFF : (c << 1) & 0xFFFF;
  }
  return c.toString(16).toUpperCase().padStart(4, '0');
};

const digitoCpf = (d, n) => { let s = 0; for (let i = 0; i < n; i++) s += Number(d[i]) * (n + 1 - i); const r = (s * 10) % 11; return r === 10 ? 0 : r; };
const cpfOk = d => !/^(\d)\1{10}$/.test(d) && digitoCpf(d, 9) === Number(d[9]) && digitoCpf(d, 10) === Number(d[10]);
const digitoCnpj = (d, n) => { const p = n === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]; let s = 0; for (let i = 0; i < n; i++) s += Number(d[i]) * p[i]; const r = s % 11; return r < 2 ? 0 : 11 - r; };
const cnpjOk = d => !/^(\d)\1{13}$/.test(d) && digitoCnpj(d, 12) === Number(d[12]) && digitoCnpj(d, 13) === Number(d[13]);

// Descobre o tipo da chave e devolve no formato que o Pix exige (ou null se não der para usar)
export const chavePix = bruta => {
  const s = String(bruta || '').trim();
  if (!s) return null;
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s)) return { tipo: 'chave aleatória', chave: s.toLowerCase() };
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) return s.length <= 77 ? { tipo: 'e-mail', chave: s.toLowerCase() } : null;
  if (/[^\d\s().+/-]/.test(s)) return null;
  const d = s.replace(/\D/g, '');
  const pareceFone = s.startsWith('+') || /\(/.test(s) || /^\d{2}\s/.test(s);
  if (d.length === 14 && cnpjOk(d)) return { tipo: 'CNPJ', chave: d };
  if (d.length === 11 && !pareceFone && cpfOk(d)) return { tipo: 'CPF', chave: d };
  if (d.length === 13 && d.startsWith('55') && d[4] === '9') return { tipo: 'celular', chave: '+' + d };
  if (d.length === 11 && d[2] === '9' && !s.startsWith('+')) return { tipo: 'celular', chave: '+55' + d };
  return null;
};

// Monta o código. valor em reais (número); txid só com letras e números (aparece no extrato de quem recebe)
export const pixCopiaECola = ({ chave, nome, cidade, valor, txid, descricao }) => {
  const k = chavePix(chave);
  if (!k) return null;
  const base = campo('00', 'br.gov.bcb.pix') + campo('01', k.chave);
  const desc = semAcento(descricao).slice(0, Math.max(0, 99 - base.length - 4));
  const conta = base + (desc.length >= 3 ? campo('02', desc) : '');
  const v = Number(valor);
  const ref = String(txid || '').replace(/[^A-Za-z0-9]/g, '').slice(0, 25) || '***';
  const corpo = campo('00', '01') + campo('26', conta) + campo('52', '0000') + campo('53', '986')
    + (v > 0 ? campo('54', v.toFixed(2)) : '') + campo('58', 'BR')
    + campo('59', semAcento(nome).slice(0, 25) || 'RECEBEDOR') + campo('60', semAcento(cidade).slice(0, 15) || 'BRASIL')
    + campo('62', campo('05', ref)) + '6304';
  return corpo + crc16(corpo);
};
