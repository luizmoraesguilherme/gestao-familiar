import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Settings2, HeartPulse, Lock, Check, X, MessageCircle, MapPin, CalendarOff, Package, Users, Plus, Search, ChevronRight, Clock } from 'lucide-react';
import { api, useApp } from '../store.jsx';
import { Abas, Avatar, Barra, Formulario, Sheet, Vazio } from '../ui.jsx';
import { brl, brlCurto, dataBR, hoje, iso, pd } from '../util.js';

const STATUS = { pendente: ['Aguardando', '#c77d00'], confirmado: ['Confirmado', 'var(--fis)'], concluido: ['Feito', 'var(--ok)'], recusado: ['Recusado', 'var(--erro)'], cancelado: ['Cancelado', 'var(--mute)'] };
const somaDias = (s, n) => { const d = pd(s); d.setDate(d.getDate() + n); return iso(d); };
const waNum = p => { let d = String(p || '').replace(/\D/g, ''); if (d.length <= 11) d = '55' + d; return d; };
const wa = (p, txt) => `https://wa.me/${waNum(p)}${txt ? '?text=' + encodeURIComponent(txt) : ''}`;
const mapa = end => 'https://maps.apple.com/?q=' + encodeURIComponent(end || '');
const primeiro = n => String(n || '').split(' ')[0];
const diaLongo = d => { const s = pd(d).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }); return s[0].toUpperCase() + s.slice(1); };
const fisio = (u, o) => api('/fisio/painel/' + u, o);

// Resumo para o card da tela inicial (cacheado para não piscar ao voltar)
let cacheResumo = null;
export function useResumoFisio(ativo) {
  const [r, setR] = useState(cacheResumo);
  useEffect(() => {
    if (!ativo) return;
    const h = hoje();
    Promise.all([fisio(`bookings?status=pendente,confirmado&from=${h}&to=${h}`), fisio(`bookings?status=pendente&from=${h}`)])
      .then(([a, b]) => {
        const agora = new Date().toTimeString().slice(0, 5), pk = new Set();
        const conf = a.bookings.filter(x => x.status === 'confirmado');
        const pedidos = b.bookings.filter(x => !x.pkg || (!pk.has(x.pkg.id) && pk.add(x.pkg.id))).length;
        cacheResumo = { hoje: conf.length, prox: conf.find(x => x.slot.slice(11) >= agora), pedidos }; setR(cacheResumo);
      })
      .catch(() => {});
  }, [ativo]);
  return r;
}

export default function Fisio() {
  const { perfil } = useApp();
  const f = perfil.fisio || {};
  return <>
    <header className="topo"><div><a href="#/mais" className="voltar"><ArrowLeft size={18} /> Mais</a><h1>Fisio da Gabi</h1></div>
      {f.pode && <Quem />}</header>
    {f.pode ? <Painel /> : <Ligar f={f} />}
  </>;
}

function Ligar({ f, depois }) {
  const { setPerfil, perfil, avisar } = useApp();
  const [senha, setSenha] = useState(''); const [ind, setInd] = useState(false);
  if (!f.disponivel) return <div className="card"><Vazio icone={HeartPulse} titulo="Ainda não ligado" texto="O servidor ainda não está conectado ao sistema da Gabi." /></div>;
  const enviar = async e => {
    e.preventDefault(); setInd(true);
    try { const fisio = await api('/fisio/ligar', { method: 'POST', body: { senha } }); setPerfil({ ...perfil, fisio }); avisar(f.religar ? 'Pronto, ligado de novo!' : 'Card da Gabi ligado!'); depois?.(); }
    catch (err) { avisar(err.message); } finally { setInd(false); }
  };
  return <form className="card fis-ligar" onSubmit={enviar}>
    <span className="fis-ico">{f.ligado && !f.religar ? <Lock size={28} /> : <HeartPulse size={28} />}</span>
    <b className="obj-n">{f.religar ? 'A senha do painel mudou' : f.ligado ? 'Este card está privado' : 'Ligar a agenda da Gabi'}</b>
    <p className="mute">{f.religar ? 'Digite a senha nova do painel do site da Gabi para o app voltar a mostrar a agenda.' : f.ligado ? 'Só quem foi escolhido vê os atendimentos. Para ver também, digite a senha do painel do site da Gabi.' : 'Atendimentos, clientes, pacotes e folgas do site da Gabi, aqui dentro do app. Digite uma vez a senha do painel dela para ligar.'}</p>
    <input type="password" value={senha} onChange={e => setSenha(e.target.value)} placeholder="Senha do painel" aria-label="Senha do painel" autoComplete="current-password" required />
    <button className="btn grande btn-fis" disabled={ind}>{ind ? 'Ligando…' : 'Ligar'}</button>
  </form>;
}

