import { useEffect, useMemo, useState } from 'react';
import { Check, X, MessageCircle, Repeat, CalendarClock, UserRound, Plus, ChevronLeft, ChevronRight, Trash2, Pencil, Undo2, UserX, Wallet, NotebookPen, AlertTriangle, Navigation } from 'lucide-react';
import { useApp } from '../store.jsx';
import { Formulario } from '../ui.jsx';
import { brl, hoje, nomeMes, pad, pd, somaMes, ym } from '../util.js';
import { fisio, MSG, wa, waze, diaLongo, somaDias, fone, STATUS, METODOS, valor, emReais, primeiro, nomeMetodo } from './fisio-util.js';
import { Concluir, Pagamento } from './FisioPagamento.jsx';

// Manda de novo com force quando o horário só fica apertado (o sistema pergunta antes)
export async function comConflito(fazer) {
  try { return await fazer(false); }
  catch (e) {
    if (e.status === 409 && e.dados?.forcar && confirm(`${e.message}\n\nMarcar mesmo assim?`)) return fazer(true);
    throw e;
  }
}

// Escolha de dia + horário com a grade dela: ocupado aparece riscado, apertado aparece em amarelo
export function SlotRow({ valor: v, mudar, outros = [], n, remover, servico, excluir }) {
  const [dia, hora] = v ? v.split('T') : ['', ''];
  const [g, setG] = useState(null); const [livre, setLivre] = useState(false);
  useEffect(() => {
    if (!dia) { setG(null); return; }
    let ok = true;
    fisio(`day-slots?day=${dia}${servico ? '&service=' + servico : ''}${excluir ? '&exclude=' + excluir : ''}`).then(r => ok && setG(r)).catch(() => ok && setG({ times: [], taken: [], conflicts: {}, open: true, erro: true }));
    return () => { ok = false; };
  }, [dia, servico, excluir]);
  const conf = t => g?.conflicts?.[t];
  const ocupado = t => conf(t)?.exact || g?.taken.find(x => x.time === t) || outros.includes(`${dia}T${t}`);
  const times = g ? [...new Set([...g.times, ...(hora && !g.times.includes(hora) ? [hora] : [])])].sort() : [];
  const aviso = hora && conf(hora) && !conf(hora).exact ? conf(hora) : null;
  return <div className="slot-row">
    <div className="slot-top"><b>{n ? `Sessão ${n}` : 'Dia e horário'}</b>{remover && <button type="button" className="ico" onClick={remover} aria-label="Tirar sessão"><Trash2 size={18} /></button>}</div>
    <input type="date" value={dia} onChange={e => mudar(e.target.value ? `${e.target.value}T${hora || ''}` : '')} aria-label="Dia" />
    {dia && g && <>
      {g.blocked && <small className="neg">Dia marcado como folga{g.blocked.reason ? ` (${g.blocked.reason})` : ''}.</small>}
      {!g.open && <small className="sol-t">Ela não costuma atender nesse dia, mas dá para marcar em outro horário.</small>}
      <div className="pills">{times.map(t => { const oc = ocupado(t), ap = !oc && conf(t);
        return <button type="button" key={t} disabled={!!oc && hora !== t} className={'pill' + (hora === t ? ' on' : '') + (oc && hora !== t ? ' ocup' : '') + (ap ? ' apert' : '')} onClick={() => mudar(`${dia}T${t}`)}
          title={oc ? `Ocupado${oc.name ? ': ' + primeiro(oc.name) : ''}` : ap ? `Perto do atendimento de ${primeiro(ap.name)} (${ap.slot.slice(11)} às ${ap.until})` : undefined}>{t}</button>; })}
        <button type="button" className={'pill' + (livre ? ' on' : '')} onClick={() => setLivre(!livre)}>Outro</button></div>
      {livre && <input type="time" value={hora} onChange={e => mudar(`${dia}T${e.target.value}`)} aria-label="Horário" />}
      {aviso && <small className="sol-t"><AlertTriangle size={13} style={{ verticalAlign: -2 }} /> Fica {aviso.gap < 0 ? 'em cima do' : 'colado no'} atendimento de {primeiro(aviso.name)} ({aviso.slot.slice(11)} às {aviso.until}). O intervalo combinado é de {g.buffer} min.</small>}
      {g.taken.length > 0 && <small className="mute">Ocupado: {g.taken.map(x => `${x.time}–${x.until || ''} ${primeiro(x.name)}`).join(' · ')}</small>}
    </>}
  </div>;
}

