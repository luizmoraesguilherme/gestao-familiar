import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, HeartPulse, Lock, Check, X, MessageCircle, MapPin, CalendarOff, Package, Users, Plus, Search, ChevronRight, Clock, CalendarDays, List, Bell, Pencil, Trash2, Settings, Navigation, Cake, UserX, Wallet, CalendarPlus, Repeat } from 'lucide-react';
import { api, useApp } from '../store.jsx';
import { Abas, Avatar, Barra, Formulario, Sheet, Vazio } from '../ui.jsx';
import { brl, brlCurto, dataBR, hoje, ym } from '../util.js';
import { STATUS, somaDias, wa, waze, primeiro, diaLongo, fisio, fone, MSG, CFG, setCFG, aniversario, oquePacote, lembreteEnviado, marcarLembrete, setPRECOS, precoRenovacao, cobrancaDoDia } from './fisio-util.js';
import { NovoAgendamento, Atendimento, Calendario } from './FisioAgenda.jsx';
import { Financeiro } from './FisioFinanceiro.jsx';
import { Anamnese, ResumoAnamnese } from './FisioAnamnese.jsx';
import { Concluir, Pagamento } from './FisioPagamento.jsx';
import { Ajustes } from './FisioAjustes.jsx';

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
  const [ajustes, setAjustes] = useState(false);
  return <>
    <header className="topo"><div><a href="#/mais" className="voltar"><ArrowLeft size={18} /> Mais</a><h1>Fisio da Gabi</h1></div>
      {f.pode && <div className="topo-acts"><Quem /><button className="mini" onClick={() => setAjustes(true)} aria-label="Ajustes do negócio"><Settings size={16} /></button></div>}</header>
    {f.pode ? <Painel ajustes={ajustes} setAjustes={setAjustes} /> : <Ligar f={f} />}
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

