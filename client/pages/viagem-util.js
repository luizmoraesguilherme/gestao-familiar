// Regras do rateio de viagem. As contas são feitas em centavos para nunca sobrar nem faltar 1 centavo.
import { COR_CAT, dataBR, hoje } from '../util.js';

export const CAT_VIAGEM = [
  { id: 'gasolina', nome: 'Gasolina', cor: '#ff6b4a', fin: 'Transporte' }, { id: 'pedagio', nome: 'Pedágio', cor: '#5b6cff', fin: 'Transporte' },
  { id: 'alimentacao', nome: 'Alimentação', cor: '#f5a623', fin: 'Restaurantes' }, { id: 'hospedagem', nome: 'Hospedagem', cor: '#9b5cff', fin: 'Lazer' },
  { id: 'passeios', nome: 'Passeios', cor: '#22b07d', fin: 'Lazer' }, { id: 'passagem', nome: 'Passagens e transporte', cor: '#19b5c9', fin: 'Transporte' },
  { id: 'compras', nome: 'Compras', cor: '#ff4fa3', fin: 'Outros' }, { id: 'outros', nome: 'Outros', cor: '#8a94a6', fin: 'Outros' }
];
export const catViagem = id => CAT_VIAGEM.find(c => c.id === id) || CAT_VIAGEM[CAT_VIAGEM.length - 1];
const cent = v => Math.round(Number(v || 0) * 100);

// Todo mundo da viagem: a família (chave = id) e os convidados (chave = "c" + id)
export const corConvidado = id => COR_CAT[(Number(id) + 4) % COR_CAT.length];
export const pessoasDa = (t, v, membros) => [...membros.map(m => ({ id: String(m.id), nome: m.nome.split(' ')[0], cor: m.cor })),
  ...t.viagem_pessoas.filter(p => p.viagem_id === v.id).map(p => ({ id: 'c' + p.id, nome: p.nome, cor: corConvidado(p.id), convidado: true }))];

// Quem acerta junto. Com convidados, a família é um lado só e cada casal de convidados é outro; senão, cada pessoa por si
export function gruposDa(t, v, membros) {
  const ps = pessoasDa(t, v, membros), amigos = t.viagem_pessoas.filter(p => p.viagem_id === v.id);
  if (v.por_pessoa || !amigos.length) return ps.map(p => ({ id: p.id, ids: [p.id], nome: p.nome }));
  const casal = Object.fromEntries(amigos.map(p => ['c' + p.id, 'c' + (p.casal_id || p.id)])), gs = {};
  for (const p of ps) (gs[p.convidado ? casal[p.id] : 'familia'] ||= []).push(p);
  return Object.values(gs).map(l => ({ id: l[0].id, ids: l.map(p => p.id), nome: juntar(l.map(p => p.nome)) }));
}
export const juntar = nomes => nomes.length > 1 ? nomes.slice(0, -1).join(', ') + ' e ' + nomes.at(-1) : nomes[0] || '';
// "Você passa", "Vocês passam", "Ge e Isa passam" conforme quem está olhando
export function lado(grupos, id, eu) {
  const g = grupos.find(x => x.ids.includes(id)), varios = g?.ids.length > 1, meu = g?.ids.includes(eu);
  return { nome: meu ? (varios ? 'Vocês' : 'Você') : g?.nome || 'Alguém', para: meu ? (varios ? 'vocês' : 'você') : g?.nome || 'alguém', passa: varios ? 'passam' : 'passa', passou: varios ? 'passaram' : 'passou' };
}

// Quem entra na divisão: divide_com vazio = todos da viagem
export function participantes(g, pessoas) {
  const ids = String(g.divide_com ?? '').split(',').filter(Boolean), dentro = pessoas.map(m => m.id).filter(id => ids.includes(id));
  return dentro.length ? dentro : pessoas.map(m => m.id);
}
// Divide em partes iguais; o centavo que sobra vai um para cada, na ordem
function repartir(total, ids) {
  const base = Math.floor(total / ids.length), sobra = total - base * ids.length;
  return ids.map((id, i) => [id, base + (i < sobra ? 1 : 0)]);
}

