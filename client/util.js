export const pad = n => String(n).padStart(2, '0');
export const ym = d => d.getFullYear() + '-' + pad(d.getMonth() + 1);
export const iso = d => ym(d) + '-' + pad(d.getDate());
export const hoje = () => iso(new Date());
export const pd = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d || 1); };
export const dias = s => Math.round((pd(s) - pd(hoje())) / 864e5);
export const brl = v => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
export const brlCurto = v => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
export const dataBR = (s, o = { day: 'numeric', month: 'short' }) => s ? pd(s).toLocaleDateString('pt-BR', o) : '';
export const nomeMes = m => { const s = pd(m).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }); return s[0].toUpperCase() + s.slice(1); };
export const somaMes = (m, n) => { const d = pd(m); d.setMonth(d.getMonth() + n); return ym(d); };
export const num = s => { s = String(s ?? '').trim().replace(/[R$\s]/g, ''); if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.'); else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, ''); return Number(s) || 0; };
export const saudacao = () => { const h = new Date().getHours(); return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'; };
export const linkSeguro = u => /^https:\/\//i.test(u || '') ? u : null;
// Abre o Waze já navegando até o endereço (no celular abre o app; sem o app, abre o site do Waze)
export const waze = q => 'https://waze.com/ul?q=' + encodeURIComponent(q || '') + '&navigate=yes';
export const wazeLugar = l => waze([l.nome, l.endereco].filter(Boolean).join(', '));
export const proxMes = s => { const d = pd(s), dia = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + 1); const fim = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); d.setDate(Math.min(dia, fim)); return iso(d); };

export const CAT_DESPESA = ['Moradia', 'Mercado', 'Contas de casa', 'Transporte', 'Saúde', 'Lazer', 'Restaurantes', 'Educação', 'Pets', 'Assinaturas', 'Outros'];
export const CAT_RECEITA = ['Salário', 'Extra', 'Investimentos', 'Outros'];
export const CAT_COMPRAS = ['Mercado', 'Hortifrúti', 'Açougue', 'Padaria', 'Limpeza', 'Higiene', 'Farmácia', 'Pets', 'Outros'];
export const CAT_LUGARES = [
  { id: 'comer', nome: 'Comer', cor: '#ff6b4a' }, { id: 'bares', nome: 'Bares e cafés', cor: '#a35cff' },
  { id: 'passeios', nome: 'Passeios', cor: '#22b07d' }, { id: 'cultura', nome: 'Shows e cultura', cor: '#4a7dff' },
  { id: 'viagens', nome: 'Viagens', cor: '#f5a623' }
];
export const FREQ = { diaria: ['Todo dia', 1], semanal: ['Toda semana', 7], quinzenal: ['A cada 15 dias', 15], mensal: ['Todo mês', 30] };
export const COR_CAT = ['#ff6b4a', '#4a7dff', '#22b07d', '#f5a623', '#a35cff', '#ff4fa3', '#19b5c9', '#8a6a4f', '#5b6475', '#c4d600', '#e0457b'];