function Painel({ ajustes, setAjustes }) {
  const { avisar } = useApp();
  const [aba, setAba] = useState('agenda'); const [vista, setVista] = useState('lista');
  const [d, setD] = useState(null); const [erro, setErro] = useState(null);
  const [cliente, setCliente] = useState(null); const [at, setAt] = useState(null); const [novo, setNovo] = useState(null); const [concluir, setConcluir] = useState(null);
  const [mes, setMes] = useState(ym(new Date())); const [dia, setDia] = useState(hoje()); const [doMes, setDoMes] = useState([]);
  const [, refazer] = useState(0); const [versao, setVersao] = useState(0);
  const h = hoje();
  const carregar = useCallback(async () => {
    try {
      const [ag, pac, folgas, precos, ajs, fin] = await Promise.all([
        fisio(`bookings?status=pendente,confirmado&from=${somaDias(h, -21)}&to=${somaDias(h, 60)}`),
        fisio('packages'), fisio('blocks'), fisio('prices'), fisio('settings').catch(() => null), fisio('finance').catch(() => null)]);
      if (ajs) setCFG(ajs.settings);
      setPRECOS(precos.prices);
      const servicos = Object.fromEntries(precos.services.map(s => [s.id, s.name]));
      setD({ agenda: ag.bookings, pacotes: pac.packages, resumo: pac.summary, folgas: folgas.blocks, servicos, precos: precos.prices, fin }); setErro(null);
    } catch (e) { setErro(e); }
  }, [h]);
  const carregarMes = useCallback(() => {
    const fim = new Date(Number(mes.slice(0, 4)), Number(mes.slice(5)), 0).getDate();
    fisio(`bookings?status=pendente,confirmado,concluido,faltou&from=${mes}-01&to=${mes}-${fim}`).then(r => setDoMes(r.bookings)).catch(() => {});
  }, [mes]);
  useEffect(() => { carregar(); const id = setInterval(() => document.visibilityState === 'visible' && carregar(), 30000); return () => clearInterval(id); }, [carregar]);
  useEffect(() => { if (vista === 'cal') carregarMes(); }, [vista, carregarMes]);
  const tudo = () => { carregar(); if (vista === 'cal') carregarMes(); setVersao(v => v + 1); };

  // Muda a situação na hora (sem esperar o servidor) e desfaz se der erro
  const mudar = async (b, status, abrirWa, semPerguntar) => {
    const win = abrirWa ? window.open(abrirWa, '_blank', 'noopener') : null;
    if (status === 'cancelado' && !semPerguntar && !confirm('Desmarcar este atendimento? O horário volta a ficar livre no site.')) { win?.close(); return false; }
    setD(s => ({ ...s, agenda: s.agenda.map(x => x.id === b.id ? { ...x, status } : x) }));
    try {
      if (b.pkg && b.status === 'pendente' && (status === 'confirmado' || status === 'recusado')) await fisio('packages/' + b.pkg.id, { method: 'PATCH', body: { status: status === 'confirmado' ? 'ativo' : 'recusado' } });
      else await fisio('bookings/' + b.id, { method: 'PATCH', body: { status } });
      avisar({ confirmado: 'Confirmado!', concluido: 'Atendimento feito ✔', recusado: 'Pedido recusado.', cancelado: 'Desmarcado. O horário ficou livre.', faltou: b.pkg && CFG.falta_conta !== '0' ? 'Falta registrada. Conta como sessão do pacote.' : 'Falta registrada.' }[status]);
    } catch (e) { win?.close(); avisar(e.message); tudo(); return false; }
    tudo(); return true;
  };
  const folga = async (dd, tem) => {
    try { if (tem) await fisio('blocks/' + dd, { method: 'DELETE' }); else await fisio('blocks', { method: 'POST', body: { day: dd, reason: '' } }); avisar(tem ? 'Dia liberado de novo.' : 'Folga marcada. O site não oferece esse dia.'); tudo(); }
    catch (e) { avisar(e.message); }
  };
  const sheetAjustes = <Sheet aberto={ajustes} fechar={() => setAjustes(false)} titulo="Ajustes do negócio">{ajustes && <Ajustes fechar={() => setAjustes(false)} mudou={tudo} />}</Sheet>;

  if (erro?.status === 409) return <Ligar f={{ disponivel: true, ligado: true, religar: true }} depois={() => { setErro(null); carregar(); }} />;
  if (erro && !d) return <div className="card"><Vazio icone={HeartPulse} titulo="Sem conexão com o sistema da Gabi" texto={erro.message} /><button className="btn grande btn-fis" onClick={carregar}>Tentar de novo</button></div>;
  if (!d) return <div className="card"><p className="mute" style={{ margin: 8 }}>Carregando a agenda da Gabi…</p></div>;

  const svc = id => d.servicos[id] || 'Atendimento';
  const amanha = somaDias(h, 1);
  const agora = new Date(), agoraMin = agora.getHours() * 60 + agora.getMinutes();
  const aindaVai = b => { const [hh, mm] = b.slot.slice(11).split(':').map(Number); return hh * 60 + mm + 60 > agoraMin; };
  const pedidos = d.agenda.filter(b => b.status === 'pendente' && b.slot.slice(0, 10) >= h);
  const confirmados = d.agenda.filter(b => b.status === 'confirmado');
  const baixa = confirmados.filter(b => b.slot.slice(0, 10) < h).reverse();
  const futuros = confirmados.filter(b => b.slot.slice(0, 10) >= h);
  const lembrar = futuros.filter(b => b.slot.slice(0, 10) === amanha);
  const hojeL = futuros.filter(b => b.slot.slice(0, 10) === h), semana = futuros.filter(b => b.slot.slice(0, 10) <= somaDias(h, 6)).length;
  const proxHoje = hojeL.find(aindaVai);
  const porDia = futuros.reduce((m, b) => { (m[b.slot.slice(0, 10)] ||= []).push(b); return m; }, {});
  const vistos = new Set(), pedidosUnicos = pedidos.filter(b => !b.pkg || (!vistos.has(b.pkg.id) && vistos.add(b.pkg.id)));
  const folgas = new Set(d.folgas.map(f => f.day));
  const mesPorDia = doMes.reduce((m, b) => { (m[b.slot.slice(0, 10)] ||= []).push(b); return m; }, {});
  const lembrados = lembrar.filter(b => lembreteEnviado(b.id)).length;
  const aReceber = d.fin ? d.fin.toReceive : d.resumo.toReceive;
  // Waze não aceita várias paradas: o botão do dia leva até a próxima cliente (a que começa agora ou depois; 10 min de tolerância para atraso)
  const proxParada = hojeL.find(b => { const [hh, mm] = b.slot.slice(11).split(':').map(Number); return b.address && hh * 60 + mm + 10 > agoraMin; });

  const Item = ({ b, acoes, embaixo }) => <div className={'row fis-b' + (embaixo ? ' embaixo' : '')}>
    <span className="fis-hora"><b>{b.slot.slice(11)}</b>{b.slot.slice(0, 10) !== h && <small>{dataBR(b.slot.slice(0, 10))}</small>}</span>
    <button className="grow txt" onClick={() => setAt(b)}>
      <b className="t">{b.name}{b.for_whom ? <small className="mute"> · para {b.for_whom}</small> : ''}</b>
      <small className="mute">{svc(b.service)}{b.pkg ? ` · pacote${b.pkg.n ? ` ${b.pkg.n}/${b.pkg.sessions}` : ''}` : ''}</small>
      {b.address && <small className="mute fis-end"><MapPin size={12} /> {b.address}</small>}
      {b.notes && <small className="fis-nota">“{b.notes}”</small>}
    </button>
    <div className="fis-acts">{acoes}</div>
  </div>;
  const AcoesDia = ({ b, dd }) => { const cob = dd === h && b.status === 'confirmado' ? cobrancaDoDia(b, svc(b.service)) : null; return <>
    <a className="mini" href={wa(b.phone, MSG.lembrete(b, svc(b.service), h))} target="_blank" rel="noopener" aria-label="Lembrete no WhatsApp" onClick={() => { marcarLembrete(b.id); setTimeout(() => refazer(x => x + 1), 300); }}><MessageCircle size={15} /></a>
    {cob && <a className="mini" href={wa(b.phone, cob.msg)} target="_blank" rel="noopener" aria-label={cob.rot === 'Pix' ? 'Mandar o Pix no WhatsApp' : 'Oferecer renovação no WhatsApp'}>{cob.rot === 'Pix' ? <Wallet size={15} /> : <Repeat size={15} />} {cob.rot}</a>}
    {dd <= h && b.status === 'confirmado' && <button className="mini ok" onClick={() => setConcluir(b)}><Check size={15} /> Feito</button>}
  </>; };
  const TituloDia = ({ dd }) => <h2 className="fis-h2"><span>{dd === h ? 'Hoje' : dd === amanha ? 'Amanhã' : diaLongo(dd)}{folgas.has(dd) && <span className="chip-s fis-folga">folga</span>}</span>
    {dd === h && proxParada && <a className="mini" href={waze(proxParada.address)} target="_blank" rel="noopener" aria-label={`Ir com o Waze até ${proxParada.name}`}><Navigation size={14} /> Ir até {primeiro(proxParada.name)}</a>}</h2>;

  return <>
    <Abas itens={[['agenda', 'Agenda'], ['clientes', 'Clientes'], ['pacotes', 'Pacotes'], ['fin', 'Financeiro']]} valor={aba} mudar={setAba} />
    <div style={{ height: 12 }} />

    {aba === 'agenda' && <>
      <div className="indicadores">
        <div className="ind ind-fis"><span>Meu dia</span><b>{hojeL.length ? `${hojeL.length} atendimento${hojeL.length > 1 ? 's' : ''}` : 'Dia livre'}</b><small>{proxHoje ? `Próximo: ${proxHoje.slot.slice(11)} com ${primeiro(proxHoje.name)}` : hojeL.length ? 'Os de hoje já passaram' : 'Nada marcado para hoje'} · {semana} nos próximos 7 dias{pedidosUnicos.length ? ` · ${pedidosUnicos.length} pedido${pedidosUnicos.length > 1 ? 's' : ''} esperando resposta` : ''}</small></div>
        <button className="ind" onClick={() => setAba('pacotes')}><span>Pacotes ativos</span><b>{d.resumo.active}</b><small>{d.resumo.expired ? `${d.resumo.expired} vencido${d.resumo.expired > 1 ? 's' : ''} com sessões` : d.resumo.endingSoon ? `${d.resumo.endingSoon} terminando em 7 dias` : 'Nenhum terminando'}</small></button>
        <button className="ind" onClick={() => setAba('fin')}><span>A receber</span><b className={aReceber ? 'sol-t' : ''}>{brlCurto(aReceber)}</b><small>{d.fin ? (d.fin.meta ? `${d.fin.metaPct}% da meta do mês` : `${brlCurto(d.fin.received)} recebidos no mês`) : 'dos pacotes'}</small></button>
      </div>
      <div className="pills fis-vista">{[['lista', 'Lista', List], ['cal', 'Calendário', CalendarDays]].map(([k, t, I]) => <button key={k} className={'pill' + (vista === k ? ' on' : '')} onClick={() => setVista(k)}><I size={15} /> {t}</button>)}</div>
      {pedidosUnicos.length > 0 && <><h2>Pedidos novos pelo site</h2><div className="card fis-pedidos">{pedidosUnicos.map(b => <Item key={b.id} b={b} embaixo acoes={<>
        <button className="mini ok" onClick={() => mudar(b, 'confirmado', wa(b.phone, MSG.confirmacao(b.pkg ? d.agenda.filter(x => x.pkg?.id === b.pkg.id) : [b], svc(b.service))))}><Check size={15} /> {b.pkg ? 'Aceitar pacote' : 'Confirmar'}</button>
        <button className="mini" onClick={() => mudar(b, 'recusado')}><X size={15} /> Recusar</button></>} />)}</div></>}
      {lembrar.length > 0 && <><h2><Bell size={18} color="var(--fis)" style={{ verticalAlign: -2 }} /> Lembrar quem vem amanhã <small className="mute">{lembrados}/{lembrar.length}</small></h2><div className="card">{lembrar.map(b => { const ok = lembreteEnviado(b.id); return <Item key={b.id} b={b} acoes={
        <a className={'mini' + (ok ? '' : ' ok')} href={wa(b.phone, MSG.lembrete(b, svc(b.service), h))} target="_blank" rel="noopener" onClick={() => { marcarLembrete(b.id); setTimeout(() => refazer(x => x + 1), 300); }}>{ok ? <><Check size={15} /> Enviado</> : <><MessageCircle size={15} /> Lembrar</>}</a>} />; })}</div></>}
      {baixa.length > 0 && <><h2>Já aconteceram?</h2><div className="card">{baixa.map(b => <Item key={b.id} b={b} embaixo acoes={<>
        <button className="mini ok" onClick={() => setConcluir(b)}><Check size={15} /> Feito</button>
        <button className="mini" onClick={() => mudar(b, 'faltou')}><UserX size={15} /> Faltou</button>
        <button className="mini" onClick={() => mudar(b, 'cancelado', null, true)}>Desmarcou</button></>} />)}</div></>}

      {vista === 'lista' ? (Object.keys(porDia).length ? Object.entries(porDia).map(([dd, bs]) => <div key={dd}><TituloDia dd={dd} bs={bs} />
        <div className="card">{bs.map(b => <Item key={b.id} b={b} acoes={<AcoesDia b={b} dd={dd} />} />)}</div></div>)
        : !pedidos.length && <div className="card"><Vazio icone={Clock} titulo="Agenda vazia" texto="Toque no + para agendar ou espere alguém marcar pelo site." /></div>)
      : <>
        <Calendario mes={mes} setMes={setMes} dia={dia} setDia={setDia} porDia={mesPorDia} folgas={folgas} />
        <TituloDia dd={dia} bs={(mesPorDia[dia] || []).filter(b => b.status === 'confirmado')} />
        <div className="card">{(mesPorDia[dia] || []).length ? mesPorDia[dia].map(b => <Item key={b.id} b={b} acoes={b.status === 'concluido' ? <span className="fis-st" style={{ color: 'var(--ok)' }}>Feito</span> : b.status === 'faltou' ? <span className="fis-st neg">Faltou</span> : b.status === 'pendente' ? <span className="fis-st sol-t">Pedido</span> : <AcoesDia b={b} dd={dia} />} />)
          : <Vazio icone={CalendarDays} titulo={folgas.has(dia) ? 'Dia de folga' : 'Nada marcado'} texto={folgas.has(dia) ? 'O site não oferece este dia.' : 'Agende um atendimento ou marque folga.'} />}
          <div className="fis-pac-acts" style={{ marginTop: 10 }}>
            {dia >= h && <button className="mini ok" onClick={() => setNovo({ dia })}><Plus size={15} /> Agendar neste dia</button>}
            {dia >= h && <button className="mini" onClick={() => folga(dia, folgas.has(dia))}><CalendarOff size={15} /> {folgas.has(dia) ? 'Tirar folga' : 'Marcar folga'}</button>}
          </div></div>
      </>}
      <details className="fis-folgas"><summary>Folgas marcadas ({d.folgas.length})</summary><Folgas d={d} recarregar={tudo} /></details>
    </>}

    {aba === 'clientes' && <Clientes abrir={setCliente} nova={() => setNovo({})} versao={versao} />}
    {aba === 'pacotes' && <Pacotes d={d} svc={svc} recarregar={tudo} agendar={p => setNovo({ pacote: p })} renovar={p => setNovo({ cliente: { name: p.name, phone: p.phone, address: p.address }, servico: p.service, plano: p.sessions, preco: p.price })} />}
    {aba === 'fin' && <Financeiro svc={svc} abrirAjustes={() => setAjustes(true)} versao={versao} />}

    {aba !== 'fin' && <button className="fab fab-fis" onClick={() => setNovo({ dia: vista === 'cal' && dia >= h ? dia : null })} aria-label="Novo agendamento"><Plus size={30} /></button>}
    <Sheet aberto={!!novo} fechar={() => setNovo(null)} titulo={novo?.pacote ? 'Agendar sessões do pacote' : 'Novo agendamento'}>{novo && <NovoAgendamento servicos={d.servicos} precos={d.precos} pacote={novo.pacote} dia={novo.dia} cliente={novo.cliente} servico={novo.servico} plano={novo.plano} preco={novo.preco} fechar={() => setNovo(null)} pronto={tudo} />}</Sheet>
    <Sheet aberto={!!at} fechar={() => setAt(null)} titulo={at?.name || 'Atendimento'}>{at && <Atendimento key={at.id} b={at} svc={svc(at.service)} servicos={d.servicos} h={h} mudar={mudar} recarregar={tudo} verCliente={b => { setAt(null); setCliente(b); }} fechar={() => setAt(null)} />}</Sheet>
    <Sheet aberto={!!concluir} fechar={() => setConcluir(null)} titulo={concluir ? `Concluir: ${primeiro(concluir.name)} às ${concluir.slot.slice(11)}` : ''}>{concluir && <Concluir key={concluir.id} b={concluir} svc={svc(concluir.service)} fechar={() => setConcluir(null)} pronto={tudo} />}</Sheet>
    <Sheet aberto={!!cliente} fechar={() => setCliente(null)} titulo={cliente?.name || 'Cliente'}>{cliente && <FichaCliente key={cliente.key || cliente.phone} c={cliente} svc={svc} mudou={tudo} fechar={() => setCliente(null)} agendar={c => { setCliente(null); setNovo({ cliente: c }); }} abrirAt={b => { setCliente(null); setAt(b); }} />}</Sheet>
    {sheetAjustes}
  </>;
}

