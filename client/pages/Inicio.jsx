import { useState } from 'react';
import { HeartPulse, Car, Target, Wrench, Receipt, CalendarDays, Pin, ChevronRight, Plus, ShoppingBasket, CalendarPlus, StickyNote, Wallet, Sparkles, Dumbbell, CookingPot, Luggage } from 'lucide-react';
import { useApp } from '../store.jsx';
import { Avatar, Barra, Check2, Formulario, Sheet } from '../ui.jsx';
import { brl, dataBR, dias, hoje, saudacao, tarefaStatus, manutStatus, prio, progressoObj } from '../util.js';
import { useResumoFisio } from './Fisio.jsx';
import { primeiro } from './fisio-util.js';
import { F_LANC, avisoDuplicado } from './Financas.jsx';
import { F_EV, F_REC, viagemDoEvento } from './Agenda.jsx';
import { useRateio } from './Viagens.jsx';
import { lado, viagemDestaque } from './viagem-util.js';
import { AddCompra, Acabou } from './Compras.jsx';
import { CheckinInicio } from './Habitos.jsx';
import { resumoCardapio } from './Cardapio.jsx';
import { nomeTipo } from './cozinha.js';
import { resumoTreino, nomeTreino, quandoFoi } from './treino-util.js';

// Atalhos para anotar sem sair do Início
const ATALHOS = [['gasto', 'Gasto', Wallet, 'var(--fin)'], ['compra', 'Compra', ShoppingBasket, 'var(--com)'], ['evento', 'Evento', CalendarPlus, 'var(--age)'], ['recado', 'Recado', StickyNote, '#e0a100']];
const TITULO = { gasto: 'Novo gasto', compra: 'Adicionar à lista', evento: 'Novo compromisso', recado: 'Novo recado' };
const MANUT = { oleo: 'Troca de óleo', revisao: 'Revisão', pneus: 'Rodízio de pneus', ipva: 'IPVA', licenciamento: 'Licenciamento', seguro: 'Seguro' };