// Total, quanto cada um pagou, a parte de cada um e que lado (casal ou pessoa) passa quanto para quem.
// Um acerto é guardado como um gasto pago por quem devia, só para quem recebeu: mexe no saldo e não no total.
export function rateio(gastos, membros, grupos = membros.map(m => ({ id: m.id, ids: [m.id], nome: m.nome }))) { // membros = pessoasDa(...)
  const p = Object.fromEntries(membros.map(m => [m.id, { id: m.id, pagou: 0, parte: 0, saldo: 0 }]));
  const cats = {}; let total = 0;
  if (!membros.length) return { total: 0, pessoas: [], lados: [], acertos: [], porCat: [] };
  const casa = membros.filter(m => !m.convidado).map(m => m.id);
  for (const g of gastos) {
    const v = cent(g.valor); if (v <= 0) continue;
    const pagaram = p[g.pago_por] ? [[g.pago_por, v]] : repartir(v, casa), partes = repartir(v, participantes(g, membros));
    for (const [id, x] of pagaram) { p[id].saldo += x; if (!g.acerto) p[id].pagou += x; }
    for (const [id, x] of partes) { p[id].saldo -= x; if (!g.acerto) p[id].parte += x; }
    if (!g.acerto) { total += v; const c = catViagem(g.categoria).id; cats[c] = (cats[c] || 0) + v; }
  }
  // A divisão é por pessoa; o acerto soma o saldo de cada lado
  const lados = grupos.map(g => { const s = k => g.ids.reduce((x, id) => x + (p[id]?.[k] || 0), 0); return { ...g, pagou: s('pagou'), parte: s('parte'), saldo: s('saldo') }; });
  const devem = lados.filter(x => x.saldo < 0).map(x => ({ id: x.id, v: -x.saldo })).sort((a, b) => b.v - a.v);
  const recebem = lados.filter(x => x.saldo > 0).map(x => ({ id: x.id, v: x.saldo })).sort((a, b) => b.v - a.v);
  const acertos = [];
  for (let i = 0, j = 0; i < devem.length && j < recebem.length;) {
    const v = Math.min(devem[i].v, recebem[j].v);
    acertos.push({ de: devem[i].id, para: recebem[j].id, valor: v / 100 });
    if (!(devem[i].v -= v)) i++;
    if (!(recebem[j].v -= v)) j++;
  }
  return { total: total / 100, acertos, lados: lados.map(l => ({ ...l, pagou: l.pagou / 100, parte: l.parte / 100, saldo: l.saldo / 100 })), porCat: Object.entries(cats).sort((a, b) => b[1] - a[1]).map(([id, v]) => [id, v / 100]),
    pessoas: membros.map(m => ({ id: m.id, pagou: p[m.id].pagou / 100, parte: p[m.id].parte / 100, saldo: p[m.id].saldo / 100 })) };
}

export const gastosDa = (t, v) => t.viagem_gastos.filter(g => g.viagem_id === v.id);
export const rateioDa = (t, v, membros) => rateio(gastosDa(t, v), pessoasDa(t, v, membros), gruposDa(t, v, membros));
export function periodo(v) {
  const f = s => dataBR(s).replace('.', '');
  return !v.inicio ? '' : v.fim && v.fim !== v.inicio ? `${f(v.inicio)} a ${f(v.fim)}` : f(v.inicio);
}
// Datas trocadas (volta antes da ida) são invertidas em vez de dar erro
export const arrumarDatas = d => d.inicio && d.fim && d.fim < d.inicio ? { ...d, inicio: d.fim, fim: d.inicio } : d;

// Viagem para mostrar no Início: a que está acontecendo ou, depois da volta, a que falta fechar ou acertar
export function viagemDestaque(t, membros, h = hoje()) {
  const L = t.viagens.filter(v => v.inicio && v.inicio <= h).map(v => ({ v, agora: (v.fim || v.inicio) >= h, r: rateioDa(t, v, membros) }));
  return L.find(x => x.agora) || L.filter(x => x.v.fechada_em ? x.r.acertos.length : x.r.total > 0).sort((a, b) => b.v.inicio.localeCompare(a.v.inicio))[0] || null;
}
// O que já está no app e parece viagem, para criar o rateio com um toque
export function sugestoesViagem(t) {
  const usados = new Set(t.viagens.map(v => (v.nome || '').trim().toLowerCase())), out = [];
  const add = s => { const k = (s.nome || '').trim().toLowerCase(); if (k && !usados.has(k)) { usados.add(k); out.push(s); } };
  const evs = new Set(t.viagens.map(v => v.evento_id)), metas = new Set(t.viagens.map(v => v.meta_id));
  t.eventos.filter(e => /viage|viaja/i.test(e.titulo || '') && !evs.has(e.id)).sort((a, b) => (b.data || '').localeCompare(a.data || '')).forEach(e => add({ nome: e.titulo, inicio: e.data, evento_id: e.id }));
  t.metas.filter(o => o.categoria === 'viagem' && !metas.has(o.id)).forEach(o => add({ nome: o.nome, meta_id: o.id }));
  t.lugares.filter(l => l.categoria === 'viagens').forEach(l => add({ nome: l.nome }));
  return out.slice(0, 5);
}