// Filtros rápidos da lista de clientes: aniversário nos próximos 30 dias, sumidas há 30+ dias, com saldo em aberto
const proxAniv = (c, h) => { const a = aniversario(c.birthday, h); return a && a.dias <= 30 ? a : null; };
const sumida = c => !c.nextSlot && !c.packagesActive && c.daysSince != null && c.daysSince >= 30;
const FILTROS = [['todas', 'Todas', () => true], ['aniv', 'Aniversários', (c, h) => !!proxAniv(c, h)], ['sumidas', 'Sumidas', sumida], ['devendo', 'Com saldo', c => c.toReceive > 0]];

function Clientes({ abrir, nova, versao }) {
  const [q, setQ] = useState(''); const [lista, setLista] = useState(null); const [filtro, setFiltro] = useState('todas');
  useEffect(() => { const t = setTimeout(() => fisio('clients?q=' + encodeURIComponent(q)).then(r => setLista(r.clients)).catch(() => setLista([])), q ? 250 : 0); return () => clearTimeout(t); }, [q, versao]);
  const h = hoje();
  const teste = FILTROS.find(x => x[0] === filtro)[2];
  const vis = (lista || []).filter(c => teste(c, h));
  if (filtro === 'aniv') vis.sort((a, b) => proxAniv(a, h).dias - proxAniv(b, h).dias);
  if (filtro === 'sumidas') vis.sort((a, b) => a.daysSince - b.daysSince);
  if (filtro === 'devendo') vis.sort((a, b) => b.toReceive - a.toReceive);
  const linha = c => {
    const an = proxAniv(c, h);
    if (filtro === 'aniv' && an) return { txt: an.dias === 0 ? `Faz ${an.idade} anos hoje!` : `Faz ${an.idade} anos em ${dataBR(an.dia)}${an.dias === 1 ? ' (amanhã)' : ''}`, msg: MSG.aniversario(c.name), rot: 'Parabéns' };
    if (filtro === 'sumidas') return { txt: `Última sessão há ${c.daysSince} dias · ${c.done} feita${c.done === 1 ? '' : 's'}`, msg: MSG.saudade(c.name), rot: 'Chamar' };
    if (filtro === 'devendo') return { txt: `${brl(c.toReceive)} em aberto`, msg: MSG.cobranca(c.name, 'dos seus atendimentos', brl(c.toReceive)), rot: 'Cobrar' };
    return { txt: `${c.done} atendimento${c.done === 1 ? '' : 's'} feito${c.done === 1 ? '' : 's'}${c.missed ? ` · ${c.missed} falta${c.missed > 1 ? 's' : ''}` : ''}${c.nextSlot ? ` · próximo ${dataBR(c.nextSlot.slice(0, 10))} ${c.nextSlot.slice(11)}` : ''}${c.packagesActive ? ' · pacote ativo' : ''}` };
  };
  return <>
    <div className="card add"><div className="add-l fis-busca"><Search size={18} className="mute" /><input value={q} onChange={e => setQ(e.target.value)} placeholder="Buscar por nome, telefone ou endereço" aria-label="Buscar cliente" /></div></div>
    <div className="pills scroll">{FILTROS.map(([k, t, f]) => { const n = k === 'todas' ? 0 : (lista || []).filter(c => f(c, h)).length; return <button key={k} className={'pill' + (filtro === k ? ' on' : '')} onClick={() => setFiltro(k)}>{t}{n ? ` (${n})` : ''}</button>; })}</div>
    {filtro === 'todas' && <button className="btn grande leve" style={{ marginBottom: 12 }} onClick={nova}><Plus size={20} /> Nova cliente</button>}
    <div className="card">{lista == null ? <p className="mute" style={{ margin: 8 }}>Carregando…</p> : vis.length ? vis.map(c => { const l = linha(c), an = proxAniv(c, h); return <div key={c.key} className="row">
      <button className="grow txt fis-cli" onClick={() => abrir(c)}>
        <span className="av" style={{ width: 38, height: 38, background: 'var(--fis)', fontSize: 17 }}>{(c.name || '?')[0].toUpperCase()}</span>
        <span className="grow"><b className="t">{c.name}{an && an.dias <= 7 && <Cake size={15} color="var(--fis)" style={{ marginLeft: 6, verticalAlign: -2 }} aria-label="Aniversário chegando" />}</b><small className="mute">{l.txt}</small></span>
      </button>
      {l.msg ? <a className="mini ok" href={wa(c.phone, l.msg)} target="_blank" rel="noopener"><MessageCircle size={15} /> {l.rot}</a>
        : c.toReceive > 0 ? <span className="val sol-t">{brlCurto(c.toReceive)}</span> : <ChevronRight size={18} className="mute" />}</div>; })
      : <Vazio icone={Users} titulo={q ? 'Ninguém encontrado' : filtro === 'aniv' ? 'Nenhum aniversário nos próximos 30 dias' : filtro === 'sumidas' ? 'Ninguém sumido' : filtro === 'devendo' ? 'Ninguém com saldo em aberto' : 'Sem clientes ainda'}
        texto={q ? 'Tente outro nome ou telefone.' : filtro === 'aniv' ? 'A data de nascimento entra pela anamnese da cliente.' : filtro === 'sumidas' ? 'Aparece aqui quem não vem há mais de 30 dias e não tem nada marcado.' : filtro === 'devendo' ? 'Tudo recebido.' : 'Toque em Nova cliente ou espere alguém marcar pelo site.'} />}</div>
  </>;
}

