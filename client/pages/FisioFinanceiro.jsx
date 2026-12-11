import { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, MessageCircle, Plus, Receipt, Target, Trash2, Wallet } from 'lucide-react';
import { useApp } from '../store.jsx';
import { Barra, Formulario, Kpis, Sheet, Vazio } from '../ui.jsx';
import { brl, brlCurto, dataBR, hoje, nomeMes, somaMes, ym } from '../util.js';
import { fisio, wa, MSG, METODOS, nomeMetodo, oquePacote, oqueAvulso, primeiro } from './fisio-util.js';
import { Pagamento } from './FisioPagamento.jsx';

export const CAT_GASTO = [['transporte', 'Transporte'], ['material', 'Material'], ['cursos', 'Cursos'], ['impostos', 'Impostos e taxas'], ['celular', 'Celular e internet'], ['outros', 'Outros']];
const nomeCat = k => CAT_GASTO.find(c => c[0] === k)?.[1] || 'Outros';
const mesCurto = m => new Date(Number(m.slice(0, 4)), Number(m.slice(5)) - 1, 1).toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '');
const COR_METODO = { pix: 'var(--fis)', dinheiro: 'var(--ok)', cartao: '#7c5cff', outro: 'var(--mute)' };

export function Financeiro({ svc, abrirAjustes, versao }) {
  const { avisar } = useApp();
  const [mes, setMes] = useState(ym(new Date()));
  const [f, setF] = useState(null); const [gastos, setGastos] = useState([]); const [novo, setNovo] = useState(false); const [pag, setPag] = useState(null);
  const carregar = useCallback(() => {
    Promise.all([fisio('finance?month=' + mes), fisio('expenses?month=' + mes)]).then(([a, b]) => { setF(a); setGastos(b.expenses); }).catch(e => avisar(e.status === 404 ? 'O financeiro precisa da atualização do sistema da Gabi.' : e.message));
  }, [mes, avisar]);
  useEffect(() => { carregar(); }, [carregar, versao]);
  const add = async v => { setNovo(false); try { await fisio('expenses', { method: 'POST', body: v }); avisar('Gasto anotado.'); carregar(); } catch (e) { avisar(e.message); } };
  const del = async g => { try { await fisio('expenses/' + g.id, { method: 'DELETE' }); avisar('Gasto apagado.'); carregar(); } catch (e) { avisar(e.message); } };
  // Planilha do mês (abre no Excel/Numbers/Google Planilhas): entradas e gastos
  const baixar = async () => {
    try {
      const [p, g] = await Promise.all([fisio('payments?month=' + mes), fisio('expenses?month=' + mes)]);
      const linhas = [...p.payments.map(x => [x.day, 'Entrada', x.name + (x.note ? ` (${x.note})` : ''), nomeMetodo(x.method), x.amount]),
        ...g.expenses.map(x => [x.day, 'Gasto', x.description, nomeCat(x.category), -x.amount])].sort((a, b) => a[0].localeCompare(b[0]));
      const cel = c => typeof c === 'number' ? c.toFixed(2).replace('.', ',') : `"${String(c).replace(/"/g, '""')}"`;
      const csv = '﻿' + [['Data', 'Tipo', 'Descrição', 'Forma/categoria', 'Valor'], ...linhas].map(l => l.map(cel).join(';')).join('\n');
      const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
      const a = Object.assign(document.createElement('a'), { href: url, download: `financeiro-gabi-${mes}.csv` });
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 10000);
    } catch (e) { avisar(e.message); }
  };
  const maxH = f ? Math.max(1, ...f.history.map(x => Math.max(x.received, x.expenses))) : 1;
  const metodos = f ? METODOS.map(([k, t]) => [k, t, f.byMethod?.[k] || 0]).filter(x => x[2] > 0) : [];

  return <>
    <div className="card mes fin-mes"><button className="ico" onClick={() => setMes(somaMes(mes, -1))} aria-label="Mês anterior"><ChevronLeft /></button><b>{nomeMes(mes)}</b><button className="ico" onClick={() => setMes(somaMes(mes, 1))} aria-label="Próximo mês"><ChevronRight /></button></div>
    {!f ? <div className="card"><p className="mute" style={{ margin: 8 }}>Carregando…</p></div> : <>
      <div className="card fis-fin-hero">
        <span>Recebido no mês</span>
        <b>{brl(f.received)}</b>
        {f.meta ? <><span className="fis-meta"><Barra p={Math.min(100, f.metaPct)} cor="#fff" /></span>
          <small>{f.received >= f.meta ? `Meta de ${brlCurto(f.meta)} batida! 🎉` : `${f.metaPct}% da meta de ${brlCurto(f.meta)} · faltam ${brlCurto(f.meta - f.received)}`}</small></>
          : <button type="button" className="mini" onClick={abrirAjustes}><Target size={14} /> Definir uma meta por mês</button>}
        {f.isCurrent && (f.scheduledValue > 0 || f.toReceive > 0) && <small>Pode entrar ainda: {f.scheduledValue > 0 ? `${brlCurto(f.scheduledValue)} de avulsos marcados` : ''}{f.scheduledValue > 0 && f.toReceive > 0 ? ' + ' : ''}{f.toReceive > 0 ? `${brlCurto(f.toReceive)} a receber` : ''}</small>}
      </div>
      <Kpis itens={[{ t: 'Gastos', v: brlCurto(f.expenses), s: `${gastos.length} lançamento${gastos.length === 1 ? '' : 's'}` },
        { t: 'Sobrou', v: brlCurto(f.profit), cls: f.profit < 0 ? 'neg' : '', s: 'depois dos gastos' },
        { t: 'A receber', v: brlCurto(f.toReceive), cls: f.toReceive ? 'sol-t' : '', s: f.toReceiveList.length ? `${f.toReceiveList.length} em aberto` : 'nada pendente', onClick: () => document.getElementById('fin-receber')?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }]} />
      <p className="dica-l">{f.sessionsDone} sess{f.sessionsDone === 1 ? 'ão feita' : 'ões feitas'}{f.missed ? ` · ${f.missed} falta${f.missed > 1 ? 's' : ''} (${f.missRate}%)` : ''}{f.canceled ? ` · ${f.canceled} desmarcada${f.canceled > 1 ? 's' : ''}` : ''}{f.ticket != null ? ` · valor médio ${brlCurto(f.ticket)}` : ''}</p>
      {f.noPrice > 0 && <p className="fis-aviso">{f.noPrice} atendimento{f.noPrice > 1 ? 's' : ''} ou pacote{f.noPrice > 1 ? 's' : ''} sem valor definido. Abra pela Agenda ou pela aba Pacotes para colocar o valor.</p>}

      <h2 id="fin-receber">A receber</h2>
      <div className="card">{f.toReceiveList.length ? f.toReceiveList.map(x => <div key={x.kind + x.id} className="row fis-rec">
        <span className="meta-r"><b className="t">{x.name}</b><span className="val sol-t">{brl(x.balance)}</span></span>
        <small className="mute">{x.kind === 'pacote' ? `Pacote de ${x.sessions} sessões · ${svc(x.service)}` : `Atendimento de ${dataBR(x.day)} · ${svc(x.service)}`}{x.paid ? ` · já pagou ${brlCurto(x.paid)}` : ''}</small>
        <span className="fis-pac-acts"><button className="mini ok" onClick={() => setPag({ tipo: x.kind, id: x.id, name: x.name, phone: x.phone, price: x.price, sessions: x.sessions, slot: x.slot })}><Wallet size={15} /> Receber</button>
          <a className="mini" href={wa(x.phone, MSG.cobranca(x.name, x.kind === 'pacote' ? oquePacote(x) : oqueAvulso(x), brl(x.balance), { pago: x.paid > 0 ? brl(x.paid) : null, total: x.price != null ? brl(x.price) : null }))} target="_blank" rel="noopener"><MessageCircle size={15} /> Mandar Pix</a></span></div>)
        : <Vazio icone={Wallet} titulo="Nada para receber" texto="Todo atendimento feito e todo pacote ativo está pago." />}</div>

      <h2 className="h2-acao">Gastos do trabalho <button className="mini" onClick={() => setNovo(true)}><Plus size={14} /> Gasto</button></h2>
      <div className="card">{gastos.length ? gastos.map(g => <div key={g.id} className="row"><Receipt size={20} color="var(--com)" style={{ flex: 'none' }} />
        <span className="grow"><b className="t um">{g.description}</b><small className="mute um">{dataBR(g.day)} · {nomeCat(g.category)}</small></span><span className="val">{brl(g.amount)}</span>
        <button className="ico" onClick={() => del(g)} aria-label="Apagar gasto"><Trash2 size={18} /></button></div>)
        : <p className="vazio-l">Nenhum gasto neste mês. Anote combustível, material e cursos para saber quanto sobra de verdade.</p>}</div>

      {metodos.length > 0 && <><h2>Como entrou</h2><div className="card">{metodos.map(([k, t, v]) => <div key={k} className="row fis-col">
        <span className="meta-r"><b className="t">{t}</b><span className="val">{brl(v)}</span></span><Barra p={v / f.received * 100} cor={COR_METODO[k]} /></div>)}</div></>}

      {f.byService.length > 0 && <><h2>Por atendimento</h2><div className="card">{f.byService.map(s => <div key={s.service} className="row fis-col">
        <span className="meta-r"><b className="t">{svc(s.service)}</b><span className="val">{brl(s.total)}</span></span><Barra p={f.received ? s.total / f.received * 100 : 0} cor="var(--fis)" /></div>)}</div></>}

      <h2>Últimos meses</h2>
      <div className="card fis-hist">{f.history.map(x => <button key={x.month} className={'fis-hist-m' + (x.month === mes ? ' on' : '')} onClick={() => setMes(x.month)} aria-label={`${nomeMes(x.month)}: recebido ${brl(x.received)}, gastos ${brl(x.expenses)}`}>
        <span className="fis-hist-b"><i className="e" style={{ height: `${x.received / maxH * 100}%` }} /><i className="g" style={{ height: `${x.expenses / maxH * 100}%` }} /></span>
        <small>{mesCurto(x.month)}</small><b>{x.received ? brlCurto(x.received).replace('R$', '').trim() : '–'}</b></button>)}
        <div className="cal-leg"><span><i style={{ background: 'var(--fis)' }} />Recebido</span><span><i style={{ background: 'var(--com)' }} />Gastos</span></div></div>

      <button className="link-btn" onClick={baixar}><Download size={16} style={{ verticalAlign: -3 }} /> Baixar a planilha do mês</button>
      <p className="mute" style={{ fontSize: 13, margin: '4px 4px 10px', textAlign: 'center' }}>Conta no mês o que foi recebido (Pix, dinheiro ou cartão) no dia do pagamento.</p>
    </>}
    <Sheet aberto={novo} fechar={() => setNovo(false)} titulo="Anotar gasto">{novo && <Formulario campos={[
      { k: 'description', label: 'O que foi', req: true, ph: 'Ex.: gasolina, óleo de massagem' }, { k: 'amount', label: 'Valor (R$)', tipo: 'money', req: true },
      { k: 'category', label: 'Tipo', tipo: 'select', opts: CAT_GASTO }, { k: 'day', label: 'Dia', tipo: 'date', req: true }]} inicial={{ day: hoje(), category: 'transporte' }} salvar={add} />}</Sheet>
    <Sheet aberto={!!pag} fechar={() => setPag(null)} titulo={pag ? `Receber de ${primeiro(pag.name)}` : ''}>{pag && <Pagamento alvo={pag} fechar={() => setPag(null)} pronto={carregar} />}</Sheet>
  </>;
}