// Quem pode ver o card: a família toda (fase de teste) ou só algumas pessoas
function Quem() {
  const { perfil, setPerfil, avisar } = useApp();
  const [aberto, setAberto] = useState(false);
  const atual = perfil.fisio.acesso;
  const [sel, setSel] = useState(null);
  const abrir = () => { setSel(atual === 'todos' ? 'todos' : [...atual]); setAberto(true); };
  const salvar = async () => {
    try { const fisio = await api('/fisio/acesso', { method: 'PATCH', body: { acesso: sel } }); setPerfil({ ...perfil, fisio }); setAberto(false); avisar(sel === 'todos' ? 'Toda a família vê o card.' : 'Pronto, acesso atualizado.'); }
    catch (e) { avisar(e.message); }
  };
  const lista = Array.isArray(sel) ? sel : [];
  const toggle = id => setSel(s => (Array.isArray(s) ? s : []).includes(id) ? s.filter(x => x !== id) : [...(Array.isArray(s) ? s : []), id]);
  return <>
    <button className="mini" onClick={abrir}>{atual === 'todos' ? <Users size={14} /> : <Lock size={14} />} {atual === 'todos' ? 'Família' : 'Privado'}</button>
    <Sheet aberto={aberto} fechar={() => setAberto(false)} titulo="Quem vê o card da Gabi">
      <div className="form">
        <button type="button" className={'toggle' + (sel === 'todos' ? ' on' : '')} onClick={() => setSel(sel === 'todos' ? [perfil.user.id] : 'todos')}><span className="tg"><Check size={14} /></span>Toda a família (bom para testar)</button>
        {sel !== 'todos' && <div className="card" style={{ boxShadow: 'none', background: 'var(--campo)' }}>{perfil.membros.map(m => <button type="button" key={m.id} className="row txt" style={{ flexDirection: 'row', alignItems: 'center' }} onClick={() => toggle(m.id)}>
          <Avatar m={m} size={30} /><span className="grow t">{m.nome}{m.id === perfil.user.id ? ' (você)' : ''}</span>{lista.includes(m.id) ? <Check size={20} color="var(--fis)" /> : <span className="mute">—</span>}</button>)}</div>}
        <p className="mute" style={{ margin: 0 }}>Quem sair da lista para de ver os atendimentos e os clientes. Você precisa continuar na lista.</p>
        <div className="acts"><button className="btn btn-fis" onClick={salvar} disabled={Array.isArray(sel) && !sel.length}>Salvar</button></div>
      </div>
    </Sheet>
  </>;
}