export default function Inicio() {
  const { perfil, t, membro, criar, editar, avisar } = useApp();
  const fis = useResumoFisio(perfil.fisio?.pode);
  const [novo, setNovo] = useState(null);
  const fechar = () => setNovo(null);
  const h = hoje();

  const vencendo = t.contas.filter(c => !c.pago && c.vencimento && dias(c.vencimento) <= 7).sort((a, b) => a.vencimento.localeCompare(b.vencimento));
  const totalVenc = vencendo.reduce((s, c) => s + c.valor, 0), atrasadas = vencendo.filter(c => dias(c.vencimento) < 0).length;
  const naLista = t.compras.filter(c => !c.feito);
  const pend = t.pendencias.filter(x => !x.feito);
  const pendSemana = pend.filter(x => x.prazo && dias(x.prazo) <= 7);
  const pendOlho = pend.filter(x => !pendSemana.includes(x)).sort((a, b) => prio(a.prioridade).peso - prio(b.prioridade).peso)[0];
  const objTop = t.metas.filter(o => !o.concluido).map(o => ({ o, ...progressoObj(o, t.etapas) })).sort((a, b) => (a.o.prazo || '9999').localeCompare(b.o.prazo || '9999'))[0];
  const rotina = t.tarefas.filter(x => tarefaStatus(x).faltam <= 0);
  const recados = t.lembretes.filter(l => !l.feito && l.importante).slice(0, 3);
  const veic = id => t.veiculos.find(v => v.id === id);
  const cd = resumoCardapio(t, h), tr = resumoTreino(t, perfil.user.id, h);

  const pagar = c => { editar('contas', c.id, { pago: true }); avisar(`${c.descricao}: paga!`, () => editar('contas', c.id, { pago: false })); };
  const salvarGasto = async d => { fechar(); const aviso = avisoDuplicado(t, d); if (await criar('lancamentos', d)) avisar(aviso || (d.tipo === 'receita' ? 'Entrada anotada.' : 'Gasto anotado.')); };
  const rat = useRateio();
  const salvarEvento = async ({ viagem, volta, ...d }) => { fechar(); const e = await criar('eventos', d); if (!e?.id) return; avisar('Está na agenda!'); if (viagem) rat.abrirOuCriar('evento_id', e, viagemDoEvento(e, volta)); };
  const salvarEm = (r, msg) => async d => { fechar(); if (await criar(r, d)) avisar(msg); };

  // Tudo que tem data nos próximos 7 dias, numa linha do tempo só
  const linha = [
    ...vencendo.map(c => ({ d: c.vencimento, ico: Receipt, cor: 'var(--fin)', t: c.descricao, s: (dias(c.vencimento) < 0 ? 'Atrasada · ' : '') + brl(c.valor), neg: dias(c.vencimento) < 0, href: '#/financas', conta: c })),
    ...pendSemana.map(x => ({ d: x.prazo < h ? h : x.prazo, ico: Wrench, cor: prio(x.prioridade).cor, t: x.titulo, s: (x.prazo < h ? 'Atrasada · ' : '') + prio(x.prioridade).nome, neg: x.prazo < h, href: '#/tarefas' })),
    ...t.manutencoes.filter(m => !m.feito).map(m => ({ m, v: veic(m.veiculo_id), st: manutStatus(m, veic(m.veiculo_id)) }))
      .filter(x => x.st.atrasada || (x.st.d != null && x.st.d <= 7) || (x.st.k != null && x.st.k <= 300))
      .map(x => ({ d: x.m.data_prevista && x.m.data_prevista > h ? x.m.data_prevista : h, ico: Car, cor: 'var(--car)', t: `${MANUT[x.m.tipo] || x.m.titulo || 'Manutenção'} · ${x.v?.nome || 'carro'}`, s: x.st.txt, neg: x.st.atrasada, href: '#/carro' })),
    ...t.eventos.filter(e => e.data && dias(e.data) >= 0 && dias(e.data) <= 7).map(e => ({ d: e.data, ico: CalendarDays, cor: 'var(--age)', t: e.titulo, s: [e.hora || 'Dia todo', e.local].filter(Boolean).join(' · '), href: '#/agenda' }))
  ].sort((a, b) => a.d.localeCompare(b.d)).slice(0, 7);

  const vg = viagemDestaque(t, perfil.membros, h), va = vg?.r.acertos[0], ld = id => lado(vg.r.lados, id, String(perfil.user.id));
  // O que pede atenção hoje: viagem em andamento ou sem acerto, recados importantes, cardápio do dia, treino da semana, a pendência mais urgente, a rotina e o objetivo mais próximo
  const olho = [
    vg && { k: 'vg', href: '#/viagens/' + vg.v.id, ico: Luggage, cor: 'var(--via)', t: vg.v.fechada_em ? `Acertar: ${vg.v.nome}` : vg.agora ? `Gastos: ${vg.v.nome}` : `Fechar a conta: ${vg.v.nome}`,
      s: !vg.v.fechada_em ? (vg.r.total ? `${brl(vg.r.total)} até agora` : 'Toque para anotar o primeiro gasto') : vg.r.acertos.length > 1 ? `${brl(vg.r.total)} no total · ${vg.r.acertos.length} acertos a fazer` : va ? `${ld(va.de).nome} ${ld(va.de).passa} ${brl(va.valor)} para ${ld(va.para).para}` : 'Conta fechada, tudo acertado' },
    ...recados.map(l => ({ k: 'r' + l.id, href: '#/agenda/recados', ico: Pin, cor: 'var(--erro)', t: l.texto, s: 'Recado importante', m: membro(l.user_id) })),
    cd.hojeR.length > 0 && { k: 'ca', href: '#/compras/cardapio', ico: CookingPot, cor: 'var(--com)', t: cd.hojeR.map(r => `${nomeTipo(r.tipo)}: ${r.titulo}`).join(' · '),
      s: 'Cardápio de hoje' + (cd.falta ? ` · ${cd.falta} ite${cd.falta > 1 ? 'ns' : 'm'} ainda na lista` : ''), m: membro(cd.hojeR.find(r => r.user_id)?.user_id) },
    tr.usa && { k: 'tr', href: '#/treino', ico: Dumbbell, cor: 'var(--tre)', t: tr.feitos >= tr.meta ? `Meta de treino batida: ${tr.feitos} de ${tr.meta}` : `Treino: ${tr.feitos} de ${tr.meta} na semana`,
      s: tr.hoje ? 'Você treinou hoje' : tr.fichaHoje ? `Hoje é dia de ${tr.fichaHoje.nome}` : tr.ultimo ? `Último: ${nomeTreino(tr.ultimo.tipo).toLowerCase()} ${quandoFoi(tr.ultimo.data)}` : 'Toque para anotar o primeiro' },
    pendOlho && { k: 'p', href: '#/tarefas', ico: Wrench, cor: prio(pendOlho.prioridade).cor, t: pendOlho.titulo, s: `Casa · ${prio(pendOlho.prioridade).nome}${pend.length > 1 ? ` · ${pend.length} pendências` : ''}`, m: membro(pendOlho.responsavel_id) },
    rotina.length > 0 && { k: 'ro', href: '#/tarefas/rotina', ico: Sparkles, cor: 'var(--tar)', t: rotina.length === 1 ? rotina[0].titulo : `${rotina.length} tarefas da rotina`, s: rotina.length === 1 ? 'Rotina da casa: hora de fazer' : rotina.slice(0, 3).map(x => x.titulo).join(', ') },
    objTop && { k: 'o', href: '#/objetivos', ico: Target, cor: 'var(--obj)', t: objTop.o.nome, s: objTop.prox ? `Próximo passo: ${objTop.prox.titulo}` : 'Falta pouco!', p: objTop.p * 100 }
  ].filter(Boolean);

  return <>
    <header className="topo">
      <div><span className="mute">{saudacao()},</span><h1>{perfil.user.nome.split(' ')[0]}</h1></div>
      <a href="#/perfil" className="membros" aria-label="Perfil e família">{perfil.membros.map(x => <Avatar key={x.id} m={x} size={38} />)}</a>
    </header>

    <a href="#/financas" className="ind ind-fin"><span>Vencendo nos próximos 7 dias</span><b>{brl(totalVenc)}</b>
      <small>{vencendo.length ? `${vencendo.length} conta${vencendo.length > 1 ? 's' : ''}${atrasadas ? ` · ${atrasadas} atrasada${atrasadas > 1 ? 's' : ''}` : ''} · próxima: ${vencendo[0].descricao} ${dias(vencendo[0].vencimento) <= 0 ? (dias(vencendo[0].vencimento) < 0 ? '(atrasada)' : 'hoje') : 'em ' + dataBR(vencendo[0].vencimento)}` : 'Nenhuma conta vencendo. Respira!'}</small></a>

    <div className="atalhos">{ATALHOS.map(([k, n, I, cor]) => <button key={k} className="atalho" onClick={() => setNovo(k)} aria-label={TITULO[k]}>
      <span className="ic" style={{ background: cor }}><I size={21} /><i><Plus size={11} strokeWidth={3.5} /></i></span>{n}</button>)}</div>

    {perfil.fisio?.pode && <a href="#/fisio" className="fis-home"><span className="fis-home-ico"><HeartPulse size={22} /></span>
      <span className="grow"><b>Fisio da Gabi{fis?.pedidos > 0 && <span className="badge">{fis.pedidos} pedido{fis.pedidos > 1 ? 's' : ''} novo{fis.pedidos > 1 ? 's' : ''}</span>}</b>
        <small>{!fis ? 'Agenda e clientes' : fis.hoje ? `${fis.hoje} atendimento${fis.hoje > 1 ? 's' : ''} hoje${fis.prox ? ` · próximo às ${fis.prox.slot.slice(11)} com ${primeiro(fis.prox.name)}` : ''}` : 'Nenhum atendimento hoje'}</small></span>
      <ChevronRight size={20} style={{ flex: 'none' }} /></a>}

    <CheckinInicio />

    <h2>Próximos 7 dias</h2>
    <div className="card">{linha.length ? linha.map((x, i) => <div key={i} className="row">
      <a href={x.href} className="row-in">
        <span className="dia"><b>{dataBR(x.d, { day: 'numeric' })}</b>{x.d === h ? 'hoje' : dataBR(x.d, { weekday: 'short' }).replace('.', '')}</span>
        <x.ico size={20} color={x.cor} style={{ flex: 'none' }} /><span className="grow"><b className="t um">{x.t}</b><small className={'um ' + (x.neg ? 'neg' : 'mute')}>{x.s}</small></span></a>
      {x.conta ? <Check2 on={false} onClick={() => pagar(x.conta)} label={`Marcar ${x.t} como paga`} cor="var(--fin)" /> : <ChevronRight size={18} className="mute" />}</div>)
      : <p className="vazio-l">Semana tranquila: nenhuma conta ou compromisso.</p>}</div>

    {olho.length > 0 && <><h2>De olho</h2><div className="card">{olho.map(x => <a key={x.k} href={x.href} className="row link">
      <span className="ico-b" style={{ background: x.cor }}><x.ico size={17} color="#fff" /></span>
      <span className="grow"><b className="t um">{x.t}</b>{x.p != null && <span className="olho-p"><Barra p={x.p} cor="var(--obj)" /><small>{Math.round(x.p)}%</small></span>}<small className="mute um">{x.s}</small></span>
      {x.m ? <Avatar m={x.m} size={24} /> : <ChevronRight size={18} className="mute" />}</a>)}</div></>}

    {naLista.length > 0 && <><h2>Faltando em casa <span className="mute">{naLista.length}</span></h2>
      <a href="#/compras" className="card chips-lista">{naLista.slice(0, 10).map(c => <span key={c.id} className="chip-s">{c.nome}</span>)}{naLista.length > 10 && <span className="chip-s">+{naLista.length - 10}</span>}</a></>}

    <Sheet aberto={!!novo} fechar={fechar} titulo={TITULO[novo] || ''}>
      {novo === 'gasto' && <Formulario campos={F_LANC} inicial={{ tipo: 'despesa', data: h, categoria: 'Mercado' }} salvar={salvarGasto} textoSalvar="Anotar" />}
      {novo === 'compra' && <><AddCompra rapido /><Acabou /></>}
      {novo === 'evento' && <Formulario campos={F_EV} inicial={{ data: h }} salvar={salvarEvento} />}
      {novo === 'recado' && <Formulario campos={F_REC} inicial={{ importante: true }} salvar={salvarEm('lembretes', 'Recado no mural.')} />}
    </Sheet>
  </>;
}
