// Treino: contas da semana, meta e sequência. Sem React aqui para dar para testar no Node.
import { dias, dataBR, hoje, pd, segunda, somaDias } from '../util.js';

export const TIPOS_TREINO = [['academia', 'Academia'], ['corrida', 'Corrida'], ['caminhada', 'Caminhada'], ['bike', 'Bike'], ['natacao', 'Natação'],
  ['funcional', 'Funcional'], ['yoga', 'Yoga ou pilates'], ['esporte', 'Esporte'], ['outro', 'Outro']];
export const COM_DISTANCIA = ['corrida', 'caminhada', 'bike', 'natacao'];
export const nomeTreino = id => (TIPOS_TREINO.find(x => x[0] === id) || TIPOS_TREINO[TIPOS_TREINO.length - 1])[1];
// Dias da ficha guardados como no JavaScript (0 = domingo), mostrados de segunda a domingo
export const DIAS_FICHA = [['1', 'Seg'], ['2', 'Ter'], ['3', 'Qua'], ['4', 'Qui'], ['5', 'Sex'], ['6', 'Sáb'], ['0', 'Dom']];
export const diasFicha = s => String(s ?? '').split(',').filter(x => x.trim() !== '').map(Number);
export const textoDias = s => { const d = diasFicha(s); return d.length === 7 ? 'todo dia' : DIAS_FICHA.filter(([n]) => d.includes(Number(n))).map(x => x[1].toLowerCase()).join(', '); };
export const exercicios = txt => String(txt ?? '').split('\n').map(l => l.replace(/^\s*(?:[-•*·–]+|\d+[.)])\s*/, '').trim()).filter(Boolean);

// Treino com user_id vazio foi "os dois juntos": conta para cada um
export const doUsuario = (x, uid) => x.user_id == null || x.user_id === uid;
export const diasTreinados = (treinos, uid, ini, fim) => new Set(treinos.filter(x => x.data && doUsuario(x, uid) && x.data >= ini && x.data <= fim).map(x => x.data));
export const metaDe = (metas, uid) => metas.find(m => m.user_id === uid)?.por_semana || 3;

// Semanas seguidas batendo a meta (a semana atual só entra se já bateu)
export function sequencia(treinos, uid, meta, h = hoje()) {
  const ini = segunda(h); let n = 0;
  if (diasTreinados(treinos, uid, ini, somaDias(ini, 6)).size >= meta) n++;
  for (let i = 1; i < 260; i++) {
    const s = somaDias(ini, -7 * i);
    if (diasTreinados(treinos, uid, s, somaDias(s, 6)).size >= meta) n++; else break;
  }
  return n;
}

export function resumoTreino(t, uid, h = hoje()) {
  const meta = metaDe(t.treino_metas, uid), ini = segunda(h), feitos = diasTreinados(t.treinos, uid, ini, somaDias(ini, 6));
  const meus = t.treinos.filter(x => x.data && doUsuario(x, uid)).sort((a, b) => b.data.localeCompare(a.data));
  const dow = pd(h).getDay();
  const fichaHoje = t.fichas.filter(f => doUsuario(f, uid) && diasFicha(f.dias).includes(dow)).sort((a, b) => (b.user_id === uid) - (a.user_id === uid))[0] || null;
  return { meta, feitos: feitos.size, dias: feitos, hoje: feitos.has(h), ultimo: meus[0] || null, fichaHoje, seq: sequencia(t.treinos, uid, meta, h),
    usa: meus.length > 0 || t.treino_metas.some(m => m.user_id === uid) || t.fichas.some(f => doUsuario(f, uid)) };
}

export const duracao = m => !(m > 0) ? '' : m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, '0') : ''}` : `${m} min`;
export const km = v => `${Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} km`;
export const quandoFoi = s => { const n = -dias(s); return n <= 0 ? 'hoje' : n === 1 ? 'ontem' : n < 7 ? `há ${n} dias` : `em ${dataBR(s).replace('.', '')}`; };
// Mensagem depois de anotar: comemora quando bate a meta
export function frasePosTreino(antes, depois, meta) {
  if (depois >= meta && antes < meta) return `Meta da semana batida: ${depois} de ${meta}! 🎉`;
  if (depois >= meta) return `Treino anotado. ${depois} na semana, acima da meta!`;
  if (depois === antes) return 'Treino anotado.';
  return `Treino anotado: ${depois} de ${meta} na semana. ${meta - depois === 1 ? 'Falta' : 'Faltam'} ${meta - depois}.`;
}
