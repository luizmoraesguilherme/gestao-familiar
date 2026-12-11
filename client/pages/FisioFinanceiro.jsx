import { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, Receipt, Trash2 } from 'lucide-react';
import { useApp } from '../store.jsx';
import { Barra, Formulario, Sheet, Vazio } from '../ui.jsx';
import { brl, brlCurto, dataBR, hoje, nomeMes, somaMes, ym } from '../util.js';
import { fisio } from './fisio-util.js';

export const CAT_GASTO = [['transporte', 'Transporte'], ['material', 'Material'], ['cursos', 'Cursos'], ['impostos', 'Impostos e taxas'], ['celular', 'Celular e internet'], ['outros', 'Outros']];
const nomeCat = k => CAT_GASTO.find(c => c[0] === k)?.[1] || 'Outros';
const mesCurto = m => new Date(Number(m.slice(0, 4)), Number(m.slice(5)) - 1, 1).toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '');

export function Financeiro({ svc }) {
  const { avisar } = useApp();
  const [mes, setMes] = useState(ym(new Date()));
  const [f, setF] = useState(null); const [gastos, setGastos] = useState([]); const [novo, setNovo] = useState(false);
  const carregar = useCallback(() => {
    Promise.all([fisio('finance?month=' + mes), fisio('expenses?month=' + mes)]).then(([a, b]) => { setF(a); setGastos(b.expenses); }).catch(e => avisar(e.status === 404 ? 'O financeiro precisa da atualização do sistema da Gabi.' : e.message));
  }, [mes, avisar]);
  useEffect(() => { carregar(); }, [carregar]);
  const add = async v => { setNovo(false); try { await fisio('expenses', { method: 'POST', body: v }); avisar('Gasto anotado.'); carregar(); } catch (e) { avisar(e.message); } };
  const del = async g => { try { await fisio('expenses/' + g.id, { method: 'DELETE' }); avisar('Gasto apagado.'); carregar(); } catch (e) { avisar(e.message); } };
  const maxH = f ? Math.max(1, ...f.history.map(x => Math.max(x.received, x.expenses))) : 1;

  return <>
    <div className="card mes fin-mes"><button className="ico" onClick={() => setMes(somaMes(mes, -1))} aria-label="Mês anterior"><ChevronLeft /></button><b>{nomeMes(mes)}</b><button className="ico" onClick={() => setMes(somaMes(mes, 1))} aria-label="Próximo mês"><ChevronRight /></button></div>
    {!f ? <div className="card"><p className="mute" style={{ margin: 8 }}>Carregando…</p></div> : <>
      <div className="indicadores">
        <div className="ind ind-fis"><span>Entrou no mês</span><b>{brl(f.received)}</b><small>{f.avulsosCount} avulso{f.avulsosCount === 1 ? '' : 's'} feito{f.avulsosCount === 1 ? '' : 's'} · {f.pacotesCount} pacote{f.pacotesCount === 1 ? '' : 's'} pago{f.pacotesCount === 1 ? '' : 's'} · {f.sessionsDone} sessões no total</small></div>
        <div className="ind"><span>Gastos</span><b>{brlCurto(f.expenses)}</b><small>{gastos.length} lançamento{gastos.length === 1 ? '' : 's'}</small></div>
        <div className="ind"><span>Sobrou</span><b className={f.profit < 0 ? 'neg' : ''}>{brlCurto(f.profit)}</b><small>entradas menos gastos</small></div>
        <div className="ind"><span>A receber</span><b className={f.toReceive ? 'sol-t' : ''}>{brlCurto(f.toReceive)}</b><small>pacotes ainda não pagos</small></div>
      </div>
      {f.noPrice > 0 && <p className="fis-aviso">{f.noPrice} atendimento{f.noPrice > 1 ? 's' : ''} avulso{f.noPrice > 1 ? 's' : ''} feito{f.noPrice > 1 ? 's' : ''} sem valor. Toque no atendimento na Agenda para colocar o valor.</p>}

      <h2>Últimos meses</h2>
      <div className="card fis-hist">{f.history.map(x => <button key={x.month} className={'fis-hist-m' + (x.month === mes ? ' on' : '')} onClick={() => setMes(x.month)} aria-label={`${nomeMes(x.month)}: entrou ${brl(x.received)}, gastos ${brl(x.expenses)}`}>
        <span className="fis-hist-b"><i className="e" style={{ height: `${x.received / maxH * 100}%` }} /><i className="g" style={{ height: `${x.expenses / maxH * 100}%` }} /></span>
        <small>{mesCurto(x.month)}</small><b>{x.received ? brlCurto(x.received).replace('R$', '').trim() : '–'}</b></button>)}
        <div className="cal-leg"><span><i style={{ background: 'var(--fis)' }} />Entrou</span><span><i style={{ background: 'var(--com)' }} />Gastos</span></div></div>

      {f.byService.length > 0 && <><h2>Por atendimento</h2><div className="card">{f.byService.map(s => <div key={s.service} className="row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 6 }}>
        <span className="meta-r"><b className="t">{svc(s.service)}</b><span className="val">{brl(s.total)}</span></span><Barra p={f.received ? s.total / f.received * 100 : 0} cor="var(--fis)" /></div>)}</div></>}

      <h2>Gastos do trabalho</h2>
      <div className="card">{gastos.length ? gastos.map(g => <div key={g.id} className="row"><Receipt size={20} color="var(--com)" />
        <span className="grow"><b className="t">{g.description}</b><small className="mute">{dataBR(g.day)} · {nomeCat(g.category)}</small></span><span className="val">{brl(g.amount)}</span>
        <button className="ico" onClick={() => del(g)} aria-label="Apagar gasto"><Trash2 size={18} /></button></div>)
        : <Vazio icone={Receipt} titulo="Nenhum gasto neste mês" texto="Anote combustível, material, cursos… para saber quanto sobra de verdade." />}</div>
      <button className="btn grande btn-fis" onClick={() => setNovo(true)}><Plus size={20} /> Anotar gasto</button>
      <p className="mute" style={{ fontSize: 13, margin: '10px 4px' }}>Atendimento avulso entra quando é marcado como feito. Pacote entra quando é marcado como pago.</p>
    </>}
    <Sheet aberto={novo} fechar={() => setNovo(false)} titulo="Anotar gasto">{novo && <Formulario campos={[
      { k: 'description', label: 'O que foi', req: true, ph: 'Ex.: gasolina, óleo de massagem' }, { k: 'amount', label: 'Valor (R$)', tipo: 'money', req: true },
      { k: 'category', label: 'Tipo', tipo: 'select', opts: CAT_GASTO }, { k: 'day', label: 'Dia', tipo: 'date', req: true }]} inicial={{ day: hoje(), category: 'transporte' }} salvar={add} />}</Sheet>
  </>;
}