const PLANOS = [[1, 'Avulso'], [4, 'Pacote 4'], [8, 'Pacote 8'], [0, 'Outro']];

// Novo agendamento: avulso, pacote novo ou sessões que faltam de um pacote
export function NovoAgendamento({ servicos, precos, pacote, dia, cliente, servico, plano: planoIni, preco, fechar, pronto }) {
  const { avisar } = useApp();
  const faltam = pacote ? pacote.unscheduled ?? Math.max(0, pacote.sessions - pacote.done - pacote.scheduled) : 0;
  const [c, setC] = useState({ name: cliente?.name || '', phone: cliente?.phone || '', address: cliente?.address || '', service: servico || Object.keys(servicos)[0], forWhom: '', notes: '', price: preco != null ? emReais(preco) : '' });
  const [plano, setPlano] = useState(planoIni ? ([1, 4, 8].includes(planoIni) ? planoIni : 0) : 1); const [outro, setOutro] = useState(planoIni && ![1, 4, 8].includes(planoIni) ? planoIni : 10);
  const total = pacote ? faltam : plano || Math.max(2, Number(outro) || 2);
  const [slots, setSlots] = useState(() => [dia ? `${dia}T` : '']);
  const [clientes, setClientes] = useState(null); const [modo, setModo] = useState(cliente ? 'escolhida' : 'buscar'); const [busca, setBusca] = useState('');
  const [env, setEnv] = useState(false); const [feito, setFeito] = useState(null);
  const [pagou, setPagou] = useState(null); const [quanto, setQuanto] = useState('');
  const [historico, setHistorico] = useState(true); const [diaPag, setDiaPag] = useState('');
  useEffect(() => { if (!pacote) fisio('clients?sort=name').then(r => { setClientes(r.clients); if (!r.clients.length && !cliente) setModo('nova'); }).catch(() => setClientes([])); }, [pacote, cliente]);
  useEffect(() => { setSlots(s => s.length > total ? s.slice(0, total) : s); }, [total]);
  const set = (k, v) => setC(s => ({ ...s, [k]: v }));
  const sem = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const achados = useMemo(() => { const t = sem(busca.trim()), dg = busca.replace(/\D/g, ''); return (clientes || []).filter(x => !t || sem(x.name).includes(t) || sem(x.address).includes(t) || (dg.length >= 3 && String(x.phone).replace(/\D/g, '').includes(dg))).slice(0, 30); }, [busca, clientes]);
  const escolher = x => { setC(s => ({ ...s, name: x.name, phone: x.phone, address: x.address || '' })); setModo('escolhida'); };
  const svcId = pacote ? pacote.service : c.service, svc = servicos[svcId] || 'Atendimento';
  const precoSug = pacote ? null : precos?.[c.service]?.[plano === 1 ? 'avulso' : `pacote${plano}`];
  const precoFinal = c.price !== '' ? valor(c.price) : precoSug ?? null;
  const repetir = () => { const base = slots.find(s => /T\d\d:\d\d$/.test(s)); if (!base) return avisar('Escolha o dia e o horário da primeira sessão.');
    const [d, h] = base.split('T'); setSlots(Array.from({ length: total }, (_, i) => `${somaDias(d, 7 * i)}T${h}`)); };
  const validos = slots.filter(s => /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(s));
  const podePagar = !pacote && (total > 1 || validos.length <= 1);
  // Sessões com data/hora que já passou: entram como feitas (histórico de pacote já começado)
  const agora = (() => { const d = new Date(); return `${hoje()}T${pad(d.getHours())}:${pad(d.getMinutes())}`; })();
  const passadas = validos.filter(s => s < agora), feitas = historico ? passadas.length : 0;
  const pagDia = diaPag || (passadas.length && historico ? passadas[0].slice(0, 10) : hoje());
  const marcarPagou = k => { setPagou(k); if (k && !quanto && precoFinal != null) setQuanto(emReais(precoFinal)); };

  const salvar = async e => {
    e.preventDefault();
    if (!pacote && modo === 'buscar') return avisar('Escolha a cliente na lista ou cadastre uma nova.');
    if (!validos.length) return avisar('Escolha pelo menos um dia e horário.');
    if (pagou && !valor(quanto)) return avisar('Quanto ela já pagou?');
    setEnv(true);
    try {
      const corpo = pacote ? { packageId: pacote.id, slots: validos } : { ...c, sessions: total, slots: validos, price: c.price || undefined, payment: podePagar && pagou ? { amount: quanto, method: pagou, day: pagDia } : undefined };
      if (feitas) corpo.done = true;
      const r = await comConflito(force => fisio('bookings', { method: 'POST', body: { ...corpo, force } }));
      setFeito({ bookings: r.bookings, pago: podePagar && pagou ? { v: valor(quanto), metodo: pagou, dia: pagDia } : null }); pronto?.();
    } catch (err) { avisar(err.message); } finally { setEnv(false); }
  };

  if (feito) { const futuras = feito.bookings.filter(b => b.status !== 'concluido'); return <div className="form fis-ok">
    <span className="fis-ico"><Check size={30} /></span>
    <b className="obj-n" style={{ justifyContent: 'center' }}>{futuras.length ? 'Agendado!' : 'Histórico lançado!'}</b>
    <div className="card" style={{ boxShadow: 'none', background: 'var(--campo)', margin: 0 }}>{feito.bookings.map(b => <div key={b.id} className="row">{b.status === 'concluido' ? <Check size={18} color="var(--ok)" /> : <CalendarClock size={18} color="var(--fis)" />}<span className="grow t">{diaLongo(b.slot.slice(0, 10))} às {b.slot.slice(11)}</span>{b.status === 'concluido' && <small className="mute">feita</small>}</div>)}</div>
    {feito.pago && <p className="fis-tudo-pago" style={{ justifyContent: 'center' }}><Check size={18} /> Pagamento de {brl(feito.pago.v)} ({nomeMetodo(feito.pago.metodo)}) registrado{feito.pago.dia !== hoje() ? ` em ${feito.pago.dia.split('-').reverse().join('/')}` : ''}</p>}
    {futuras.length > 0 && <a className="btn grande btn-fis" href={wa(futuras[0].phone, MSG.confirmacao(futuras, svc))} target="_blank" rel="noopener" onClick={fechar}><MessageCircle size={20} /> Enviar confirmação no WhatsApp</a>}
    <button type="button" className="btn leve grande" onClick={fechar}>Fechar</button>
  </div>; }

  return <form className="form" onSubmit={salvar}>
    {pacote ? <div className="fis-pac-info"><b className="t">{pacote.name}</b><small className="mute">{svc} · {(pacote.used ?? pacote.done) + pacote.scheduled} de {pacote.sessions} sessões já marcadas ou feitas · faltam {faltam}</small></div> : <>
      <div className="campo"><label>Cliente</label>
        <div className="abas fis-modo">{[['buscar', 'Já é cliente'], ['nova', 'Cliente nova']].map(([k, t]) => <button type="button" key={k} className={(modo === k || (k === 'buscar' && modo === 'escolhida')) ? 'on' : ''} onClick={() => { setModo(k); if (k === 'nova') setC(s => ({ ...s, name: '', phone: '', address: '' })); }}>{t}</button>)}</div>
        {modo === 'escolhida' && <div className="fis-escolhida"><span className="av" style={{ width: 40, height: 40, background: 'var(--fis)', fontSize: 18 }}>{(c.name || '?')[0].toUpperCase()}</span>
          <span className="grow"><b className="t">{c.name}</b><small className="mute">{fone(c.phone)}{c.address ? ` · ${c.address}` : ''}</small></span>
          <button type="button" className="mini" onClick={() => { setModo('buscar'); setBusca(''); }}>Trocar</button></div>}
        {modo === 'buscar' && <>
          <input value={busca} autoFocus autoComplete="off" placeholder="Buscar por nome, telefone ou endereço" aria-label="Buscar cliente" onChange={e => setBusca(e.target.value)} />
          <div className="fis-sug">{clientes == null ? <p className="mute" style={{ margin: 12 }}>Carregando clientes…</p> : achados.length ? achados.map(x => <button type="button" key={x.key} onClick={() => escolher(x)}><UserRound size={16} /> <span className="grow"><b>{x.name}</b> <small className="mute">{fone(x.phone)}</small></span></button>)
            : <p className="mute" style={{ margin: 12 }}>Ninguém encontrado. <button type="button" className="mini" onClick={() => { setModo('nova'); setC(s => ({ ...s, name: busca, phone: '', address: '' })); }}>Cadastrar “{busca || 'nova'}”</button></p>}</div>
        </>}
      </div>
      {modo === 'nova' && <>
        <div className="campo"><label htmlFor="n_nome">Nome</label><input id="n_nome" required value={c.name} placeholder="Nome da cliente" onChange={e => set('name', e.target.value)} /></div>
        <div className="campo"><label htmlFor="n_tel">WhatsApp</label><input id="n_tel" required inputMode="tel" value={c.phone} placeholder="(11) 99999-9999" onChange={e => set('phone', e.target.value)} /></div>
        <div className="campo"><label htmlFor="n_end">Endereço</label><input id="n_end" required value={c.address} placeholder="Rua, número, bairro" onChange={e => set('address', e.target.value)} /></div>
      </>}
      {modo === 'escolhida' && <div className="campo"><label htmlFor="n_end">Endereço do atendimento</label><input id="n_end" required value={c.address} onChange={e => set('address', e.target.value)} /></div>}
      <div className="campo"><label>Atendimento</label><div className="pills">{Object.entries(servicos).map(([id, nome]) => <button type="button" key={id} className={'pill' + (c.service === id ? ' on' : '')} onClick={() => set('service', id)}>{nome}</button>)}</div></div>
      <div className="campo"><label>Tipo</label><div className="pills">{PLANOS.map(([v, t]) => <button type="button" key={v} className={'pill' + (plano === v ? ' on' : '')} onClick={() => setPlano(v)}>{t}</button>)}</div>
        {plano === 0 && <input type="number" inputMode="numeric" min="2" max="30" value={outro} onChange={e => setOutro(e.target.value)} aria-label="Quantas sessões" style={{ marginTop: 8 }} />}</div>
      <div className="campo"><label htmlFor="n_val">Valor {total > 1 ? 'do pacote' : 'do atendimento'} (R$)</label><input id="n_val" inputMode="decimal" value={c.price} placeholder={precoSug != null ? `Tabela: ${emReais(precoSug)}` : 'Opcional'} onChange={e => set('price', e.target.value)} /></div>
    </>}
    <div className="campo"><label>{total > 1 ? `Sessões (${validos.length} de ${total} escolhidas)` : 'Quando'}</label>
      {slots.map((s, i) => <SlotRow key={i} n={total > 1 ? i + 1 : 0} valor={s} servico={svcId} outros={slots.filter((_, j) => j !== i)} mudar={v => setSlots(l => l.map((x, j) => j === i ? v : x))} remover={slots.length > 1 ? () => setSlots(l => l.filter((_, j) => j !== i)) : null} />)}
      {total > 1 && <div className="fis-pac-acts">
        {slots.length < total && <button type="button" className="mini" onClick={() => { const ult = [...slots].reverse().find(x => /T\d\d:\d\d$/.test(x)); setSlots(l => [...l, ult ? `${somaDias(ult.slice(0, 10), 7)}T${ult.slice(11)}` : '']); }}><Plus size={14} /> Mais uma sessão</button>}
        <button type="button" className="mini" onClick={repetir}><Repeat size={14} /> Toda semana no mesmo horário</button>
      </div>}
      {total > 1 && <small className="mute">Pode marcar só algumas agora e o resto depois, pela aba Pacotes.</small>}
    </div>
    {passadas.length > 0 && <div className="fis-hist">
      <b>{passadas.length === 1 ? 'Essa data já passou' : `${passadas.length} sessões com data que já passou`}</b>
      <div className="pills">{[[true, 'Já aconteceram'], [false, 'Ainda vão acontecer']].map(([k, t]) => <button type="button" key={String(k)} className={'pill' + (historico === k ? ' on' : '')} onClick={() => setHistorico(k)}>{t}</button>)}</div>
      <small className="mute">{historico ? `Entram como feitas e já contam no ${pacote || total > 1 ? 'pacote' : 'histórico'}. Não manda mensagem para a cliente e não ocupa a agenda.` : 'Ficam como marcadas, para você concluir uma por uma.'}</small>
    </div>}
    {!pacote && <>
      {podePagar && <div className="campo"><label>Já pagou?</label>
        <div className="pills">{[[null, 'Ainda não'], ...METODOS.filter(m => m[0] !== 'outro')].map(([k, t]) => <button type="button" key={String(k)} className={'pill' + (pagou === k ? ' on' : '')} onClick={() => marcarPagou(k)}>{t}</button>)}</div>
        {pagou && <input inputMode="decimal" value={quanto} placeholder="Quanto (R$)" aria-label="Quanto já pagou" onChange={e => setQuanto(e.target.value)} style={{ marginTop: 8 }} />}
        {pagou && <div className="campo" style={{ marginTop: 8 }}><label htmlFor="n_pdia">Dia em que pagou</label><input id="n_pdia" type="date" value={pagDia} max={hoje()} onChange={e => setDiaPag(e.target.value)} />
          {pagDia !== hoje() && <small className="mute">Entra no financeiro de {nomeMes(pagDia.slice(0, 7)).toLowerCase()}, não no mês de hoje.</small>}</div>}</div>}
      <div className="campo"><label htmlFor="n_para">Para quem (se não for a própria cliente)</label><input id="n_para" value={c.forWhom} placeholder="Ex.: mãe dela, Dona Maria" onChange={e => set('forWhom', e.target.value)} /></div>
      <div className="campo"><label htmlFor="n_obs">Observações</label><textarea id="n_obs" value={c.notes} placeholder="Queixa, cuidados, portaria…" onChange={e => set('notes', e.target.value)} /></div>
    </>}
    <div className="acts"><button className="btn btn-fis" disabled={env}>{env ? 'Salvando…' : feitas && feitas === validos.length ? (validos.length > 1 ? `Lançar ${validos.length} sessões feitas` : 'Lançar sessão feita') : validos.length > 1 ? `Agendar ${validos.length} sessões` : 'Agendar'}</button></div>
  </form>;
}

