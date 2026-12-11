import { HeartPulse, Car, Target, Wrench, Wallet, CalendarHeart, ShoppingBasket, MapPin, Sparkles, Receipt, CalendarDays, Pin, ChevronRight } from 'lucide-react';
import { useApp } from '../store.jsx';
import { Avatar, Barra } from '../ui.jsx';
import { brl, brlCurto, dataBR, dias, financasDoMes, hoje, saudacao, tarefaStatus, ym } from '../util.js';
import { manutStatus, prio, progressoObj } from '../util.js';
import { useResumoFisio } from './Fisio.jsx';

export default function Inicio() {
  const { perfil, t, membro } = useApp();
  const fis = useResumoFisio(perfil.fisio?.pode);
  const m = ym(new Date()), f = financasDoMes(t, m), h = hoje();
  const vencendo = t.contas.filter(c => !c.pago && c.vencimento && dias(c.vencimento) <= 7).sort((a, b) => a.vencimento.localeCompare(b.vencimento));
  const semana = t.eventos.filter(e => e.data && dias(e.data) >= 0 && dias(e.data) <= 7);
  const naLista = t.compras.filter(c => !c.feito);
  const tarefasAtras = t.tarefas.filter(x => tarefaStatus(x).faltam <= 0);
  const recados = t.lembretes.filter(l => !l.feito && l.importante).slice(0, 3);
  const queremos = t.lugares.filter(l => l.status !== 'fomos');
  const orc = t.orcamentos.reduce((s, o) => s + o.limite, 0), gastoOrc = t.orcamentos.reduce((s, o) => s + (f.porCat[o.categoria] || 0), 0);
  const objs = t.metas.filter(o => !o.concluido).map(o => ({ o, ...progressoObj(o, t.etapas) }));
  const metas = objs.length ? objs.reduce((s, x) => s + x.p, 0) / objs.length * 100 : null;

  const totalVenc = vencendo.reduce((s, c) => s + c.valor, 0), atrasadas = vencendo.filter(c => dias(c.vencimento) < 0).length;
  const objTop = [...objs].sort((a, b) => (a.o.prazo || '9999').localeCompare(b.o.prazo || '9999'))[0];
  const recPend = t.lembretes.filter(l => !l.feito).length, recImp = t.lembretes.filter(l => !l.feito && l.importante).length, hojeEv = t.eventos.filter(e => e.data === h).length;
  const pend = t.pendencias.filter(x => !x.feito), urgentes = pend.filter(x => x.prioridade === 'urgente');
  const topPend = [...pend].sort((a, b) => prio(a.prioridade).peso - prio(b.prioridade).peso)[0];
  const linha = [
    ...vencendo.map(c => ({ d: c.vencimento, ico: Receipt, cor: 'var(--fin)', t: c.descricao, s: brl(c.valor), href: '#/financas' })),
    ...pend.filter(x => x.prazo && dias(x.prazo) <= 7).map(x => ({ d: x.prazo < h ? h : x.prazo, ico: Wrench, cor: prio(x.prioridade).cor, t: x.titulo, s: (x.prazo < h ? 'Atrasada · ' : '') + prio(x.prioridade).nome, href: '#/tarefas' })),
    ...t.manutencoes.filter(m => !m.feito).map(m => ({ m, v: t.veiculos.find(v => v.id === m.veiculo_id), st: manutStatus(m, t.veiculos.find(v => v.id === m.veiculo_id)) }))
      .filter(x => x.st.atrasada || (x.st.d != null && x.st.d <= 7) || (x.st.k != null && x.st.k <= 300))
      .map(x => ({ d: x.m.data_prevista && x.m.data_prevista > h ? x.m.data_prevista : h, ico: Car, cor: 'var(--car)', t: `${({ oleo: 'Troca de óleo', revisao: 'Revisão', pneus: 'Rodízio de pneus', ipva: 'IPVA', licenciamento: 'Licenciamento', seguro: 'Seguro' })[x.m.tipo] || x.m.titulo || 'Manutenção'} · ${x.v?.nome || 'carro'}`, s: x.st.txt, href: '#/carro' })),
    ...semana.map(e => ({ d: e.data, ico: CalendarDays, cor: 'var(--age)', t: e.titulo, s: e.hora || 'Dia todo', href: '#/agenda' }))
  ].sort((a, b) => a.d.localeCompare(b.d)).slice(0, 6);

  return <>
    <header className="topo">
      <div><span className="mute">{saudacao()},</span><h1>{perfil.user.nome.split(' ')[0]}</h1></div>
      <a href="#/perfil" className="membros" aria-label="Perfil e família">{perfil.membros.map(x => <Avatar key={x.id} m={x} size={38} />)}</a>
    </header>

    <section className="indicadores">
      <a href="#/financas" className="ind ind-fin"><span>Vencendo nos próximos 7 dias</span><b>{brl(totalVenc)}</b>
        <small>{vencendo.length ? `${vencendo.length} conta${vencendo.length > 1 ? 's' : ''}${atrasadas ? ` · ${atrasadas} atrasada${atrasadas > 1 ? 's' : ''}` : ''} · próxima: ${vencendo[0].descricao} ${dias(vencendo[0].vencimento) <= 0 ? (dias(vencendo[0].vencimento) < 0 ? '(atrasada)' : 'hoje') : 'em ' + dataBR(vencendo[0].vencimento)}` : 'Nenhuma conta vencendo. Respira!'}</small></a>
      <a href="#/objetivos" className="ind"><span>Objetivos</span><b>{metas == null ? '—' : Math.round(metas) + '%'}</b>{objTop ? <><Barra p={objTop.p * 100} cor="var(--obj)" /><small>{objTop.prox ? `Próximo: ${objTop.prox.titulo}` : objTop.o.nome}</small></> : <small>Planejem o próximo sonho</small>}</a>
      <a href="#/agenda" className="ind"><span>Lembretes</span><b>{recPend}</b><small>{recImp ? `${recImp} importante${recImp > 1 ? 's' : ''} · ` : ''}{hojeEv} compromisso{hojeEv === 1 ? '' : 's'} hoje</small></a>
      <a href="#/compras" className="ind"><span>Faltando em casa</span><b>{naLista.length}</b><small>{naLista.length ? `ite${naLista.length > 1 ? 'ns' : 'm'} na lista` : 'Despensa cheia'}</small></a>
      <a href="#/tarefas" className="ind"><span>Pendências da casa</span><b>{pend.length}</b><small>{topPend ? `${urgentes.length ? urgentes.length + ' urgente' + (urgentes.length > 1 ? 's' : '') + ' · ' : ''}${topPend.titulo}` : 'Casa em ordem'}</small></a>
    </section>

    <section className="cards">
      {perfil.fisio?.pode && <a href="#/fisio" className="mod mod-fis"><HeartPulse size={28} /><b>Fisio da Gabi</b>
        <span>{!fis ? 'Agenda e clientes' : `${fis.hoje ? `${fis.hoje} atendimento${fis.hoje > 1 ? 's' : ''} hoje${fis.prox ? ` · próximo ${fis.prox.slot.slice(11)} ${fis.prox.name.split(' ')[0]}` : ''}` : 'Nenhum atendimento hoje'}${fis.pedidos ? ` · ${fis.pedidos} pedido${fis.pedidos > 1 ? 's' : ''} novo${fis.pedidos > 1 ? 's' : ''}` : ''}`}</span></a>}
      <a href="#/financas" className="mod mod-fin"><Wallet size={28} /><b>Finanças</b><span>{brlCurto(f.aPagar)} a pagar</span></a>
      <a href="#/agenda" className="mod mod-age"><CalendarHeart size={28} /><b>Agenda e recados</b><span>{semana.length} esta semana</span></a>
      <a href="#/compras" className="mod mod-com"><ShoppingBasket size={28} /><b>Compras</b><span>{naLista.length} na lista</span></a>
      <a href="#/objetivos" className="mod mod-obj"><Target size={28} /><b>Objetivos</b><span>{objs.length ? `${objs.length} em andamento` : 'Criar o primeiro'}</span></a>
      <a href="#/lugares" className="mod mod-lug"><MapPin size={28} /><b>Lugares</b><span>{queremos.length} para conhecer</span></a>
      <a href="#/tarefas" className="mod mod-tar"><Wrench size={28} /><b>Casa</b><span>{pend.length ? `${pend.length} pendência${pend.length > 1 ? 's' : ''}${urgentes.length ? ` · ${urgentes.length} urgente${urgentes.length > 1 ? 's' : ''}` : ''}` : 'Nada pendente'}{tarefasAtras.length ? ` · ${tarefasAtras.length} da rotina hoje` : ''}</span></a>
    </section>

    {recados.length > 0 && <><h2>Não esquecer</h2><div className="card">{recados.map(l => <a key={l.id} href="#/agenda" className="row link"><Pin size={18} color="var(--age)" /><span className="grow">{l.texto}</span><Avatar m={membro(l.user_id)} size={24} /></a>)}</div></>}

    <h2>Próximos 7 dias</h2>
    <div className="card">{linha.length ? linha.map((x, i) => <a key={i} href={x.href} className="row link">
      <span className="dia"><b>{dataBR(x.d, { day: 'numeric' })}</b>{x.d === h ? 'hoje' : dataBR(x.d, { weekday: 'short' }).replace('.', '')}</span>
      <x.ico size={20} color={x.cor} /><span className="grow"><b className="t">{x.t}</b><small className="mute">{x.s}</small></span><ChevronRight size={18} className="mute" /></a>)
      : <p className="mute" style={{ margin: 8 }}>Semana tranquila: nenhuma conta ou compromisso.</p>}</div>

    {naLista.length > 0 && <><h2>Faltando em casa</h2><a href="#/compras" className="card chips-lista">{naLista.slice(0, 10).map(c => <span key={c.id} className="chip-s">{c.nome}</span>)}{naLista.length > 10 && <span className="chip-s">+{naLista.length - 10}</span>}</a></>}
  </>;
}