function Painel() {
  const { avisar } = useApp();
  const [aba, setAba] = useState('agenda');
  const [d, setD] = useState(null); const [erro, setErro] = useState(null);
  const [cliente, setCliente] = useState(null);
  const h = hoje();
  const carregar = useCallback(async () => {
    try {
      const [ag, pac, folgas, precos] = await Promise.all([
        fisio(`bookings?status=pendente,confirmado&from=${somaDias(h, -21)}&to=${somaDias(h, 60)}`),
        fisio('packages'), fisio('blocks'), fisio('prices')]);
      const servicos = Object.fromEntries(precos.services.map(s => [s.id, s.name]));
      setD({ agenda: ag.bookings, pacotes: pac.packages, resumo: pac.summary, folgas: folgas.blocks, servicos }); setErro(null);
    } catch (e) { setErro(e); }
  }, [h]);
  useEffect(() => { carregar(); const id = setInterval(() => document.visibilityState === 'visible' && carregar(), 30000); return () => clearInterval(id); }, [carregar]);

  const mudar = async (b, status, abrirWa) => {
    const win = abrirWa ? window.open(abrirWa, '_blank', 'noopener') : null;
    if (status === 'cancelado' && !confirm('Cancelar este atendimento? O horário volta a ficar livre no site.')) { win?.close(); return; }
    setD(s => ({ ...s, agenda: s.agenda.map(x => x.id === b.id ? { ...x, status } : x) }));
    try {
      if (b.pkg && b.status === 'pendente' && (status === 'confirmado' || status === 'recusado')) await fisio('packages/' + b.pkg.id, { method: 'PATCH', body: { status: status === 'confirmado' ? 'ativo' : 'recusado' } });
      else await fisio('bookings/' + b.id, { method: 'PATCH', body: { status } });
      avisar({ confirmado: 'Confirmado!', concluido: 'Atendimento feito ✔', recusado: 'Pedido recusado.', cancelado: 'Cancelado. O horário ficou livre.' }[status]);
    } catch (e) { win?.close(); avisar(e.message); }
    carregar();
  };

  if (erro?.status === 409) return <Ligar f={{ disponivel: true, ligado: true, religar: true }} depois={() => { setErro(null); carregar(); }} />;
  if (erro && !d) return <div className="card"><Vazio icone={HeartPulse} titulo="Sem conexão com o sistema da Gabi" texto={erro.message} /><button className="btn grande btn-fis" onClick={carregar}>Tentar de novo</button></div>;
  if (!d) return <div className="card"><p className="mute" style={{ margin: 8 }}>Carregando a agenda da Gabi…</p></div>;

  const svc = id => d.servicos[id] || 'Atendimento';
  const pedidos = d.agenda.filter(b => b.status === 'pendente' && b.slot.slice(0, 10) >= h);
  const confirmados = d.agenda.filter(b => b.status === 'confirmado');
  const baixa = confirmados.filter(b => b.slot.slice(0, 10) < h).reverse();
  const futuros = confirmados.filter(b => b.slot.slice(0, 10) >= h);
  const hojeN = futuros.filter(b => b.slot.slice(0, 10) === h).length, semana = futuros.filter(b => b.slot.slice(0, 10) <= somaDias(h, 6)).length;
  const porDia = futuros.reduce((m, b) => { (m[b.slot.slice(0, 10)] ||= []).push(b); return m; }, {});
  const vistos = new Set(), pedidosUnicos = pedidos.filter(b => !b.pkg || (!vistos.has(b.pkg.id) && vistos.add(b.pkg.id)));

  const Item = ({ b, acoes, embaixo }) => <div className={'row fis-b' + (embaixo ? ' embaixo' : '')}>
    <span className="fis-hora"><b>{b.slot.slice(11)}</b>{b.slot.slice(0, 10) !== h && <small>{dataBR(b.slot.slice(0, 10))}</small>}</span>
    <button className="grow txt" onClick={() => setCliente(b)}>
      <b className="t">{b.name}{b.for_whom ? <small className="mute"> · para {b.for_whom}</small> : ''}</b>
      <small className="mute">{svc(b.service)}{b.pkg ? ` · pacote ${b.pkg.n}/${b.pkg.sessions}` : ''}</small>
      {b.address && <small className="mute fis-end"><MapPin size={12} /> {b.address}</small>}
      {b.notes && <small className="fis-nota">“{b.notes}”</small>}
    </button>
    <div className="fis-acts">{acoes}</div>
  </div>;

  return <>
    <div className="indicadores">
      <div className="ind ind-fis"><span>Hoje</span><b>{hojeN ? `${hojeN} atendimento${hojeN > 1 ? 's' : ''}` : 'Dia livre'}</b><small>{semana} nos próximos 7 dias{pedidosUnicos.length ? ` · ${pedidosUnicos.length} pedido${pedidosUnicos.length > 1 ? 's' : ''} esperando resposta` : ''}</small></div>
      <div className="ind"><span>Pacotes ativos</span><b>{d.resumo.active}</b><small>{d.resumo.endingSoon ? `${d.resumo.endingSoon} terminando em 7 dias` : 'Nenhum terminando'}</small></div>
      <div className="ind"><span>A receber</span><b className={d.resumo.toReceive ? 'sol-t' : ''}>{brlCurto(d.resumo.toReceive)}</b><small>{d.resumo.noPrice ? `${d.resumo.noPrice} sem valor definido` : 'dos pacotes'}</small></div>
    </div>
    <div style={{ height: 14 }} />
    <Abas itens={[['agenda', 'Agenda'], ['clientes', 'Clientes'], ['pacotes', 'Pacotes'], ['folgas', 'Folgas']]} valor={aba} mudar={setAba} />

    {aba === 'agenda' && <>
      {pedidos.length > 0 && <><h2>Pedidos novos</h2><div className="card fis-pedidos">{pedidosUnicos.map(b => <Item key={b.id} b={b} embaixo acoes={<>
        <button className="mini ok" onClick={() => mudar(b, 'confirmado', wa(b.phone, `Olá, ${primeiro(b.name)}! Aqui é a Gabriela, fisioterapeuta. Confirmo ${b.pkg ? `seu pacote de ${b.pkg.sessions} sessões de ${svc(b.service).toLowerCase()}, começando` : `seu atendimento de ${svc(b.service).toLowerCase()}`} ${diaLongo(b.slot.slice(0, 10)).toLowerCase()}, às ${b.slot.slice(11)}. Qualquer coisa, é só me chamar por aqui.`))}><Check size={15} /> {b.pkg ? 'Aceitar pacote' : 'Confirmar'}</button>
        <button className="mini" onClick={() => mudar(b, 'recusado')}><X size={15} /> Recusar</button></>} />)}</div></>}
      {baixa.length > 0 && <><h2>Já aconteceram?</h2><div className="card">{baixa.map(b => <Item key={b.id} b={b} embaixo acoes={<>
        <button className="mini ok" onClick={() => mudar(b, 'concluido')}><Check size={15} /> Feito</button>
        <button className="mini" onClick={() => mudar(b, 'cancelado')}>Não houve</button></>} />)}</div></>}
      {Object.keys(porDia).length ? Object.entries(porDia).map(([dia, bs]) => <div key={dia}>
        <h2>{dia === h ? 'Hoje' : dia === somaDias(h, 1) ? 'Amanhã' : diaLongo(dia)}{d.folgas.some(f => f.day === dia) && <span className="chip-s fis-folga">folga</span>}</h2>
        <div className="card">{bs.map(b => <Item key={b.id} b={b} acoes={<>
          <a className="mini" href={wa(b.phone)} target="_blank" rel="noopener" aria-label="WhatsApp"><MessageCircle size={15} /></a>
          {dia === h && <button className="mini ok" onClick={() => mudar(b, 'concluido')}><Check size={15} /> Feito</button>}
          <button className="mini" onClick={() => mudar(b, 'cancelado')} aria-label="Cancelar"><X size={15} /></button></>} />)}</div></div>)
        : !pedidos.length && <div className="card"><Vazio icone={Clock} titulo="Agenda vazia" texto="Quando alguém marcar pelo site, aparece aqui." /></div>}
    </>}

    {aba === 'clientes' && <Clientes abrir={setCliente} />}
    {aba === 'pacotes' && <Pacotes d={d} svc={svc} recarregar={carregar} />}
    {aba === 'folgas' && <Folgas d={d} recarregar={carregar} />}

    <Sheet aberto={!!cliente} fechar={() => setCliente(null)} titulo={cliente?.name || 'Cliente'}>{cliente && <FichaCliente c={cliente} svc={svc} />}</Sheet>
  </>;
}