// Detalhe de um atendimento: WhatsApp, remarcar, valor e pagamento, evolução, feito / faltou / desmarcar
export function Atendimento({ b, svc, servicos, h, mudar, recarregar, verCliente, fechar }) {
  const { avisar } = useApp();
  const [modo, setModo] = useState(null); // remarcar | concluir | evolucao | pagar | editar
  const [novo, setNovo] = useState(b.slot); const [conf, setConf] = useState(false); const [env, setEnv] = useState(false);
  const [preco, setPreco] = useState(b.price != null ? emReais(b.price) : ''); const [mudaValor, setMudaValor] = useState(b.price == null);
  const ativo = b.status === 'confirmado' || b.status === 'pendente', passou = b.slot.slice(0, 10) <= h;
  const salvarSlot = async () => {
    setEnv(true);
    try {
      const corpo = b.status === 'faltou' || b.status === 'cancelado' ? { slot: novo, status: 'confirmado' } : { slot: novo };
      const r = await comConflito(force => fisio('bookings/' + b.id, { method: 'PATCH', body: { ...corpo, force } }));
      avisar('Remarcado!'); recarregar(); window.open(wa(b.phone, MSG.remarcado(r.booking)), '_blank', 'noopener'); fechar();
    } catch (e) { avisar(e.message); } finally { setEnv(false); }
  };
  const salvarPreco = async () => { try { await fisio('bookings/' + b.id, { method: 'PATCH', body: { price: preco } }); avisar('Valor salvo.'); recarregar(); fechar(); } catch (e) { avisar(e.message); } };
  const salvarEd = async v => { try { await fisio('bookings/' + b.id, { method: 'PATCH', body: { service: v.service, address: v.address, forWhom: v.for_whom || '', notes: v.notes || '' } }); avisar('Atendimento atualizado.'); recarregar(); fechar(); } catch (e) { avisar(e.message); } };
  const excluir = async () => { try { await fisio('bookings/' + b.id, { method: 'DELETE' }); avisar('Atendimento excluído.'); recarregar(); fechar(); } catch (e) { avisar(e.message); } };
  const desfazer = async () => {
    try { await comConflito(force => fisio('bookings/' + b.id, { method: 'PATCH', body: { status: 'confirmado', force } })); avisar('Voltou para confirmado.'); recarregar(); fechar(); }
    catch (e) { avisar(e.message); }
  };

  if (modo === 'editar') return <Formulario campos={[{ k: 'service', label: 'Atendimento', tipo: 'select', opts: Object.entries(servicos || {}) }, { k: 'address', label: 'Endereço' }, { k: 'for_whom', label: 'Para quem' }, { k: 'notes', label: 'Observações', tipo: 'textarea' }]}
    inicial={{ ...b, id: b.id }} salvar={salvarEd} />;
  if (modo === 'concluir' || modo === 'evolucao') return <Concluir b={b} svc={svc} editar={modo === 'evolucao'} fechar={fechar} pronto={recarregar} />;
  if (modo === 'pagar') return <Pagamento alvo={{ tipo: 'avulso', id: b.id, name: b.name, phone: b.phone, price: b.price, slot: b.slot }} fechar={fechar} pronto={recarregar} />;

  const msg = ativo ? MSG.lembrete(b, svc, h) : b.status === 'faltou' ? MSG.falta(b, h) : '';
  const pagoTxt = b.payments?.length ? ` · ${b.payments.map(x => nomeMetodo(x.method)).filter((x, i, l) => l.indexOf(x) === i).join(', ')}` : '';
  return <div className="form pilha">
    <div className="fis-at-top"><span className="fis-st" style={{ color: STATUS[b.status]?.[1] }}>{STATUS[b.status]?.[0]}</span>
      <b className="obj-n">{diaLongo(b.slot.slice(0, 10))} · {b.slot.slice(11)}</b>
      <small className="mute">{svc}{b.pkg ? ` · ${b.pkg.n ? `sessão ${b.pkg.n} de ${b.pkg.sessions}` : 'sessão'} do pacote` : ''}{b.for_whom ? ` · para ${b.for_whom}` : ''}</small>
      {b.notes && <small className="fis-nota">“{b.notes}”</small>}
      <small className="mute">{fone(b.phone)}{b.address ? ` · ${b.address}` : ''}</small></div>
    <div className="fis-ficha">
      <a className="btn btn-fis" href={wa(b.phone, msg)} target="_blank" rel="noopener"><MessageCircle size={18} /> {ativo ? 'Lembrete' : b.status === 'faltou' ? 'Mensagem' : 'WhatsApp'}</a>
      {b.address && <a className="btn leve" href={waze(b.address)} target="_blank" rel="noopener"><Navigation size={18} /> Waze</a>}
      <button type="button" className="btn leve" onClick={() => verCliente(b)}><UserRound size={18} /> Ficha</button>
    </div>

    {b.pkg ? <div className="fis-pay-linha"><Wallet size={18} /><span className="grow">Pacote de {b.pkg.sessions} sessões</span>
      <span className={'fis-pago' + (b.pkg.paid ? ' ok' : '')}>{b.pkg.paid ? <><Check size={12} /> Pago</> : b.pkg.balance != null ? `falta ${brl(b.pkg.balance)}` : 'sem valor'}</span></div>
      : mudaValor ? <div className="campo"><label htmlFor="a_val">Valor do atendimento (R$)</label><div className="add-l"><input id="a_val" inputMode="decimal" value={preco} placeholder="Ex.: 150" onChange={e => setPreco(e.target.value)} /><button type="button" className="btn btn-fis" onClick={salvarPreco} aria-label="Salvar valor"><Check /></button></div></div>
      : <div className="fis-pay-linha"><Wallet size={18} />
        <button type="button" className="grow txt" onClick={() => setMudaValor(true)} aria-label="Mudar o valor"><b>{brl(b.price)}</b><small className="mute">{b.balance > 0 ? (b.paidAmount > 0 ? `já pagou ${brl(b.paidAmount)}${pagoTxt}` : 'a receber') : `pago${pagoTxt}`}</small></button>
        {b.balance > 0 ? <button type="button" className="mini ok" onClick={() => setModo('pagar')}>{b.paidAmount > 0 ? `Receber ${brl(b.balance)}` : 'Já recebi'}</button> : <span className="fis-pago ok"><Check size={12} /> Pago</span>}</div>}

    {b.status === 'concluido' && <div className="fis-evo">
      <span className="meta-r"><b><NotebookPen size={16} style={{ verticalAlign: -3 }} /> Evolução</b><button type="button" className="mini" onClick={() => setModo('evolucao')}><Pencil size={14} /> {b.evolution ? 'Editar' : 'Escrever'}</button></span>
      {b.evolution ? <p>{b.evolution}</p> : <small className="mute">Nada anotado sobre esta sessão.</small>}
      {(b.pain_before != null || b.pain_after != null) && <small className="mute">Dor: {b.pain_before ?? '–'} antes → {b.pain_after ?? '–'} depois</small>}
    </div>}

    {modo === 'remarcar' ? <><SlotRow valor={novo} mudar={setNovo} servico={b.service} excluir={b.id} />
      <div className="acts"><button type="button" className="btn leve" onClick={() => setModo(null)}>Voltar</button><button type="button" className="btn btn-fis" disabled={env || !/T\d\d:\d\d$/.test(novo) || (novo === b.slot && ativo)} onClick={salvarSlot}>Remarcar e avisar</button></div></>
      : <>
        {ativo && <div className="dois-btn">
          <button type="button" className="btn leve" onClick={() => setModo('remarcar')}><CalendarClock size={18} /> Remarcar</button>
          <button type="button" className="btn leve del-t" onClick={() => { const w = window.open(wa(b.phone, MSG.cancelado(b)), '_blank', 'noopener'); mudar(b, 'cancelado').then(ok => { if (!ok) w?.close(); else fechar(); }); }}><X size={18} /> Desmarcar</button></div>}
        {(b.status === 'faltou' || b.status === 'cancelado') && <button type="button" className="btn leve grande" onClick={() => setModo('remarcar')}><CalendarClock size={18} /> Marcar outro horário</button>}
        {ativo && b.status === 'confirmado' && passou && <div className="dois-btn">
          <button type="button" className="btn leve" onClick={() => { mudar(b, 'faltou'); fechar(); }}><UserX size={18} /> Faltou</button>
          <button type="button" className="btn btn-fis" onClick={() => setModo('concluir')}><Check size={18} /> Feito</button></div>}
      </>}

    <details className="mais-op"><summary>Mais opções</summary><div className="fis-pac-acts">
      <button type="button" className="mini" onClick={() => setModo('editar')}><Pencil size={14} /> Editar detalhes</button>
      {b.price != null && !b.pkg && !mudaValor && <button type="button" className="mini" onClick={() => setMudaValor(true)}><Wallet size={14} /> Mudar o valor</button>}
      {['concluido', 'faltou', 'cancelado'].includes(b.status) && <button type="button" className="mini" onClick={desfazer}><Undo2 size={14} /> Desfazer ({STATUS[b.status][0].toLowerCase()})</button>}
      <button type="button" className="mini del-t" onClick={() => conf ? excluir() : setConf(true)}><Trash2 size={14} /> {conf ? 'Confirmar exclusão' : 'Excluir do histórico'}</button></div></details>
  </div>;
}