function FichaCliente({ c, svc, agendar, mudou, fechar, abrirAt }) {
  const { avisar } = useApp();
  const [d, setD] = useState(null); const [editar, setEditar] = useState(false); const [nota, setNota] = useState(null); const [conf, setConf] = useState(false); const [anam, setAnam] = useState(false);
  const [key, setKey] = useState(c.key || String(c.phone || '').replace(/\D/g, '').slice(-11));
  const carregar = useCallback(() => fisio('clients/' + key).then(r => { setD(r); setNota(n => n ?? r.notes ?? ''); }).catch(() => setD({ erro: true })), [key]);
  useEffect(() => { carregar(); }, [carregar]);
  const cli = d?.client || c;
  const salvar = async v => { try { const r = await fisio('clients/' + key, { method: 'PATCH', body: { name: v.name, phone: v.phone, address: v.address } }); setEditar(false); avisar('Dados atualizados em todos os atendimentos.'); setKey(r.key); mudou(); } catch (e) { avisar(e.message); } };
  const salvarNota = async () => { try { await fisio('clients/' + key, { method: 'PATCH', body: { notes: nota } }); avisar('Anotações salvas.'); } catch (e) { avisar(e.message); } };
  const excluir = async () => { try { const r = await fisio('clients/' + key, { method: 'DELETE' }); avisar(`Cliente excluída (${r.bookings} atendimento${r.bookings === 1 ? '' : 's'}).`); mudou(); fechar(); } catch (e) { avisar(e.message); } };
  const salvarAnam = async a => { try { await fisio('clients/' + key, { method: 'PATCH', body: { anamnese: a } }); avisar('Anamnese salva.'); setAnam(false); carregar(); mudou(); } catch (e) { avisar(e.message); } };
  if (anam) return <Anamnese inicial={d?.anamnese} salvar={salvarAnam} voltar={() => setAnam(false)} />;
  const h = hoje();
  const proximas = (d?.bookings || []).filter(b => (b.status === 'confirmado' || b.status === 'pendente') && b.slot.slice(0, 10) >= h).sort((a, b) => a.slot.localeCompare(b.slot));
  const an = aniversario(d?.anamnese?.nascimento, h);
  const dc = d?.client;
  if (editar) return <Formulario campos={[{ k: 'name', label: 'Nome', req: true }, { k: 'phone', label: 'WhatsApp', req: true }, { k: 'address', label: 'Endereço' }]} inicial={{ name: cli.name, phone: cli.phone, address: cli.address, id: 1 }} salvar={salvar} />;
  return <div className="form">
    <div className="fis-ficha">
      <a className="btn btn-fis" href={wa(cli.phone)} target="_blank" rel="noopener"><MessageCircle size={18} /> WhatsApp</a>
      <button type="button" className="btn leve" onClick={() => agendar(cli)}><Plus size={18} /> Agendar</button>
      <button type="button" className="btn leve" onClick={() => setEditar(true)} aria-label="Editar dados"><Pencil size={18} /></button>
    </div>
    <p className="mute" style={{ margin: 0 }}>{fone(cli.phone)}{cli.address ? <> · <a href={waze(cli.address)} target="_blank" rel="noopener">{cli.address}</a></> : ''}{an ? ` · ${an.dias === 0 ? an.idade : an.idade - 1} anos` : ''}</p>
    {an && an.dias <= 7 && <a className="fis-alerta" href={wa(cli.phone, MSG.aniversario(cli.name))} target="_blank" rel="noopener"><Cake size={20} /> <span className="grow">{an.dias === 0 ? `Faz ${an.idade} anos hoje!` : `Faz ${an.idade} anos ${an.dias === 1 ? 'amanhã' : `em ${dataBR(an.dia)}`}`}</span><b>Mandar parabéns</b></a>}
    {dc && sumida(dc) && <a className="fis-alerta" href={wa(cli.phone, MSG.saudade(cli.name))} target="_blank" rel="noopener"><CalendarPlus size={20} /> <span className="grow">Não vem há {dc.daysSince} dias e não tem nada marcado</span><b>Chamar de volta</b></a>}
    {dc && <div className="indicadores dois">
      <div className="ind"><span>Atendimentos</span><b>{dc.done}</b><small>{dc.upcoming} marcado{dc.upcoming === 1 ? '' : 's'}{dc.missed ? ` · ${dc.missed} falta${dc.missed > 1 ? 's' : ''}` : ''}</small></div>
      <div className="ind"><span>Já pagou</span><b>{brlCurto(dc.paidTotal)}</b><small className={dc.toReceive ? 'sol-t' : ''}>{dc.toReceive ? `${brl(dc.toReceive)} a receber` : 'nada em aberto'}</small></div>
    </div>}
    {d && !d.erro && <ResumoAnamnese a={d.anamnese} abrir={() => setAnam(true)} />}
    {proximas.length > 0 && <a className="btn leve grande" href={wa(cli.phone, MSG.proximas(cli.name, proximas, svc))} target="_blank" rel="noopener"><MessageCircle size={18} /> Enviar próximas sessões ({proximas.length})</a>}
    {nota !== null && <div className="campo"><label htmlFor="c_nota">Anotações (só a Gabi vê)</label><textarea id="c_nota" value={nota} placeholder="Cuidados, preferências, portaria, quem recebe…" onChange={e => setNota(e.target.value)} onBlur={() => nota !== (d?.notes ?? '') && salvarNota()} /></div>}
    {d?.packages?.length > 0 && <><b>Pacotes</b>{d.packages.map(p => <div key={p.id} className="fis-pac-mini"><span className="meta-r"><span>{svc(p.service)} · {p.used ?? p.done}/{p.sessions} sessões · {p.status === 'ativo' ? (p.expired ? 'vencido' : 'ativo') : STATUS[p.status]?.[0] || p.status}</span>
      <span className={'fis-pago' + (p.paid ? ' ok' : '')}>{p.paid ? <><Check size={12} /> Pago</> : p.price == null ? 'sem valor' : `falta ${brlCurto(p.balance)}`}</span></span><Barra p={p.progress} cor="var(--fis)" /></div>)}</>}
    <b>Histórico e evolução</b>
    {!d ? <p className="mute">Carregando…</p> : d.erro ? <p className="mute">Não consegui carregar o histórico.</p>
      : <div>{d.bookings.map(b => <button type="button" key={b.id} className="row txt fis-hist-r" onClick={() => abrirAt(b)}><span className="grow"><span className="t">{dataBR(b.slot.slice(0, 10), { day: 'numeric', month: 'short', year: '2-digit' })} · {b.slot.slice(11)}</span><small className="mute">{svc(b.service)}{b.notes ? ` · “${b.notes}”` : ''}{b.pain_before != null || b.pain_after != null ? ` · dor ${b.pain_before ?? '–'}→${b.pain_after ?? '–'}` : ''}</small>
        {b.evolution && <small className="fis-evo-s">{b.evolution.length > 140 ? b.evolution.slice(0, 140) + '…' : b.evolution}</small>}</span>
        <span className="fis-st" style={{ color: STATUS[b.status]?.[1] }}>{STATUS[b.status]?.[0]}</span></button>)}</div>}
    <div className="acts"><button type="button" className="btn del" onClick={() => conf ? excluir() : setConf(true)}><Trash2 size={18} /> {conf ? 'Confirmar: apagar cliente, histórico e pagamentos' : 'Excluir cliente'}</button></div>
  </div>;
}

