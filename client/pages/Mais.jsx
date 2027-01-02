import { Target, Wrench, MapPin, UserRound, ChevronRight, Car, HeartPulse, Dumbbell, CookingPot, Luggage, CalendarCheck2 } from 'lucide-react';
import { useApp } from '../store.jsx';
import { Avatar } from '../ui.jsx';
import { manutStatus, progressoObj, quando } from '../util.js';
import { resumoTreino } from './treino-util.js';
import { placarHoje } from './habito-util.js';
import { resumoCardapio } from './Cardapio.jsx';
import { rateioDa } from './viagem-util.js';

export default function Mais() {
  const { t, perfil } = useApp();
  const obj = t.metas.filter(o => !o.concluido), pend = t.pendencias.filter(x => !x.feito), lug = t.lugares.filter(l => l.status !== 'fomos');
  const media = obj.length ? Math.round(obj.reduce((s, o) => s + progressoObj(o, t.etapas).p, 0) / obj.length * 100) : null;
  const carAtras = t.manutencoes.filter(m => !m.feito && manutStatus(m, t.veiculos.find(v => v.id === m.veiculo_id)).atrasada).length;
  const tr = perfil.membros.map(m => [m, resumoTreino(t, m.id)]).filter(([m, r]) => r.usa || m.id === perfil.user.id);
  const { prox } = resumoCardapio(t);
  const semAcerto = t.viagens.filter(v => v.fechada_em && rateioDa(t, v, perfil.membros).acertos.length).length;
  const abertas = t.viagens.filter(v => !v.fechada_em).length;
  const hab = placarHoje(t, perfil.user.id);
  const itens = [
    ['#/objetivos', Target, 'var(--obj)', 'Objetivos', obj.length ? `${obj.length} em andamento · ${media}% no geral` : 'Planejem o próximo sonho'],
    ['#/viagens', Luggage, 'var(--via)', 'Viagens', !t.viagens.length ? 'Dividam os gastos de cada viagem' : semAcerto ? `${semAcerto} com acerto a fazer` : abertas ? `${abertas} com a conta aberta` : `${t.viagens.length} viage${t.viagens.length > 1 ? 'ns' : 'm'} · tudo acertado`],
    ['#/habitos', CalendarCheck2, 'var(--hab)', 'Hábitos', hab.total ? `Check-in de hoje: ${hab.feitos} de ${hab.total}` : 'Academia, água, cigarro: marque todo dia'],
    ['#/treino', Dumbbell, 'var(--tre)', 'Treino', tr.some(([, r]) => r.usa) ? tr.map(([m, r]) => `${m.id === perfil.user.id ? 'Você' : m.nome.split(' ')[0]}: ${r.feitos} de ${r.meta}`).join(' · ') + ' na semana' : 'Fichas da academia e meta da semana'],
    ['#/tarefas', Wrench, 'var(--tar)', 'Casa', pend.length ? `${pend.length} pendência${pend.length > 1 ? 's' : ''} · rotina da casa` : 'Pendências e rotina da casa'],
    ['#/compras/cardapio', CookingPot, 'var(--com)', 'Cardápio da semana', prox ? `Próximo: ${prox.titulo} (${quando(prox.data)})` : 'Planejem as refeições e a lista se enche sozinha'],
    ['#/carro', Car, 'var(--car)', 'Carro', t.veiculos.length ? (carAtras ? `${carAtras} manutenç${carAtras > 1 ? 'ões' : 'ão'} atrasada${carAtras > 1 ? 's' : ''}` : `${t.veiculos.map(v => v.nome).join(', ')} · tudo em dia`) : 'Manutenção, documentos e consumo'],
    ...(perfil.fisio?.pode || (perfil.fisio?.disponivel && !perfil.fisio?.ligado) ? [['#/fisio', HeartPulse, 'var(--fis)', 'Fisio da Gabi', perfil.fisio.pode ? 'Agenda, clientes, pacotes e folgas' : 'Ligar a agenda do site da Gabi']] : []),
    ['#/lugares', MapPin, 'var(--lug)', 'Lugares', `${lug.length} para conhecer`],
    ['#/perfil', UserRound, 'var(--age)', 'Família e perfil', `${perfil.membros.length} na família · convite e senha`]
  ];
  return <>
    <header className="topo"><h1>Mais</h1><a href="#/perfil" className="membros">{perfil.membros.map(m => <Avatar key={m.id} m={m} size={34} />)}</a></header>
    <div className="card">{itens.map(([h, I, cor, n, s]) => <a key={h} href={h} className="row link mais-i"><span className="mais-ico" style={{ background: cor }}><I size={22} color="#fff" /></span>
      <span className="grow"><b className="t">{n}</b><small className="mute">{s}</small></span><ChevronRight size={18} className="mute" /></a>)}</div>
  </>;
}
