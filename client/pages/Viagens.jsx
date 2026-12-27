import { useEffect, useState } from 'react';
import { ArrowLeft, Plus, Pencil, Luggage, Fuel, Ticket, Utensils, BedDouble, Camera, Plane, ShoppingBag, Receipt, HandCoins, CircleCheck, Lock, ChevronRight, UserPlus, Share2, X } from 'lucide-react';
import { api, useApp } from '../store.jsx';
import { Avatar, Barra, Formulario, Kpis, Sheet, Vazio } from '../ui.jsx';
import { brl, dataBR, hoje } from '../util.js';
import { arrumarDatas, CAT_VIAGEM, catViagem, gastosDa, participantes, periodo, pessoasDa, rateio, sugestoesViagem } from './viagem-util.js';

const ICO = { gasolina: Fuel, pedagio: Ticket, alimentacao: Utensils, hospedagem: BedDouble, passeios: Camera, passagem: Plane, compras: ShoppingBag, outros: Receipt };
const F_VIAGEM = [{ k: 'nome', label: 'Para onde', req: true, ph: 'Ex.: Ouro Preto' }, { k: 'inicio', label: 'Ida', tipo: 'date' }, { k: 'fim', label: 'Volta', tipo: 'date' }];
const abrir = v => { location.hash = '#/viagens/' + v.id; };

// Abre o rateio de um compromisso ou objetivo; cria a viagem se ainda não existir
export function useRateio() {
  const { t, criar } = useApp();
  const de = (campo, id) => t.viagens.find(v => v[campo] === id);
  const abrirOuCriar = async (campo, item, dados) => { const v = de(campo, item.id) || await criar('viagens', { ...dados, [campo]: item.id }); if (v?.id) abrir(v); };
  return { de, abrirOuCriar };
}