// Calendário do mês com bolinhas por status e folgas
export function Calendario({ mes, setMes, dia, setDia, porDia, folgas }) {
  const ini = pd(mes), offset = ini.getDay(), fim = new Date(ini.getFullYear(), ini.getMonth() + 1, 0).getDate();
  const celulas = [...Array(offset).fill(null), ...Array.from({ length: fim }, (_, i) => mes + '-' + pad(i + 1))];
  const cor = { pendente: '#e0a100', confirmado: 'var(--fis)', concluido: 'var(--ok)', faltou: 'var(--erro)' };
  return <div className="card cal cal-fis">
    <div className="mes"><button className="ico" onClick={() => setMes(somaMes(mes, -1))} aria-label="Mês anterior"><ChevronLeft /></button><b>{nomeMes(mes)}</b><button className="ico" onClick={() => setMes(somaMes(mes, 1))} aria-label="Próximo mês"><ChevronRight /></button></div>
    <div className="cal-g">{['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((s, i) => <span key={i} className="cal-s">{s}</span>)}
      {celulas.map((d, i) => d ? <button key={d} className={'cal-d' + (d === dia ? ' sel' : '') + (d === hoje() ? ' hj' : '') + (folgas.has(d) ? ' folga' : '')} onClick={() => setDia(d)} aria-label={diaLongo(d)}>
        {Number(d.slice(8))}<span className="pts">{(porDia[d] || []).slice(0, 4).map(b => <i key={b.id} style={{ background: cor[b.status] }} />)}</span></button> : <span key={'v' + i} />)}</div>
    <div className="cal-leg"><span><i style={{ background: 'var(--fis)' }} />Confirmado</span><span><i style={{ background: '#e0a100' }} />Pedido</span><span><i style={{ background: 'var(--ok)' }} />Feito</span><span><i style={{ background: 'var(--erro)' }} />Faltou</span><span><i className="f" />Folga</span></div>
    {mes !== ym(new Date()) && <button className="mini" onClick={() => { setMes(ym(new Date())); setDia(hoje()); }}>Voltar para hoje</button>}
  </div>;
}
