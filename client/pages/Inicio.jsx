import { Wallet, CalendarHeart, ShoppingBasket, MapPin, Sparkles, Receipt, CalendarDays, Pin, ChevronRight } from 'lucide-react';
import { useApp } from '../store.jsx';
import { Avatar, Barra } from '../ui.jsx';
import { brl, brlCurto, dataBR, dias, financasDoMes, hoje, saudacao, tarefaStatus, ym } from '../util.js';

export default function Inicio() {
  const { perfil, t, membro } = useApp();
  const m = ym(new Date()), f = financasDoMes(t, m), h = hoje();
  const vencendo = t.contas.filter(c => !c.pago && c.vencimento && dias(c.vencimento) <= 7).sort((a, b) => a.vencimento.localeCompare(b.vencimento));
  const semana = t.eventos.filter(e => e.data && dias(e.data) >= 0 && dias(e.data) <= 7);
  const naLista = t.compras.filter(c => !c.feito);
  const tarefasAtras = t.tarefas.filter(x => tarefaStatus(x).faltam <= 0);
  const recados = t.lembretes.filter(l => !l.feito && l.importante).slice(0, 3);
  const queremos = t.lugares.filter(l => l.status !== 'fomos');
  const orc = t.orcamentos.reduce((s, o) => s + o.limite, 0), gastoOrc = t.orcamentos.reduce((s, o) => s + (f.porCat[o.categoria] || 0), 0);
  const metas = t.metas.length ? t.metas.reduce((s, x) => s + Math.min(1, x.atual / (x.alvo || 1)), 0) / t.metas.length * 100 : null;

  const linha = [
    ...vencendo.map(c => ({ d: c.vencimento, ico: Receipt, cor: 'var(--fin)', t: c.descricao, s: brl(c.valor), href: '#/financas' })),
    ...semana.map(e => ({ d: e.data, ico: CalendarDays, cor: 'var(--age)', t: e.titulo, s: e.hora || 'Dia todo', href: '#/agenda' }))
  ].sort((a, b) => a.d.localeCompare(b.d)).slice(0, 6);

  return <>
    <header className="topo">
      <div><span className="mute">{saudacao()},</span><h1>{perfil.user.nome.split(' ')[0]}</h1></div>
      <a href="#/perfil" className="membros" aria-label="Perfil e família">{perfil.membros.map(x => <Avatar key={x.id} m={x} size={38} />)}</a>
    </header>

    <section className="indicadores">
      <div className="ind ind-fin"><span>Saldo do mês</span><b className={f.saldo < 0 ? 'neg' : ''}>{brlCurto(f.saldo)}</b><small>{brlCurto(f.receitas)} entrou · {brlCurto(f.despesas)} saiu</small></div>
      <div className="ind"><span>A pagar no mês</span><b>{brlCurto(f.aPagar)}</b><small>{vencendo.length ? `${vencendo.length} vence${vencendo.length > 1 ? 'm' : ''} em 7 dias` : 'Nada vencendo esta semana'}</small></div>
      <div className="ind"><span>Orçamento usado</span><b>{orc ? Math.round(gastoOrc / orc * 100) + '%' : '—'}</b>{orc ? <><Barra p={gastoOrc / orc * 100} cor={gastoOrc > orc ? 'var(--erro)' : 'var(--fin)'} /><small>{brlCurto(gastoOrc)} de {brlCurto(orc)}</small></> : <small>Defina em Finanças</small>}</div>
      <div className="ind"><span>Metas</span><b>{metas == null ? '—' : Math.round(metas) + '%'}</b><small>{t.metas.length ? `${t.metas.length} meta${t.metas.length > 1 ? 's' : ''} em andamento` : 'Crie a primeira meta'}</small></div>
      <div className="ind"><span>Esta semana</span><b>{semana.length}</b><small>{semana.length === 1 ? 'compromisso' : 'compromissos'}{tarefasAtras.length ? ` · ${tarefasAtras.length} tarefa${tarefasAtras.length > 1 ? 's' : ''}` : ''}</small></div>
    </section>

    <section className="cards">
      <a href="#/financas" className="mod mod-fin"><Wallet size={28} /><b>Finanças</b><span>{brlCurto(f.aPagar)} a pagar</span></a>
      <a href="#/agenda" className="mod mod-age"><CalendarHeart size={28} /><b>Agenda e recados</b><span>{semana.length} esta semana</span></a>
      <a href="#/compras" className="mod mod-com"><ShoppingBasket size={28} /><b>Compras</b><span>{naLista.length} na lista</span></a>
      <a href="#/lugares" className="mod mod-lug"><MapPin size={28} /><b>Lugares</b><span>{queremos.length} para conhecer</span></a>
      <a href="#/tarefas" className="mod mod-tar wide"><Sparkles size={28} /><b>Tarefas da casa</b><span>{tarefasAtras.length ? `${tarefasAtras.length} para fazer hoje` : 'Tudo em dia'}</span></a>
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