function Clientes({ abrir }) {
  const [q, setQ] = useState(''); const [lista, setLista] = useState(null);
  useEffect(() => { const t = setTimeout(() => fisio('clients?q=' + encodeURIComponent(q)).then(r => setLista(r.clients)).catch(() => setLista([])), q ? 250 : 0); return () => clearTimeout(t); }, [q]);
  return <>
    <div className="card add"><div className="add-l fis-busca"><Search size={18} className="mute" /><input value={q} onChange={e => setQ(e.target.value)} placeholder="Buscar por nome, telefone ou endereço" aria-label="Buscar cliente" /></div></div>
    <div className="card">{lista == null ? <p className="mute" style={{ margin: 8 }}>Carregando…</p> : lista.length ? lista.map(c => <button key={c.key} className="row txt" style={{ flexDirection: 'row', alignItems: 'center' }} onClick={() => abrir(c)}>
      <span className="av" style={{ width: 38, height: 38, background: 'var(--fis)', fontSize: 17 }}>{(c.name || '?')[0].toUpperCase()}</span>
      <span className="grow"><b className="t">{c.name}</b><small className="mute">{c.done} atendimento{c.done === 1 ? '' : 's'} feito{c.done === 1 ? '' : 's'}{c.nextSlot ? ` · próximo ${dataBR(c.nextSlot.slice(0, 10))} ${c.nextSlot.slice(11)}` : ''}{c.packagesActive ? ` · pacote ativo` : ''}</small></span>
      {c.toReceive > 0 && <span className="val sol-t">{brlCurto(c.toReceive)}</span>}<ChevronRight size={18} className="mute" /></button>)
      : <Vazio icone={Users} titulo={q ? 'Ninguém encontrado' : 'Sem clientes ainda'} texto={q ? 'Tente outro nome ou telefone.' : 'Os clientes aparecem conforme marcam pelo site.'} />}</div>
  </>;
}