const faltamDe = p => p.unscheduled ?? Math.max(0, p.sessions - p.done - p.scheduled);
const restam = p => p.remaining ?? p.sessions - p.done;
const paraRenovar = p => (p.status === 'ativo' && (restam(p) <= 2 || p.daysLeft <= 7 || p.expired)) || (p.status === 'concluido' && p.end_day >= somaDias(hoje(), -30));
const ChipPago = ({ p, onClick }) => <button type="button" className={'fis-pago' + (p.paid ? ' ok' : '')} onClick={onClick}>{p.paid ? <><Check size={12} /> Pago</> : p.price == null ? 'Sem valor' : p.paidAmount > 0 ? `${brlCurto(p.paidAmount)} de ${brlCurto(p.price)}` : `${brlCurto(p.price)} a receber`}</button>;

function Pacotes({ d, svc, recarregar, agendar, renovar }) {
  const { avisar } = useApp();
  const h = hoje();
  // Renovação usa o preço atual da tabela (pacote com o mesmo número de sessões); sem tabela, o valor do pacote atual
  const precoRenovar = p => precoRenovacao(p.service, p.sessions, p.price);
  const [filtro, setFiltro] = useState('geral'); const [preco, setPreco] = useState(null); const [pag, setPag] = useState(null);
  const lista = useMemo(() => d.pacotes.filter(p => filtro === 'abertos' ? ['ativo', 'pendente'].includes(p.status) : filtro === 'renovar' ? paraRenovar(p) : filtro === 'receber' ? !p.paid && ['ativo', 'concluido'].includes(p.status) : ['concluido', 'cancelado', 'recusado'].includes(p.status)), [d, filtro]);
  const nRenovar = d.pacotes.filter(paraRenovar).length, nReceber = d.pacotes.filter(p => !p.paid && ['ativo', 'concluido'].includes(p.status)).length;
  const patch = async (p, body, msg) => { try { await fisio('packages/' + p.id, { method: 'PATCH', body }); avisar(msg); recarregar(); } catch (e) { avisar(e.message); } };
  const [ed, setEd] = useState(null); const [conf, setConf] = useState(false);
  const excluir = async p => { try { await fisio('packages/' + p.id, { method: 'DELETE' }); avisar('Pacote excluído com as sessões dele.'); setEd(null); recarregar(); } catch (e) { avisar(e.message); } };
  const receber = p => p.price == null ? setPreco(p) : setPag({ tipo: 'pacote', id: p.id, name: p.name, phone: p.phone, price: p.price, sessions: p.sessions });
  return <>
    <div className="pills scroll">{[['geral', 'Visão geral'], ['abertos', 'Em andamento'], ['renovar', `Renovar${nRenovar ? ` (${nRenovar})` : ''}`], ['receber', `A receber${nReceber ? ` (${nReceber})` : ''}`], ['encerrados', 'Encerrados']].map(([k, t]) => <button key={k} className={'pill' + (filtro === k ? ' on' : '')} onClick={() => setFiltro(k)}>{t}</button>)}</div>
    {filtro === 'geral' ? <DashPacotes d={d} svc={svc} ir={setFiltro} receber={receber} /> : lista.length ? lista.map(p => { const faltam = faltamDe(p), venceu = p.status === 'ativo' && p.expired && restam(p) > 0; return <div key={p.id} className="card fis-pac">
      <div className="fis-pac-top"><span className="grow"><b className="t">{p.name}</b><small className="mute">{svc(p.service)} · {dataBR(p.start_day)} a {dataBR(p.end_day)}</small></span>
        <span className="fis-st" style={{ color: venceu ? 'var(--erro)' : p.status === 'ativo' ? 'var(--fis)' : STATUS[p.status]?.[1] }}>{venceu ? 'Venceu' : p.status === 'ativo' ? 'Ativo' : p.status === 'concluido' ? 'Concluído' : STATUS[p.status]?.[0]}</span></div>
      <Barra p={p.progress} cor="var(--fis)" />
      <small className="mute">{p.done} de {p.sessions} feitas{p.missed ? ` · ${p.missed} falta${p.missed > 1 ? 's' : ''}` : ''} · {p.scheduled} marcada{p.scheduled === 1 ? '' : 's'}{faltam > 0 && ['ativo', 'pendente'].includes(p.status) ? ` · ${faltam} sem data` : ''}{p.status === 'ativo' && !venceu ? ` · ${p.daysLeft} dia${p.daysLeft === 1 ? '' : 's'} restante${p.daysLeft === 1 ? '' : 's'}` : ''}</small>
      {venceu && <p className="fis-aviso" style={{ margin: 0 }}>O prazo acabou em {dataBR(p.end_day)} e ainda sobram {restam(p)} sessões.</p>}
      {p.sessionsList?.length > 0 && <div className="fis-sessoes">{p.sessionsList.map(s => <span key={s.id} className={'chip-s st-' + s.status} title={STATUS[s.status]?.[0]}>{dataBR(s.slot.slice(0, 10), { day: '2-digit', month: '2-digit' })} {s.slot.slice(11)}</span>)}</div>}
      <div className="fis-pac-acts">
        {faltam > 0 && ['ativo', 'pendente'].includes(p.status) && <button className="mini ok" onClick={() => agendar(p)}><CalendarDays size={15} /> Agendar {faltam === 1 ? 'a última sessão' : `${faltam} sessões`}</button>}
        {venceu && <button className="mini ok" onClick={() => patch(p, { endDay: somaDias(h > p.end_day ? h : p.end_day, 15) }, 'Prazo estendido por 15 dias.')}>+15 dias de prazo</button>}
        {['ativo', 'concluido'].includes(p.status) && (p.paid ? <button className="mini ok" onClick={() => receber(p)}><Check size={15} /> Pago</button>
          : <button className="mini ok" onClick={() => receber(p)}><Wallet size={15} /> {p.price == null ? 'Definir valor' : `Receber ${brlCurto(p.balance)}`}</button>)}
        {p.price != null && <button className="mini" onClick={() => setPreco(p)}>{brl(p.price)}</button>}
        {!p.paid && p.balance > 0 && ['ativo', 'concluido'].includes(p.status) && <a className="mini" href={wa(p.phone, MSG.cobranca(p.name, oquePacote(p), brl(p.balance), { pago: p.paidAmount > 0 ? brl(p.paidAmount) : null, total: p.price != null ? brl(p.price) : null }))} target="_blank" rel="noopener">Cobrar</a>}
        {p.status === 'pendente' && <><button className="mini ok" onClick={() => patch(p, { status: 'ativo' }, 'Pacote aceito!')}><Check size={15} /> Aceitar</button><button className="mini" onClick={() => patch(p, { status: 'recusado' }, 'Pacote recusado.')}>Recusar</button></>}
        {p.scheduled > 0 && <a className="mini" href={wa(p.phone, MSG.calendario(p, p.sessionsList, svc(p.service)))} target="_blank" rel="noopener"><MessageCircle size={15} /> Enviar datas</a>}
        {paraRenovar(p) && <><a className="mini ok" href={wa(p.phone, MSG.renovacao(p, svc(p.service), precoRenovar(p) != null ? brl(precoRenovar(p)) : ''))} target="_blank" rel="noopener"><MessageCircle size={15} /> Oferecer renovação</a>
          <button className="mini" onClick={() => renovar(p)}><Plus size={15} /> Agendar renovação</button></>}
        <a className="mini" href={wa(p.phone)} target="_blank" rel="noopener" aria-label="WhatsApp"><MessageCircle size={15} /></a>
        <button className="mini" onClick={() => { setConf(false); setEd(p); }} aria-label="Editar pacote"><Pencil size={15} /></button>
      </div>
    </div>; }) : <div className="card"><Vazio icone={Package} titulo="Nada por aqui" texto={filtro === 'receber' ? 'Nenhum pacote esperando pagamento.' : filtro === 'renovar' ? 'Nenhum pacote perto do fim.' : 'Crie um pacote pelo + ou espere alguém contratar pelo site.'} /></div>}
    <Sheet aberto={!!ed} fechar={() => setEd(null)} titulo="Editar pacote">{ed && <>
      <Formulario campos={[{ k: 'sessions', label: 'Quantidade de sessões', tipo: 'number', req: true }, { k: 'service', label: 'Atendimento', tipo: 'select', opts: Object.entries(d.servicos) }, { k: 'end_day', label: 'Vale até', tipo: 'date', req: true }, { k: 'price', label: 'Valor total (R$)', tipo: 'money' }]}
        inicial={{ ...ed, id: ed.id }} salvar={v => { const p = ed; setEd(null); patch(p, { sessions: v.sessions, service: v.service, endDay: v.end_day, price: v.price || null }, 'Pacote atualizado.'); }} />
      <div className="acts"><button type="button" className="btn del" onClick={() => conf ? excluir(ed) : setConf(true)}><Trash2 size={18} /> {conf ? 'Confirmar: apagar pacote, sessões e pagamentos' : 'Excluir pacote'}</button></div>
    </>}</Sheet>
    <Sheet aberto={!!preco} fechar={() => setPreco(null)} titulo="Valor do pacote">{preco && <Formulario campos={[{ k: 'price', label: `Valor total (${preco.sessions} sessões)`, tipo: 'money', req: true }]} inicial={{ price: preco.price, id: preco.id }}
      salvar={v => { const p = preco; setPreco(null); patch(p, { price: v.price }, 'Valor salvo.'); }} />}</Sheet>
    <Sheet aberto={!!pag} fechar={() => setPag(null)} titulo={pag ? `Pagamento de ${primeiro(pag.name)}` : ''}>{pag && <Pagamento alvo={pag} fechar={() => setPag(null)} pronto={recarregar} />}</Sheet>
  </>;
}

