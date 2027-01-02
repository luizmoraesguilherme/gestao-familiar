// Hábitos: contas do check-in, meta e sequência. Sem React aqui para dar para testar no Node.
import { hoje, segunda, somaDias } from '../util.js';
import { doUsuario } from './treino-util.js';

// tipo "fazer": fazer `vezes` no dia, em `dias` da semana. tipo "reduzir": contar quantas vezes, com `limite` por dia (vazio = só contar, 0 = parar)
// `treino` preenchido: o check-in É o treino anotado na área Treino ("tudo" ou um tipo), para não anotar em dois lugares
export const reduz = h => h.tipo === 'reduzir';
export const vezesDia = h => h.treino ? 1 : Math.max(1, h.vezes || 1);
export const diasMeta = h => Math.min(7, Math.max(1, h.dias || 7));
export const conta = h => reduz(h) || vezesDia(h) > 1; // usa o contador − / + em vez do círculo de marcar
export const treinosDoDia = (t, h, uid, d) => t.treinos.filter(x => x.data === d && doUsuario(x, uid) && (h.treino === 'tudo' || x.tipo === h.treino));

// Dia -> quantidade. Dia fora do mapa = sem check-in (diferente de 0, que é "hoje não")
export function marcas(t, h, uid) {
  const m = new Map();
  if (h.treino) { for (const x of t.treinos) if (x.data && doUsuario(x, uid) && (h.treino === 'tudo' || x.tipo === h.treino)) m.set(x.data, 1); }
  else for (const x of t.habito_marcas) if (x.habito_id === h.id && x.user_id === uid && x.data) m.set(x.data, x.qtd ?? 0);
  return m;
}
export const cumpriu = (h, q) => q != null && (reduz(h) ? h.limite == null || q <= h.limite : q >= vezesDia(h));
export const feitosNaSemana = (h, m, ini) => { let n = 0; for (let i = 0; i < 7; i++) if (cumpriu(h, m.get(somaDias(ini, i)))) n++; return n; };
export const porSemana = h => !reduz(h) && diasMeta(h) < 7;

// Sequência em dias, ou em semanas quando a meta é de alguns dias por semana. O período atual ainda aberto não quebra a sequência
export function sequenciaHab(h, m, hj = hoje()) {
  if (reduz(h) && h.limite == null) return 0;
  let n = 0;
  if (porSemana(h)) {
    const ini = segunda(hj);
    if (feitosNaSemana(h, m, ini) >= diasMeta(h)) n++;
    for (let i = 1; i < 520 && feitosNaSemana(h, m, somaDias(ini, -7 * i)) >= diasMeta(h); i++) n++;
    return n;
  }
  const q = m.get(hj);
  if (cumpriu(h, q)) n++; else if (reduz(h) && q != null) return 0; // passou do limite hoje
  for (let i = 1; i < 3660 && cumpriu(h, m.get(somaDias(hj, -i))); i++) n++;
  return n;
}
// Média por dia com check-in, de `ate` para trás
export function media(m, ate, n = 7) {
  let soma = 0, d = 0;
  for (let i = 0; i < n; i++) { const q = m.get(somaDias(ate, -i)); if (q != null) { soma += q; d++; } }
  return d ? soma / d : null;
}
export const dec = v => Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 1 });
const pl = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
export const textoSeq = (h, n) => porSemana(h) ? pl(n, 'semana seguida', 'semanas seguidas') : pl(n, 'dia seguido', 'dias seguidos');

export function resumoHab(t, h, uid, hj = hoje()) {
  const m = marcas(t, h, uid), q = m.get(hj), feitos = feitosNaSemana(h, m, segunda(hj));
  return { m, q, feitos, ok: cumpriu(h, q), marcado: reduz(h) ? q != null : cumpriu(h, q), seq: sequenciaHab(h, m, hj), media: media(m, hj), antes: media(m, somaDias(hj, -7)) };
}
export function textoHab(h, r) {
  if (!reduz(h)) return `${r.feitos} de ${diasMeta(h)} ${diasMeta(h) === 1 ? 'dia' : 'dias'} na semana`;
  return h.limite == null ? 'Só contando' : h.limite === 0 ? 'Meta: zero' : `Limite: ${h.limite} por dia`;
}
// Média dos últimos 7 dias comparada com os 7 anteriores
export const textoMedia = r => r.media == null ? '' : `Média ${dec(r.media)} por dia${r.antes != null ? ` · antes ${dec(r.antes)}` : ''}`;
export const habitosDe = (t, uid) => t.habitos.filter(h => h.user_id == null || h.user_id === uid);
export const placarHoje = (t, uid, hj = hoje()) => { const l = habitosDe(t, uid).map(h => [h, resumoHab(t, h, uid, hj)]); return { lista: l, total: l.length, feitos: l.filter(([, r]) => r.marcado).length }; };
// Um toque no contador para baixo: de 1 volta para "sem check-in" (0 só quando a pessoa diz "nenhum hoje")
export const menos = q => q > 1 ? q - 1 : null;