function FichaCliente({ c, svc }) {
  const [d, setD] = useState(null);
  const key = c.key || String(c.phone || '').replace(/\D/g, '').slice(-11);
  useEffect(() => { fisio('clients/' + key).then(setD).catch(() => setD({ erro: true })); }, [key]);
  const cli = d?.client || c;
  return <div className="form">
    <div className="fis-ficha">
      <a className="btn btn-fis" href={wa(cli.phone)} target="_blank" rel="noopener"><MessageCircle size={18} /> WhatsApp</a>
      {cli.address && <a className="btn leve" href={mapa(cli.address)} target="_blank" rel="noopener"><MapPin size={18} /> Endereço</a>}
    </div>
    <p className="mute" style={{ margin: 0 }}>{cli.phone}{cli.address ? ` · ${cli.address}` : ''}</p>
    {d?.client && <div className="indicadores dois">
      <div className="ind"><span>Atendimentos</span><b>{d.client.done}</b><small>{d.client.upcoming} marcado{d.client.upcoming === 1 ? '' : 's'}</small></div>
      <div className="ind"><span>Já pagou</span><b>{brlCurto(d.client.paidTotal)}</b><small>{d.client.toReceive ? `${brl(d.client.toReceive)} a receber` : 'pagos'}</small></div>
    </div>}
    {d?.packages?.length > 0 && <><b>Pacotes</b>{d.packages.map(p => <div key={p.id} className="fis-pac-mini"><span>{svc(p.service)} · {p.done}/{p.sessions} sessões</span><Barra p={p.progress} cor="var(--fis)" /></div>)}</>}
    <b>Histórico</b>
    {!d ? <p className="mute">Carregando…</p> : d.erro ? <p className="mute">Não consegui carregar o histórico.</p>
      : <div>{d.bookings.map(b => <div key={b.id} className="row"><span className="grow"><span className="t">{dataBR(b.slot.slice(0, 10), { day: 'numeric', month: 'short', year: '2-digit' })} · {b.slot.slice(11)}</span><small className="mute">{svc(b.service)}{b.notes ? ` · “${b.notes}”` : ''}</small></span>
        <span className="fis-st" style={{ color: STATUS[b.status]?.[1] }}>{STATUS[b.status]?.[0]}</span></div>)}</div>}
  </div>;
}