// Gasto do mês = lançamentos de despesa + contas pagas que venceram no mês
export function financasDoMes(t, m) {
  const lanc = t.lancamentos.filter(l => (l.data || '').slice(0, 7) === m);
  const contas = t.contas.filter(c => (c.vencimento || '').slice(0, 7) === m);
  const receitas = lanc.filter(l => l.tipo === 'receita').reduce((s, l) => s + l.valor, 0);
  const despLanc = lanc.filter(l => l.tipo !== 'receita');
  const pagas = contas.filter(c => c.pago);
  const despesas = despLanc.reduce((s, l) => s + l.valor, 0) + pagas.reduce((s, c) => s + c.valor, 0);
  const aPagar = contas.filter(c => !c.pago).reduce((s, c) => s + c.valor, 0);
  const porCat = {};
  for (const l of despLanc) porCat[l.categoria || 'Outros'] = (porCat[l.categoria || 'Outros'] || 0) + l.valor;
  for (const c of pagas) porCat[c.categoria || 'Contas de casa'] = (porCat[c.categoria || 'Contas de casa'] || 0) + c.valor;
  return { receitas, despesas, aPagar, saldo: receitas - despesas, porCat, contas, lanc };
}
export function tarefaStatus(t) {
  const f = FREQ[t.frequencia] || FREQ.semanal;
  if (!t.ultima_vez) return { atrasada: true, faltam: 0, txt: 'Ainda não feita' };
  const faltam = f[1] - (-dias(t.ultima_vez));
  return { atrasada: faltam < 0, faltam, txt: faltam < 0 ? `Atrasada ${-faltam} dia${faltam < -1 ? 's' : ''}` : faltam === 0 ? 'Fazer hoje' : `Em ${faltam} dia${faltam > 1 ? 's' : ''}` };
}
export const PRIORIDADES = [
  { id: 'urgente', nome: 'Urgente', cor: '#e5484d', peso: 0 }, { id: 'alta', nome: 'Alta', cor: '#ff8a3d', peso: 1 },
  { id: 'media', nome: 'Média', cor: '#ffb020', peso: 2 }, { id: 'baixa', nome: 'Quando der', cor: '#8a94a6', peso: 3 }
];
export const prio = id => PRIORIDADES.find(p => p.id === id) || PRIORIDADES[2];
export const COMODOS = ['Sala', 'Cozinha', 'Quarto', 'Banheiro', 'Lavanderia', 'Área externa', 'Carro', 'Geral'];
export const CAT_OBJ = [
  { id: 'viagem', nome: 'Viagem', cor: '#19b5c9' }, { id: 'casa', nome: 'Casa', cor: '#9b5cff' }, { id: 'dinheiro', nome: 'Dinheiro', cor: '#16a974' },
  { id: 'saude', nome: 'Saúde', cor: '#ff6b4a' }, { id: 'carreira', nome: 'Carreira e estudos', cor: '#4a7dff' }, { id: 'casal', nome: 'Nós dois', cor: '#ff4fa3' }, { id: 'outro', nome: 'Outro', cor: '#f5a623' }
];
export const catObj = id => CAT_OBJ.find(c => c.id === id) || CAT_OBJ[CAT_OBJ.length - 1];
// Progresso do objetivo: média entre etapas feitas e dinheiro juntado (o que existir)
export function progressoObj(o, etapas) {
  const es = etapas.filter(e => e.meta_id === o.id), feitas = es.filter(e => e.feito).length;
  const partes = [];
  if (es.length) partes.push(feitas / es.length);
  if (o.alvo > 0) partes.push(Math.min(1, (o.atual || 0) / o.alvo));
  const p = o.concluido ? 1 : partes.length ? partes.reduce((a, b) => a + b, 0) / partes.length : 0;
  const prox = es.filter(e => !e.feito).sort((a, b) => (a.ordem || 0) - (b.ordem || 0) || String(a.id).localeCompare(String(b.id)))[0];
  return { p, es, feitas, prox };
}
export function mesesAte(s) { if (!s) return null; const a = new Date(), b = pd(s); return Math.max(0, (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth()); }
export const TIPOS_MANUT = [
  { id: 'oleo', nome: 'Troca de óleo', meses: 12, km: 10000 }, { id: 'revisao', nome: 'Revisão', meses: 12, km: 10000 },
  { id: 'pneus', nome: 'Rodízio de pneus', meses: 0, km: 10000 }, { id: 'ipva', nome: 'IPVA', meses: 12, km: 0 },
  { id: 'licenciamento', nome: 'Licenciamento', meses: 12, km: 0 }, { id: 'seguro', nome: 'Seguro', meses: 12, km: 0 },
  { id: 'outro', nome: 'Outro', meses: 0, km: 0 }
];
export const somaMeses = (s, n) => { const d = pd(s), dia = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + n); d.setDate(Math.min(dia, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); return iso(d); };
// Situação de uma manutenção: vence pelo que chegar primeiro, data ou quilometragem
export function manutStatus(m, v) {
  const d = m.data_prevista ? dias(m.data_prevista) : null, k = m.km_previsto && v?.km_atual != null ? m.km_previsto - v.km_atual : null;
  const atrasada = (d != null && d < 0) || (k != null && k < 0), breve = !atrasada && ((d != null && d <= 30) || (k != null && k <= 1000));
  const partes = [];
  if (d != null) partes.push(d < 0 ? `venceu há ${-d} dia${d < -1 ? 's' : ''}` : d === 0 ? 'vence hoje' : d <= 60 ? `em ${d} dia${d > 1 ? 's' : ''}` : `em ${dataBR(m.data_prevista, { month: 'short', year: 'numeric' })}`);
  if (k != null) partes.push(k < 0 ? `passou ${(-k).toLocaleString('pt-BR')} km` : `faltam ${k.toLocaleString('pt-BR')} km`);
  return { atrasada, breve, d, k, txt: partes.join(' ou ') || 'sem prazo definido' };
}

// Semana de segunda a domingo (cardápio e treino)
export const DIAS_CURTOS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
export const somaDias = (s, n) => { const d = pd(s); d.setDate(d.getDate() + n); return iso(d); };
export const segunda = (s = hoje()) => { const d = pd(s); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return iso(d); };
export const semana = s => Array.from({ length: 7 }, (_, i) => somaDias(segunda(s), i));
export const rotuloSemana = s => { const ini = segunda(s), fim = somaDias(ini, 6);
  return ini.slice(5, 7) === fim.slice(5, 7) ? `${Number(ini.slice(8))} a ${dataBR(fim, { day: 'numeric', month: 'short' }).replace('.', '')}` : `${dataBR(ini).replace('.', '')} a ${dataBR(fim).replace('.', '')}`; };
export const diaSemana = s => dataBR(s, { weekday: 'long' }).split('-')[0];
// "hoje", "amanhã", "terça" (até 6 dias), "ontem", "há 3 dias" ou a data
export const quando = s => { const n = dias(s); return n === 0 ? 'hoje' : n === 1 ? 'amanhã' : n === -1 ? 'ontem' : n > 1 && n < 7 ? diaSemana(s) : n < -1 && n > -7 ? `há ${-n} dias` : dataBR(s).replace('.', ''); };
