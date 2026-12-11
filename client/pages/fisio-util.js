import { api } from '../store.jsx';
import { iso, pd, waze } from '../util.js';
import { chavePix } from './pix.js';

export const STATUS = { pendente: ['Aguardando', '#c77d00'], confirmado: ['Confirmado', 'var(--fis)'], concluido: ['Feito', 'var(--ok)'], faltou: ['Faltou', 'var(--erro)'], recusado: ['Recusado', 'var(--erro)'], cancelado: ['Desmarcado', 'var(--mute)'] };
export const METODOS = [['pix', 'Pix'], ['dinheiro', 'Dinheiro'], ['cartao', 'Cartão'], ['outro', 'Outro']];
export const nomeMetodo = k => METODOS.find(m => m[0] === k)?.[1] || 'Outro';
const COMO = { pix: 'via Pix', dinheiro: 'em dinheiro', cartao: 'no cartão' };
export const somaDias = (s, n) => { const d = pd(s); d.setDate(d.getDate() + n); return iso(d); };
const waNum = p => { let d = String(p || '').replace(/\D/g, ''); if (d.length <= 11) d = '55' + d; return d; };
export const wa = (p, txt) => `https://wa.me/${waNum(p)}${txt ? '?text=' + encodeURIComponent(txt) : ''}`;
export { waze };
// "Dona Maria Silva" vira "Dona Maria"; "Carla Mendes" vira "Carla"
export const primeiro = n => { const w = String(n || '').trim().split(/\s+/); return /^(dona|seu|sr\.?|sra\.?|dr\.?|dra\.?)$/i.test(w[0]) && w[1] ? `${w[0]} ${w[1]}` : w[0]; };
export const diaLongo = d => { const s = pd(d).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }); return s[0].toUpperCase() + s.slice(1); };
export const diaCurto = d => pd(d).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' }).replace('.', '');
export const fone = p => { const d = String(p || '').replace(/\D/g, '').slice(-11); return d.length === 11 ? `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}` : d.length === 10 ? `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}` : p; };
export const fisio = (u, o) => api('/fisio/painel/' + u, o).catch(e => {
  if (e.status === 404 && o?.method) e.message = 'O sistema da Gabi ainda não foi atualizado para isso. Falta reimplantar o projeto dela.';
  throw e;
});
// Valor digitado ("1.200,50", "150") para número
export const valor = s => { let t = String(s ?? '').trim().replace(/[^\d.,]/g, ''); if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.'); else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, ''); return t === '' ? null : Number(t); };
export const emReais = n => n == null ? '' : String(n.toFixed(2)).replace('.', ',');

// Aniversário: dias até o próximo (0 = hoje) e idade que faz
export function aniversario(nasc, hojeS) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(nasc || '')) return null;
  const h = pd(hojeS), ano = h.getFullYear();
  let prox = new Date(ano, Number(nasc.slice(5, 7)) - 1, Number(nasc.slice(8, 10)));
  if (prox < new Date(ano, h.getMonth(), h.getDate())) prox = new Date(ano + 1, prox.getMonth(), prox.getDate());
  return { dias: Math.round((prox - new Date(ano, h.getMonth(), h.getDate())) / 86400000), idade: prox.getFullYear() - Number(nasc.slice(0, 4)), dia: iso(prox) };
}

// Ajustes do negócio (vêm do sistema da Gabi e entram nas mensagens)
export const CFG = { nome: 'Gabriela', crefito: '', pix: '', meta: '', falta_conta: '1', antecedencia: '24', intervalo: '30' };
export const setCFG = s => Object.assign(CFG, s || {});
const nome = () => primeiro(CFG.nome) || 'Gabriela';
const assinatura = () => `${nome()}, fisioterapeuta${CFG.crefito ? ` (CREFITO ${CFG.crefito})` : ''}`;
const regra = () => Number(CFG.antecedencia) > 0 ? `\nSe precisar remarcar, me avise com ${CFG.antecedencia}h de antecedência.` : '';
// Cobrança e renovação saem como aviso automático (impessoal), com valor e chave Pix
const chaveTxt = () => { const k = chavePix(CFG.pix); return CFG.pix ? `🔑 Chave Pix${k ? ` (${k.tipo})` : ''}: ${CFG.pix.trim()}` : '💬 Responda esta mensagem para receber a chave Pix.'; };
const rodape = () => `_Mensagem automática da agenda de ${assinatura()}._`;
const linhas = l => l.filter(x => x != null).join('\n');