function Pacotes({ d, svc, recarregar }) {
  const { avisar } = useApp();
  const [filtro, setFiltro] = useState('abertos'); const [preco, setPreco] = useState(null);
  const lista = useMemo(() => d.pacotes.filter(p => filtro === 'abertos' ? ['ativo', 'pendente'].includes(p.status) : filtro === 'receber' ? !p.paid && ['ativo', 'concluido'].includes(p.status) : ['concluido', 'cancelado', 'recusado'].includes(p.status)), [d, filtro]);
  const patch = async (p, body, msg) => { try { await fisio('packages/' + p.id, { method: 'PATCH', body }); avisar(msg); recarregar(); } catch (e) { avisar(e.message); } };
  return <>
    <div className="pills scroll">{[['abertos', 'Em andamento'], ['receber', 'A receber'], ['encerrados', 'Encerrados']].map(([k, t]) => <button key={k} className={'pill' + (filtro === k ? ' on' : '')} onClick={() => setFiltro(k)}>{t}</button>)}</div>
    {lista.length ? lista.map(p => <div key={p.id} className="card fis-pac">
      <div className="fis-pac-top"><span className="grow"><b className="t">{p.name}</b><small className="mute">{svc(p.service)} · {dataBR(p.start_day)} a {dataBR(p.end_day)}</small></span>
        <span className="fis-st" style={{ color: p.status === 'ativo' ? 'var(--fis)' : STATUS[p.status]?.[1] }}>{p.status === 'ativo' ? 'Ativo' : STATUS[p.status]?.[0]}</span></div>
      <Barra p={p.progress} cor="var(--fis)" />
      <small className="mute">{p.done} de {p.sessions} sessões feitas · {p.scheduled} marcada{p.scheduled === 1 ? '' : 's'}{p.status === 'ativo' ? ` · ${p.daysLeft} dia${p.daysLeft === 1 ? '' : 's'} restante${p.daysLeft === 1 ? '' : 's'}` : ''}</small>
      <div className="fis-pac-acts">
        <button className="mini" onClick={() => setPreco(p)}>{p.price != null ? brl(p.price) : 'Definir valor'}</button>
        {['ativo', 'concluido'].includes(p.status) && <button className={'mini' + (p.paid ? ' ok' : '')} onClick={() => patch(p, { paid: !p.paid }, p.paid ? 'Marcado como não pago.' : 'Pagamento registrado!')}>{p.paid ? <><Check size={15} /> Pago</> : 'Marcar pago'}</button>}
        {p.status === 'pendente' && <><button className="mini ok" onClick={() => patch(p, { status: 'ativo' }, 'Pacote aceito!')}><Check size={15} /> Aceitar</button><button className="mini" onClick={() => patch(p, { status: 'recusado' }, 'Pacote recusado.')}>Recusar</button></>}
        <a className="mini" href={wa(p.phone)} target="_blank" rel="noopener" aria-label="WhatsApp"><MessageCircle size={15} /></a>
      </div>
    </div>) : <div className="card"><Vazio icone={Package} titulo="Nada por aqui" texto={filtro === 'receber' ? 'Nenhum pacote esperando pagamento.' : 'Os pacotes aparecem quando alguém contrata pelo site.'} /></div>}
    <Sheet aberto={!!preco} fechar={() => setPreco(null)} titulo="Valor do pacote">{preco && <Formulario campos={[{ k: 'price', label: `Valor total (${preco.sessions} sessões)`, tipo: 'money', req: true }]} inicial={{ price: preco.price, id: preco.id }}
      salvar={v => { const p = preco; setPreco(null); patch(p, { price: v.price }, 'Valor salvo.'); }} />}</Sheet>
  </>;
}

function Folgas({ d, recarregar }) {
  const { avisar } = useApp();
  const [nova, setNova] = useState(false);
  const add = async v => { setNova(false); try { await fisio('blocks', { method: 'POST', body: { day: v.day, reason: v.reason || '' } }); avisar('Folga marcada. O site não oferece esse dia.'); recarregar(); } catch (e) { avisar(e.message); } };
  const del = async f => { try { await fisio('blocks/' + f.day, { method: 'DELETE' }); avisar('Dia liberado de novo.'); recarregar(); } catch (e) { avisar(e.message); } };
  return <>
    <div className="card">{d.folgas.length ? d.folgas.map(f => <div key={f.day} className="row"><CalendarOff size={20} color="var(--fis)" />
      <span className="grow"><b className="t">{diaLongo(f.day)}</b>{f.reason && <small className="mute">{f.reason}</small>}</span>
      <button className="mini" onClick={() => del(f)}>Liberar</button></div>)
      : <Vazio icone={CalendarOff} titulo="Nenhuma folga marcada" texto="Marque férias, feriados ou dias de folga. O site para de oferecer esses dias." />}</div>
    <button className="btn grande btn-fis" onClick={() => setNova(true)}><Plus size={20} /> Marcar folga</button>
    <Sheet aberto={nova} fechar={() => setNova(false)} titulo="Marcar folga">{nova && <Formulario campos={[{ k: 'day', label: 'Dia', tipo: 'date', req: true }, { k: 'reason', label: 'Motivo (opcional)', ph: 'Ex.: feriado, viagem' }]} inicial={{ day: hoje() }} salvar={add} textoSalvar="Marcar" />}</Sheet>
  </>;
}
