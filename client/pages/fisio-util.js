import { api } from '../store.jsx';
import { iso, pd } from '../util.js';

export const STATUS = { pendente: ['Aguardando', '#c77d00'], confirmado: ['Confirmado', 'var(--fis)'], concluido: ['Feito', 'var(--ok)'], recusado: ['Recusado', 'var(--erro)'], cancelado: ['Cancelado', 'var(--mute)'] };
export const somaDias = (s, n) => { const d = pd(s); d.setDate(d.getDate() + n); return iso(d); };
const waNum = p => { let d = String(p || '').replace(/\D/g, ''); if (d.length <= 11) d = '55' + d; return d; };
export const wa = (p, txt) => `https://wa.me/${waNum(p)}${txt ? '?text=' + encodeURIComponent(txt) : ''}`;
export const mapa = end => 'https://maps.apple.com/?q=' + encodeURIComponent(end || '');
export const primeiro = n => String(n || '').split(' ')[0];
export const diaLongo = d => { const s = pd(d).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }); return s[0].toUpperCase() + s.slice(1); };
export const diaCurto = d => pd(d).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' }).replace('.', '');
export const fone = p => { const d = String(p || '').replace(/\D/g, '').slice(-11); return d.length === 11 ? `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}` : d.length === 10 ? `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}` : p; };
export const fisio = (u, o) => api('/fisio/painel/' + u, o).catch(e => {
  if (e.status === 404 && o?.method) e.message = 'O sistema da Gabi ainda não foi atualizado para isso. Falta reimplantar o projeto dela.';
  throw e;
});

// Mensagens prontas de WhatsApp (a Gabi envia do celular dela com um toque)
const quando = (slot, hoje) => { const d = slot.slice(0, 10); return d === hoje ? 'hoje' : d === somaDias(hoje, 1) ? 'amanhã' : diaLongo(d).toLowerCase(); };
export const MSG = {
  lembrete: (b, svc, hoje) => `Olá, ${primeiro(b.name)}! Aqui é a Gabriela, fisioterapeuta. Passando para lembrar do seu atendimento de ${svc.toLowerCase()} ${quando(b.slot, hoje)}${quando(b.slot, hoje).includes(',') ? '' : ` (${diaCurto(b.slot.slice(0, 10))})`}, às ${b.slot.slice(11)}${b.address ? `, em ${b.address}` : ''}. Está tudo certo? 😊`,
  confirmacao: (bs, svc) => bs.length === 1
    ? `Olá, ${primeiro(bs[0].name)}! Aqui é a Gabriela, fisioterapeuta. Confirmo seu atendimento de ${svc.toLowerCase()} ${diaLongo(bs[0].slot.slice(0, 10)).toLowerCase()}, às ${bs[0].slot.slice(11)}${bs[0].address ? `, em ${bs[0].address}` : ''}. Qualquer coisa, é só me chamar por aqui.`
    : `Olá, ${primeiro(bs[0].name)}! Aqui é a Gabriela, fisioterapeuta. Suas sessões de ${svc.toLowerCase()} estão marcadas:\n${bs.map(b => `• ${diaCurto(b.slot.slice(0, 10))} às ${b.slot.slice(11)}`).join('\n')}\nQualquer coisa, é só me chamar por aqui.`,
  remarcado: (b) => `Olá, ${primeiro(b.name)}! Aqui é a Gabriela. Seu atendimento foi remarcado para ${diaLongo(b.slot.slice(0, 10)).toLowerCase()}, às ${b.slot.slice(11)}. Se não puder nesse horário, me avisa por aqui.`,
  cancelado: (b) => `Olá, ${primeiro(b.name)}! Aqui é a Gabriela. Precisei desmarcar o atendimento de ${diaLongo(b.slot.slice(0, 10)).toLowerCase()}, às ${b.slot.slice(11)}. Vamos ver outro horário?`,
  calendario: (p, sessoes, svc) => {
    const prox = sessoes.filter(x => x.status === 'confirmado' || x.status === 'pendente').sort((a, b) => a.slot.localeCompare(b.slot));
    const feitas = sessoes.filter(x => x.status === 'concluido').length;
    return `Olá, ${primeiro(p.name)}! Aqui é a Gabriela. Seguem as datas das suas sessões de ${svc.toLowerCase()}:\n${prox.map(x => `• ${diaCurto(x.slot.slice(0, 10))} às ${x.slot.slice(11)}`).join('\n')}\n${feitas ? `Já fizemos ${feitas} de ${p.sessions}. ` : ''}Se precisar mudar algum horário, me avisa por aqui. 😊`;
  },
  proximas: (nome, bs, svc) => `Olá, ${primeiro(nome)}! Aqui é a Gabriela. Seus próximos atendimentos:\n${bs.map(x => `• ${diaCurto(x.slot.slice(0, 10))} às ${x.slot.slice(11)} (${svc(x.service).toLowerCase()})`).join('\n')}\nQualquer coisa, é só me chamar por aqui.`,
  renovacao: (p, svc, valor) => {
    const faltam = p.sessions - p.done;
    return `Olá, ${primeiro(p.name)}! Aqui é a Gabriela. ${faltam > 0 ? `Seu pacote de ${svc.toLowerCase()} está chegando ao fim (${faltam === 1 ? 'falta 1 sessão' : `faltam ${faltam} sessões`}).` : `Seu pacote de ${svc.toLowerCase()} terminou. Foi muito bom acompanhar sua evolução!`} Quer renovar por mais ${p.sessions} sessões${valor ? ` (${valor})` : ''}? Posso já reservar os mesmos dias e horários. 😊`;
  },
  cobranca: (p, valor) => `Olá, ${primeiro(p.name)}! Aqui é a Gabriela. Passando para lembrar do pagamento do pacote de ${p.sessions} sessões${valor ? ` (${valor})` : ''}. Pode ser por Pix. Obrigada! 😊`
};

// Lembretes já enviados ficam marcados neste aparelho
const CH = 'fisio-lembretes';
export const lembreteEnviado = id => { try { return JSON.parse(localStorage.getItem(CH) || '[]').includes(id); } catch { return false; } };
export const marcarLembrete = id => { try { const l = JSON.parse(localStorage.getItem(CH) || '[]'); localStorage.setItem(CH, JSON.stringify([...l.filter(x => x !== id), id].slice(-300))); } catch {} };