// Mensagens prontas de WhatsApp (a Gabi envia do celular dela com um toque)
const quando = (slot, hoje) => { const d = slot.slice(0, 10); return d === hoje ? 'hoje' : d === somaDias(hoje, 1) ? 'amanhã' : diaLongo(d).toLowerCase(); };
export const MSG = {
  lembrete: (b, svc, hoje) => `Olá, ${primeiro(b.name)}! Aqui é a ${assinatura()}. Passando para lembrar do seu atendimento de ${svc.toLowerCase()} ${quando(b.slot, hoje)}${quando(b.slot, hoje).includes(',') ? '' : ` (${diaCurto(b.slot.slice(0, 10))})`}, às ${b.slot.slice(11)}${b.address ? `, em ${b.address}` : ''}. Está tudo certo? 😊`,
  confirmacao: (bs, svc) => bs.length === 1
    ? `Olá, ${primeiro(bs[0].name)}! Aqui é a ${assinatura()}. Confirmo seu atendimento de ${svc.toLowerCase()} ${diaLongo(bs[0].slot.slice(0, 10)).toLowerCase()}, às ${bs[0].slot.slice(11)}${bs[0].address ? `, em ${bs[0].address}` : ''}.${regra()}\nQualquer coisa, é só me chamar por aqui.`
    : `Olá, ${primeiro(bs[0].name)}! Aqui é a ${assinatura()}. Suas sessões de ${svc.toLowerCase()} estão marcadas:\n${bs.map(b => `• ${diaCurto(b.slot.slice(0, 10))} às ${b.slot.slice(11)}`).join('\n')}${regra()}\nQualquer coisa, é só me chamar por aqui.`,
  remarcado: (b) => `Olá, ${primeiro(b.name)}! Aqui é a ${nome()}. Seu atendimento foi remarcado para ${diaLongo(b.slot.slice(0, 10)).toLowerCase()}, às ${b.slot.slice(11)}. Se não puder nesse horário, me avisa por aqui.`,
  cancelado: (b) => `Olá, ${primeiro(b.name)}! Aqui é a ${nome()}. Precisei desmarcar o atendimento de ${diaLongo(b.slot.slice(0, 10)).toLowerCase()}, às ${b.slot.slice(11)}. Vamos ver outro horário?`,
  falta: (b, hoje) => `Olá, ${primeiro(b.name)}! Aqui é a ${nome()}. Senti sua falta no atendimento ${b.slot.slice(0, 10) === hoje ? 'de hoje' : `de ${diaLongo(b.slot.slice(0, 10)).toLowerCase()}`}, às ${b.slot.slice(11)}. Está tudo bem? Quer que eu veja outro horário para você?`,
  calendario: (p, sessoes, svc) => {
    const prox = sessoes.filter(x => x.status === 'confirmado' || x.status === 'pendente').sort((a, b) => a.slot.localeCompare(b.slot));
    const feitas = p.used ?? sessoes.filter(x => x.status === 'concluido').length;
    return `Olá, ${primeiro(p.name)}! Aqui é a ${nome()}. Seguem as datas das suas sessões de ${svc.toLowerCase()}:\n${prox.map(x => `• ${diaCurto(x.slot.slice(0, 10))} às ${x.slot.slice(11)}`).join('\n')}\n${feitas ? `Já fizemos ${feitas} de ${p.sessions}. ` : ''}Se precisar mudar algum horário, me avisa por aqui. 😊`;
  },
  proximas: (n, bs, svc) => `Olá, ${primeiro(n)}! Aqui é a ${nome()}. Seus próximos atendimentos:\n${bs.map(x => `• ${diaCurto(x.slot.slice(0, 10))} às ${x.slot.slice(11)} (${svc(x.service).toLowerCase()})`).join('\n')}\nQualquer coisa, é só me chamar por aqui.`,
  // v: valor do novo pacote (tabela de preços), já formatado
  renovacao: (p, svc, v) => {
    const faltam = p.remaining ?? p.sessions - p.done;
    return linhas(['🤖 *Aviso automático de renovação*', '',
      `Olá, ${primeiro(p.name)}! ${faltam > 0 ? `Seu pacote de ${svc.toLowerCase()} está terminando: ${faltam === 1 ? 'falta 1 sessão' : `faltam ${faltam} sessões`}.` : `Seu pacote de ${svc.toLowerCase()} chegou ao fim.`}`, '',
      'Para renovar e manter seus dias e horários:',
      `📦 Novo pacote: ${p.sessions} sessões`, v ? `💰 Valor: *${v}*` : null, chaveTxt(), '',
      'Depois do pagamento, é só responder esta mensagem que já reservamos as próximas datas.', rodape()]);
  },
  // oque: "do pacote de 8 sessões", "do atendimento de 12/12", "dos seus atendimentos"; o: { pago, total } já formatados
  cobranca: (n, oque, v, o = {}) => linhas(['🤖 *Aviso automático de pagamento*', '',
    `Olá, ${primeiro(n)}! Consta em aberto o pagamento ${oque}.`, '',
    `💰 Valor${o.pago ? ' em aberto' : ''}: *${v}*`, o.pago ? `✅ Já pago: ${o.pago}${o.total ? ` de ${o.total}` : ''}` : null, chaveTxt(), '',
    'Se já pagou, é só desconsiderar este aviso.', rodape()]),
  recibo: (n, v, metodo, oque, falta) => `Olá, ${primeiro(n)}! Recebi ${v}${COMO[metodo] ? ` ${COMO[metodo]}` : ''}, referente ${oque.replace(/^do /, 'ao ')}. ${falta ? `Fica faltando ${falta}.` : 'Está tudo pago.'} Obrigada! 😊\n${assinatura()}`,
  aniversario: (n) => `Feliz aniversário, ${primeiro(n)}! 🎉 Que seu novo ano venha com muita saúde, disposição e alegria. Um abraço carinhoso da ${nome()}.`,
  saudade: (n) => `Olá, ${primeiro(n)}! Aqui é a ${nome()}. Faz um tempinho que a gente não se vê. Como você está? Se quiser retomar os atendimentos, tenho horários nesta semana. 😊`
};
export const oquePacote = p => `do pacote de ${p.sessions} sessões`;
export const oqueAvulso = b => `do atendimento de ${pd(b.slot.slice(0, 10)).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}`;

// Lembretes já enviados ficam marcados neste aparelho
const CH = 'fisio-lembretes';
export const lembreteEnviado = id => { try { return JSON.parse(localStorage.getItem(CH) || '[]').includes(id); } catch { return false; } };
export const marcarLembrete = id => { try { const l = JSON.parse(localStorage.getItem(CH) || '[]'); localStorage.setItem(CH, JSON.stringify([...l.filter(x => x !== id), id].slice(-300))); } catch {} };
