// Lê um arquivo .vcf (vCard 2.1/3.0/4.0) exportado dos Contatos do iPhone e devolve nome, telefone e endereço.

// Quoted-printable (vCard 2.1 antigo) em UTF-8
function qp(t) {
  const bytes = [];
  const s = t.replace(/=\r?\n/g, '');
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '=' && /^[0-9A-F]{2}$/i.test(s.slice(i + 1, i + 3))) { bytes.push(parseInt(s.slice(i + 1, i + 3), 16)); i += 2; }
    else bytes.push(...new TextEncoder().encode(s[i]));
  }
  return new TextDecoder().decode(new Uint8Array(bytes));
}
const desesc = v => v.replace(/\\n/gi, ' ').replace(/\\([,;:\\])/g, '$1').trim();
// Divide por ; sem quebrar o "\;" escapado
const partes = v => v.split(/(?<!\\);/).map(desesc);

// Telefone do Brasil só com dígitos e DDD: tira +55, 0 de operadora e o 0 do DDD
export function foneBR(t) {
  let d = String(t || '').replace(/\D/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  if (d.length >= 12 && d.startsWith('55')) d = d.slice(2);
  if (d.length === 12 && d.startsWith('0')) d = d.slice(1);
  if (d.length >= 13 && d.startsWith('0')) d = d.slice(3); // 0 + operadora + DDD
  return d.length === 10 || d.length === 11 ? d : '';
}

export function lerVCard(texto) {
  // Linhas dobradas continuam com espaço/tab no começo
  const linhas = String(texto || '').replace(/\r\n|\r/g, '\n').replace(/\n[ \t]/g, '').split('\n');
  const out = [];
  let c = null, qpAberta = null;
  for (let ln of linhas) {
    if (qpAberta !== null) { qpAberta += '\n' + ln; if (ln.endsWith('=')) continue; ln = qpAberta; qpAberta = null; }
    const i = ln.indexOf(':');
    if (i < 0) continue;
    const cab = ln.slice(0, i), up = cab.toUpperCase();
    if (/QUOTED-PRINTABLE/.test(up) && ln.endsWith('=')) { qpAberta = ln; continue; }
    let val = ln.slice(i + 1);
    if (/QUOTED-PRINTABLE/.test(up)) val = qp(val);
    const [nomeCampo, ...params] = up.split(';');
    const campo = nomeCampo.replace(/^ITEM\d+\./, '');
    if (campo === 'BEGIN' && /VCARD/i.test(val)) { c = { fn: '', n: '', org: '', tels: [], adr: '' }; continue; }
    if (!c) continue;
    if (campo === 'END') {
      const nome = c.fn || c.n || c.org;
      const ordem = t => (/CELL|IPHONE|MOBILE/.test(t.tipo) ? 0 : /MAIN|PREF/.test(t.tipo) ? 1 : /FAX|PAGER/.test(t.tipo) ? 9 : 2);
      const tels = c.tels.map(t => ({ ...t, br: foneBR(t.v) })).sort((a, b) => ordem(a) - ordem(b));
      const bom = tels.find(t => t.br && !/FAX|PAGER/.test(t.tipo));
      if (nome) out.push({ name: nome.slice(0, 80), phone: bom?.br || '', original: bom?.v || tels[0]?.v || '', address: c.adr.slice(0, 200) });
      c = null; continue;
    }
    const tipo = params.join(';');
    if (campo === 'FN') c.fn = desesc(val);
    else if (campo === 'N') { const [sob, nome, meio] = partes(val); c.n = [nome, meio, sob].filter(Boolean).join(' '); }
    else if (campo === 'ORG') c.org = partes(val)[0] || '';
    else if (campo === 'TEL') c.tels.push({ v: desesc(val.replace(/^tel:/i, '')), tipo });
    else if (campo === 'ADR' && !c.adr) { const [, , rua, cidade, uf] = partes(val); c.adr = [rua, cidade, uf].filter(Boolean).join(', '); }
  }
  return out;
}