export default function Viagens() {
  const { t, perfil, criar } = useApp();
  const ler = () => Number(location.hash.split('/')[2]) || null;
  const [sel, setSel] = useState(ler);
  const [form, setForm] = useState(null);
  useEffect(() => { const f = () => setSel(ler()); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  const atual = t.viagens.find(v => v.id === sel);
  if (atual) return <DetalheViagem key={atual.id} v={atual} />;

  const lista = [...t.viagens].sort((a, b) => (b.inicio || '9999').localeCompare(a.inicio || '9999')), sug = sugestoesViagem(t);
  const nova = async d => { setForm(null); const v = await criar('viagens', arrumarDatas(d)); if (v?.id) abrir(v); };
  return <>
    <header className="topo"><div><a href="#/mais" className="voltar"><ArrowLeft size={18} /> Mais</a><h1>Viagens</h1></div></header>
    {lista.map(v => { const gs = gastosDa(t, v), ps = pessoasDa(t, v, perfil.membros), nome = id => ps.find(p => p.id === id)?.nome, r = rateio(gs, ps), a = r.acertos[0];
      return <a key={v.id} href={'#/viagens/' + v.id} className="card obj" style={{ '--c': 'var(--via)' }}>
        <div className="obj-top"><span className="obj-cat">{periodo(v) || 'Sem data'}</span><ChevronRight size={18} className="mute" /></div>
        <b className="obj-n">{v.nome}</b>
        <small className="mute">{!gs.length ? 'Nenhum gasto anotado ainda' : `${brl(r.total)} no total`}</small>
        {v.fechada_em && <span className="obj-prox">{!a ? 'Tudo certo, ninguém deve nada' : r.acertos.length > 1 ? `Faltam ${r.acertos.length} acertos` : <>{nome(a.de)} passa <b>{brl(a.valor)}</b> para {nome(a.para)}</>}</span>}
      </a>; })}
    {!lista.length && <div className="card"><Vazio icone={Luggage} titulo="Nenhuma viagem ainda" texto="Crie a viagem e anotem gasolina, pedágio, comida… No fim, fechem a conta e o app mostra quanto cada um passa." /></div>}
    {sug.length > 0 && <><h2>Já estão no app</h2><p className="mute dica">Toque para abrir os gastos da viagem.</p>
      <div className="sugestoes">{sug.map(s => <button key={s.nome} className="mini" onClick={() => setForm(s)}><Plus size={14} /> {s.nome}</button>)}</div></>}
    <button className="fab fab-via" onClick={() => setForm({})} aria-label="Nova viagem"><Plus size={30} /></button>
    <Sheet aberto={!!form} fechar={() => setForm(null)} titulo="Nova viagem">
      {form && <Formulario campos={F_VIAGEM} inicial={form} salvar={nova} textoSalvar="Criar viagem" />}
    </Sheet>
  </>;
}

// Também é a tela de quem abre pelo link (convidado = chave da pessoa): lança e corrige só os próprios gastos
export function DetalheViagem({ v, convidado, trocar }) {
  const { t, perfil, criar, editar, remover, avisar } = useApp();
  const [form, setForm] = useState(null); // {tipo:'viagem'|'gasto'|'acerto'|'verAcerto'|'pessoas', item}
  const fechar = () => setForm(null);
  const ms = pessoasDa(t, v, perfil.membros), eu = convidado || String(perfil.user.id), gs = gastosDa(t, v), membro = id => ms.find(m => m.id === id), r = rateio(gs, ms);
  const lista = [...gs].sort((a, b) => (b.data || '').localeCompare(a.data || '') || b.id - a.id);
  const nomeDe = id => id === eu ? 'Você' : membro(id)?.nome || 'Alguém';
  const familia = perfil.membros.length, juntos = familia !== 2 ? 'Família' : ms.length > 2 ? ms.slice(0, 2).map(m => m.nome).join(' e ') : 'Os dois';

  const fechada = !!v.fechada_em;
  const fecharConta = () => { editar('viagens', v.id, { fechada_em: hoje() }); avisar('Conta fechada.', () => editar('viagens', v.id, { fechada_em: null })); scrollTo(0, 0); };
  const reabrir = () => { editar('viagens', v.id, { fechada_em: null }); avisar('Conta reaberta. Já dá para lançar gastos.'); };
  // Com a conta fechada só dá para mexer nos acertos
  const tocar = (g, ids) => {
    if (convidado && !g.meu) return avisar(g.acerto ? 'Acerto anotado por quem organizou a viagem.' : 'Só quem lançou esse gasto pode mudar.');
    if (fechada && !g.acerto) return avisar(convidado ? 'A conta já foi fechada.' : 'A conta está fechada. Toque em Reabrir para mudar os gastos.');
    setForm({ tipo: g.acerto ? 'verAcerto' : 'gasto', item: { ...g, divide_com: ids.join(','), financas: !!t.lancamentos.find(l => l.id === g.lancamento_id) } });
  };

  const F_GASTO = [{ k: 'valor', label: 'Quanto foi (R$)', tipo: 'money', req: true, ph: '0,00' },
    { k: 'categoria', label: 'Com o quê', tipo: 'select', opts: CAT_VIAGEM.map(c => [c.id, c.nome]) },
    { k: 'pago_por', label: 'Quem pagou', tipo: 'select', opts: [...ms.map(m => [m.id, m.nome]), ...(!convidado && familia > 1 ? [[null, juntos]] : [])] },
    ...(ms.length > 1 ? [{ k: 'divide_com', label: 'Dividir entre', tipo: 'multi', opts: ms.map(m => [m.id, m.nome]) }] : []),
    { k: 'descricao', label: 'Detalhe', ph: 'Opcional. Ex.: almoço no centro' }, { k: 'data', label: 'Dia', tipo: 'date', req: true },
    ...(convidado ? [] : [{ k: 'financas', label: 'Lançar também em Finanças', tipo: 'bool' }])];

  // O lançamento em Finanças acompanha o gasto: muda junto e sai junto
  const lancamento = d => ({ tipo: 'despesa', descricao: `${d.descricao || catViagem(d.categoria).nome} (${v.nome})`.slice(0, 255), valor: d.valor, categoria: catViagem(d.categoria).fin, data: d.data, user_id: /^\d+$/.test(d.pago_por || '') ? Number(d.pago_por) : null });
  const salvarGasto = async f => {
    if (!(f.valor > 0)) return avisar('Coloque um valor maior que zero.');
    const item = form.item, lanc = item.lancamento_id && t.lancamentos.find(l => l.id === item.lancamento_id);
    fechar();
    const ids = participantes(f, ms);
    const d = { viagem_id: v.id, valor: f.valor, categoria: f.categoria, pago_por: f.pago_por ?? null, descricao: f.descricao || null, data: f.data,
      divide_com: ids.length === ms.length ? null : ids.join(','), acerto: false, ...(convidado ? { anotado_por: eu } : { lancamento_id: lanc ? lanc.id : null }) };
    if (f.financas) { if (lanc) editar('lancamentos', lanc.id, lancamento(d)); else d.lancamento_id = (await criar('lancamentos', lancamento(d)))?.id ?? null; }
    else if (lanc) { remover('lancamentos', lanc, true); d.lancamento_id = null; }
    if (item.id) editar('viagem_gastos', item.id, d); else if (await criar('viagem_gastos', d)) avisar('Gasto anotado.');
  };
  // Apaga avisando uma vez só; o Desfazer devolve tudo, inclusive o que estava em Finanças
  const limpo = ({ id, household_id, created_by, created_at, updated_at, ...x }) => x;
  const tirar = async g => { const lanc = g.lancamento_id && t.lancamentos.find(l => l.id === g.lancamento_id);
    await Promise.all([remover('viagem_gastos', g, true), lanc && remover('lancamentos', lanc, true)]); return { g, lanc }; };
  const devolver = async ({ g, lanc }, viagem_id, chaves = {}) => { const l = lanc && await criar('lancamentos', limpo(lanc)), k = x => chaves[x] || x;
    await criar('viagem_gastos', { ...limpo(g), viagem_id, lancamento_id: l?.id ?? null, pago_por: k(g.pago_por), anotado_por: k(g.anotado_por), divide_com: g.divide_com ? g.divide_com.split(',').map(k).join(',') : null }); };
  const apagarGasto = async g => { fechar(); const x = await tirar(g); avisar(g.acerto ? 'Acerto apagado' : 'Gasto apagado', () => devolver(x, v.id)); };
  const apagarViagem = async () => {
    fechar(); location.hash = '#/viagens';
    const amigos = t.viagem_pessoas.filter(p => p.viagem_id === v.id), xs = await Promise.all(gs.map(tirar)); await Promise.all(amigos.map(p => remover('viagem_pessoas', p, true))); await remover('viagens', v, true);
    avisar('Viagem apagada', async () => { const n = await criar('viagens', limpo(v)); if (!n?.id) return; const chaves = {};
      for (const p of amigos) { const np = await criar('viagem_pessoas', { viagem_id: n.id, nome: p.nome }); if (np?.id) chaves['c' + p.id] = 'c' + np.id; }
      for (const x of xs) await devolver(x, n.id, chaves); });
  };
  const acertar = async d => {
    const a = form.item; fechar();
    if (!(d.valor > 0)) return avisar('Coloque um valor maior que zero.');
    if (await criar('viagem_gastos', { viagem_id: v.id, valor: d.valor, pago_por: a.de, divide_com: a.para, data: d.data, descricao: null, acerto: true })) avisar('Acerto anotado.');
  };

  const linha = g => { const c = catViagem(g.categoria), I = g.acerto ? HandCoins : ICO[c.id], ids = participantes(g, ms);
    return <button key={g.id} className="row" onClick={() => tocar(g, ids)}>
      <span className="ico-b" style={{ background: g.acerto ? 'var(--ok)' : c.cor }}><I size={17} color="#fff" /></span>
      <span className="grow"><b className="t um">{g.acerto ? `${nomeDe(g.pago_por)} passou para ${ids[0] === eu ? 'você' : nomeDe(ids[0])}` : g.descricao || c.nome}</b>
        <small className="mute um">{[g.acerto ? 'Acerto' : g.pago_por ? `${nomeDe(g.pago_por)} pagou` : familia === 2 ? `${juntos} pagaram` : 'Família pagou', !g.acerto && ids.length < ms.length && `só ${ids.map(id => id === eu ? 'você' : nomeDe(id)).join(', ')}`, dataBR(g.data).replace('.', ''), g.anotado_por && g.anotado_por !== g.pago_por && g.anotado_por !== eu && `anotado por ${nomeDe(g.anotado_por)}`].filter(Boolean).join(' · ')}</small></span>
      <span className="val">{brl(g.valor)}</span></button>; };

  return <>
    <header className="topo"><div>{convidado ? <button className="voltar" onClick={trocar} style={{ border: 0, background: 'none', padding: 0 }}>Você é {membro(eu)?.nome} · trocar</button> : <a href="#/viagens" className="voltar"><ArrowLeft size={18} /> Viagens</a>}<h1>{v.nome}</h1></div>
      {!convidado && <button className="ico" onClick={() => setForm({ tipo: 'viagem', item: v })} aria-label="Editar viagem"><Pencil size={20} /></button>}</header>
    <div className="card via-hero"><span>{['Total da viagem', periodo(v)].filter(Boolean).join(' · ')}</span><b>{brl(r.total)}</b></div>
    {!convidado && <button className="card row-in via-link" onClick={() => setForm({ tipo: 'pessoas' })}><span className="membros">{ms.slice(0, 5).map(m => <Avatar key={m.id} m={m} size={32} />)}</span>
      <span className="grow"><b className="t">{ms.length > 5 ? `${ms.length} pessoas` : 'Quem vai'}</b><small className="mute um">Adicionar amigos ou mandar o link</small></span><UserPlus size={20} className="mute" /></button>}

    {fechada && <><h2 className="h2-acao">Fechamento{!convidado && <button className="mini" onClick={reabrir}>Reabrir</button>}</h2>
      <div className="card">{r.acertos.length ? r.acertos.map(a => <div key={a.de + '-' + a.para} className="row">
        <Avatar m={membro(a.de)} size={32} /><span className="grow"><b className="t um">{nomeDe(a.de)} passa {brl(a.valor)}</b><small className="mute um">para {a.para === eu ? 'você' : nomeDe(a.para)}</small></span>
        {!convidado && <button className="mini" onClick={() => setForm({ tipo: 'acerto', item: { ...a, data: hoje() } })}>Já passou</button>}</div>)
        : <div className="row"><CircleCheck size={26} color="var(--ok)" style={{ flex: 'none' }} /><b className="grow t">Tudo certo, ninguém deve nada</b></div>}</div></>}

    <h2>Gastos</h2>
    <div className="card">{lista.length ? lista.map(linha) : <Vazio icone={Receipt} titulo="Nenhum gasto ainda" texto="Toque no + a cada gasolina, pedágio ou almoço e diga quem pagou." />}</div>
    {gs.length > 0 && ms.length > 1 && <><h2>Quem pagou</h2>
      {ms.length > 2 ? <div className="card">{r.pessoas.map(p => <div key={p.id} className="row"><Avatar m={membro(p.id)} size={32} /><span className="grow"><b className="t um">{nomeDe(p.id)}</b>{fechada && <small className="mute um">Parte: {brl(p.parte)}</small>}</span><span className="val">{brl(p.pagou)}</span></div>)}</div>
        : <Kpis cor="var(--via)" itens={r.pessoas.map(p => ({ t: nomeDe(p.id), v: brl(p.pagou), s: fechada ? `Parte: ${brl(p.parte)}` : null }))} />}</>}
    {r.porCat.length > 1 && <><h2>Para onde foi</h2><div className="card">{r.porCat.map(([id, x]) => <div key={id} className="orc"><div className="orc-l"><b>{catViagem(id).nome}</b><span>{brl(x)}</span></div><Barra p={x / r.total * 100} cor={catViagem(id).cor} /></div>)}</div></>}

    {!fechada && r.total > 0 && ms.length > 1 && (convidado ? <p className="mute centro">Quanto cada um passa aparece aqui quando a conta for fechada.</p>
      : <div className="via-fechar"><button className="btn grande leve" onClick={fecharConta}><Lock size={18} /> Fechar a conta</button><p className="mute centro">No fim da viagem, o app divide tudo e mostra quanto cada um passa.</p></div>)}

    {!fechada && <button className="fab fab-via" onClick={() => setForm({ tipo: 'gasto', item: { categoria: 'gasolina', pago_por: eu, divide_com: ms.map(m => m.id).join(','), data: hoje(), financas: false } })} aria-label="Novo gasto"><Plus size={30} /></button>}
    <Sheet aberto={!!form} fechar={fechar} titulo={{ viagem: 'Editar viagem', pessoas: 'Quem vai', gasto: form?.item?.id ? 'Gasto da viagem' : 'Novo gasto', acerto: 'Anotar acerto', verAcerto: 'Acerto' }[form?.tipo] || ''}>
      {form?.tipo === 'viagem' && <Formulario campos={F_VIAGEM} inicial={v} salvar={d => { fechar(); editar('viagens', v.id, arrumarDatas({ nome: d.nome, inicio: d.inicio || null, fim: d.fim || null })); }} apagar={apagarViagem} />}
      {form?.tipo === 'pessoas' && <Pessoas v={v} ms={ms} gs={gs} />}
      {form?.tipo === 'gasto' && <Formulario campos={F_GASTO} inicial={form.item} salvar={salvarGasto} textoSalvar={form.item.id ? 'Salvar' : 'Anotar'} apagar={form.item.id ? () => apagarGasto(form.item) : null} />}
      {form?.tipo === 'acerto' && <><p className="mute">Anote quando {form.item.de === eu ? 'você' : nomeDe(form.item.de)} passar o dinheiro para {form.item.para === eu ? 'você' : nomeDe(form.item.para)}. O app não faz a transferência.</p>
        <Formulario campos={[{ k: 'valor', label: 'Valor (R$)', tipo: 'money', req: true }, { k: 'data', label: 'Dia', tipo: 'date', req: true }]} inicial={form.item} salvar={acertar} textoSalvar="Já acertamos" /></>}
      {form?.tipo === 'verAcerto' && <><p>{brl(form.item.valor)} em {dataBR(form.item.data, { day: 'numeric', month: 'long' })}.</p><div className="acts"><button className="btn del" onClick={() => apagarGasto(form.item)}>Apagar acerto</button></div></>}
    </Sheet>
  </>;
}

// Amigos da viagem e o link para eles lançarem os próprios gastos
function Pessoas({ v, ms, gs }) {
  const { t, criar, remover, avisar } = useApp();
  const [nome, setNome] = useState(''), [link, setLink] = useState(undefined), [conf, setConf] = useState(false);
  const rota = `/viagens/${v.id}/link`;
  useEffect(() => { api(rota).then(setLink).catch(() => setLink(null)); }, [rota]);
  const url = l => `${location.origin}/viagem/${l.token}`;
  const add = e => { e.preventDefault(); const n = nome.trim(); if (!n) return;
    if (ms.some(m => m.nome.toLowerCase() === n.toLowerCase())) return avisar('Já tem alguém com esse nome. Use um apelido.');
    criar('viagem_pessoas', { viagem_id: v.id, nome: n.slice(0, 40) }); setNome(''); };
  // Quem já está em algum gasto não sai, senão a conta dos outros mudaria
  const tirar = p => { const k = 'c' + p.id;
    if (gs.some(g => g.pago_por === k || String(g.divide_com || '').split(',').includes(k))) return avisar(`${p.nome} já está em algum gasto. Apague ou mude esses gastos antes.`);
    remover('viagem_pessoas', p); };
  const gerar = async () => { try { setLink(await api(rota, { method: 'POST' })); } catch (e) { avisar(e.message); } };
  const mandar = async () => {
    const text = `Gastos da viagem ${v.nome}: abra o link, diga quem é você e lance o que pagou.`;
    if (navigator.share) return navigator.share({ text, url: url(link) }).catch(() => {});
    try { await navigator.clipboard.writeText(url(link)); avisar('Link copiado.'); } catch { avisar('Segure o dedo no link para copiar.'); }
  };
  const desligar = async () => { if (!conf) return setConf(true); try { setLink(await api(rota, { method: 'DELETE' })); setConf(false); avisar('Link desligado. Ninguém mais entra por ele.'); } catch (e) { avisar(e.message); } };
  return <>
    {v.fechada_em ? <p className="mute">A conta está fechada. Reabra para mudar quem vai.</p> : <form className="add-l" onSubmit={add}><input value={nome} onChange={e => setNome(e.target.value)} maxLength={40} placeholder="Nome de quem vai junto" aria-label="Nome de quem vai junto" enterKeyHint="done" /><button className="btn fab-via" aria-label="Adicionar pessoa"><Plus /></button></form>}
    <div className="card">{ms.map(m => <div key={m.id} className="row"><Avatar m={m} size={32} /><b className="grow t">{m.nome}</b>
      {m.convidado && !v.fechada_em && <button className="ico" onClick={() => tirar(t.viagem_pessoas.find(p => 'c' + p.id === m.id))} aria-label={'Tirar ' + m.nome}><X size={18} /></button>}</div>)}</div>
    <p className="mute dica">Quem entra depois também divide os gastos que estão entre todos.</p>
    <h2>Link para os amigos</h2>
    {link?.token ? <div className="card via-share"><p>Vale até {dataBR(link.vence, { day: 'numeric', month: 'long', year: 'numeric' })}. Quem tem o link vê todos os gastos desta viagem e nada do resto do app.</p>
      <span className="via-url">{url(link)}</span>
      <button className="btn grande fab-via" onClick={mandar}><Share2 size={18} /> Mandar o link</button>
      <button className="link-btn" onClick={desligar}>{conf ? 'Toque de novo para desligar' : 'Desligar este link'}</button></div>
      : <div className="card via-share"><p>Eles abrem sem criar conta, dizem quem são e lançam o que pagaram. Só veem esta viagem.</p>
        <button className="btn grande fab-via" onClick={gerar} disabled={link === undefined}><Share2 size={18} /> Criar link</button></div>}
  </>;
}