// Visão geral dos pacotes: números do momento, sessões das próximas semanas e cada pacote ativo
function DashPacotes({ d, svc, ir, receber }) {
  const h = hoje();
  const ativos = d.pacotes.filter(p => p.status === 'ativo').sort((a, b) => a.end_day.localeCompare(b.end_day));
  const pend = d.pacotes.filter(p => p.status === 'pendente');
  const restantes = ativos.reduce((t, p) => t + restam(p), 0), semData = ativos.reduce((t, p) => t + faltamDe(p), 0);
  const aReceber = d.pacotes.filter(p => !p.paid && ['ativo', 'concluido'].includes(p.status));
  const totalReceber = aReceber.reduce((t, p) => t + (p.balance ?? 0), 0), fim7 = ativos.filter(p => p.daysLeft <= 7 && !p.expired).length, renovar = d.pacotes.filter(paraRenovar).length;
  const vencidos = ativos.filter(p => p.expired && restam(p) > 0).length;
  const semanas = Array.from({ length: 4 }, (_, i) => { const ini = somaDias(h, i * 7), fim = somaDias(h, i * 7 + 6);
    return { ini, fim, n: ativos.reduce((t, p) => t + (p.sessionsList || []).filter(x => x.status === 'confirmado' && x.slot.slice(0, 10) >= ini && x.slot.slice(0, 10) <= fim).length, 0) }; });
  const maxS = Math.max(1, ...semanas.map(x => x.n));
  const proxima = p => (p.sessionsList || []).filter(x => x.status === 'confirmado' && x.slot.slice(0, 10) >= h).sort((a, b) => a.slot.localeCompare(b.slot))[0];
  return <>
    <div className="indicadores">
      <div className="ind ind-fis"><span>Pacotes ativos</span><b>{ativos.length}</b><small>{restantes} sessões por fazer{semData ? ` · ${semData} ainda sem data` : ' · todas com data'}{pend.length ? ` · ${pend.length} esperando aceite` : ''}</small></div>
      <button className="ind" onClick={() => ir('receber')}><span>A receber</span><b className={totalReceber ? 'sol-t' : ''}>{brlCurto(totalReceber)}</b><small>{aReceber.length} pacote{aReceber.length === 1 ? '' : 's'} sem pagamento completo</small></button>
      <button className="ind" onClick={() => ir('renovar')}><span>Para renovar</span><b>{renovar}</b><small>{vencidos ? `${vencidos} vencido${vencidos > 1 ? 's' : ''} · ` : ''}{fim7} terminando em 7 dias</small></button>
    </div>
    <h2>Sessões de pacote nas próximas semanas</h2>
    <div className="card fis-semanas" role="img" aria-label={semanas.map(x => `${dataBR(x.ini)} a ${dataBR(x.fim)}: ${x.n} sessões`).join('; ')}>
      {semanas.map((x, i) => <div key={x.ini} className="fis-sem" title={`${dataBR(x.ini)} a ${dataBR(x.fim)}: ${x.n} sessão(ões)`}>
        <b>{x.n}</b><span className="fis-sem-b"><i style={{ height: `${x.n / maxS * 100}%` }} /></span><small>{i === 0 ? 'Esta semana' : dataBR(x.ini, { day: '2-digit', month: '2-digit' })}</small></div>)}
    </div>
    <h2>Pacotes ativos</h2>
    {ativos.length ? <div className="card">{ativos.map(p => { const px = proxima(p), faltam = faltamDe(p), venceu = p.expired && restam(p) > 0; return <div key={p.id} className="row fis-dash-row">
      <span className="grow">
        <span className="meta-r"><b className="t">{p.name}</b><ChipPago p={p} onClick={() => receber(p)} /></span>
        <small className="mute">{svc(p.service)}</small>
        <span className="fis-dash-bar"><Barra p={p.progress} cor="var(--fis)" /><small><b>{p.used ?? p.done}/{p.sessions}</b> {p.missed ? `(${p.missed} falta${p.missed > 1 ? 's' : ''})` : 'feitas'}</small></span>
        <small className={venceu ? 'neg' : p.daysLeft <= 7 ? 'sol-t' : 'mute'}>{px ? `Próxima: ${dataBR(px.slot.slice(0, 10), { weekday: 'short', day: 'numeric', month: 'short' })} ${px.slot.slice(11)}` : 'Sem próxima sessão marcada'} · {venceu ? `venceu em ${dataBR(p.end_day)}` : p.daysLeft ? `termina em ${p.daysLeft} dia${p.daysLeft === 1 ? '' : 's'}` : 'termina hoje'}{faltam > 0 ? ` · ${faltam} sem data` : ''}</small>
      </span></div>; })}</div>
      : <div className="card"><Vazio icone={Package} titulo="Nenhum pacote ativo" texto="Crie um pacote pelo + na aba Agenda." /></div>}
    <p className="mute" style={{ fontSize: 13, margin: '0 4px 12px' }}>Toque em "Em andamento" para agendar sessões, editar ou cobrar cada pacote. Toque no valor para registrar um pagamento.</p>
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
    <button className="btn grande leve" onClick={() => setNova(true)}><Plus size={20} /> Marcar folga</button>
    <Sheet aberto={nova} fechar={() => setNova(false)} titulo="Marcar folga">{nova && <Formulario campos={[{ k: 'day', label: 'Dia', tipo: 'date', req: true }, { k: 'reason', label: 'Motivo (opcional)', ph: 'Ex.: feriado, viagem' }]} inicial={{ day: hoje() }} salvar={add} textoSalvar="Marcar" />}</Sheet>
  </>;
}
