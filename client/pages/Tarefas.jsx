import { useState } from 'react';
import { Plus, Sparkles, ArrowLeft, Wrench, CalendarClock } from 'lucide-react';
import { useApp } from '../store.jsx';
import { Abas, Avatar, Check2, Formulario, Sheet, Vazio } from '../ui.jsx';
import { COMODOS, dataBR, dias, FREQ, hoje, prio, PRIORIDADES, tarefaStatus } from '../util.js';

const F_TAR = [{ k: 'titulo', label: 'Tarefa', req: true, ph: 'Ex.: Tirar o lixo, trocar roupa de cama' }, { k: 'frequencia', label: 'Com que frequência', tipo: 'select', opts: Object.entries(FREQ).map(([k, v]) => [k, v[0]]) },
  { k: 'responsavel_id', label: 'Quem cuida', tipo: 'membro' }];

const F_PEN = [{ k: 'titulo', label: 'O que precisa fazer', req: true, ph: 'Ex.: Trocar a lâmpada do corredor' },
  { k: 'prioridade', label: 'Prioridade', tipo: 'select', opts: PRIORIDADES.map(p => [p.id, p.nome]) }, { k: 'comodo', label: 'Onde', tipo: 'select', opts: COMODOS },
  { k: 'responsavel_id', label: 'Quem resolve', tipo: 'membro' }, { k: 'prazo', label: 'Prazo (opcional)', tipo: 'date' },
  { k: 'nota', label: 'Anotações', tipo: 'textarea', ph: 'Ex.: lâmpada LED 9W rosca E27, chamar eletricista se for a fiação' }];

export default function Casa() {
  const [aba, setAba] = useState(() => location.hash.includes('rotina') ? 'rotina' : 'pendencias');
  return <>
    <header className="topo"><div><a href="#/inicio" className="voltar"><ArrowLeft size={18} /> Início</a><h1>Casa</h1></div></header>
    <Abas itens={[['pendencias', 'Pendências'], ['rotina', 'Rotina']]} valor={aba} mudar={setAba} />
    {aba === 'pendencias' ? <Pendencias /> : <Tarefas />}
  </>;
}

function Pendencias() {
  const { t, criar, editar, remover, membro, avisar } = useApp();
  const [titulo, setTitulo] = useState(''); const [p, setP] = useState('media');
  const [form, setForm] = useState(null);
  const abertas = t.pendencias.filter(x => !x.feito), feitas = t.pendencias.filter(x => x.feito).sort((a, b) => (b.feito_em || '').localeCompare(a.feito_em || ''));
  const ord = (a, b) => (a.prazo || '9999').localeCompare(b.prazo || '9999') || String(a.id).localeCompare(String(b.id));
  const grupos = PRIORIDADES.map(pr => [pr, abertas.filter(x => prio(x.prioridade).id === pr.id).sort(ord)]).filter(g => g[1].length);
  const add = e => { e.preventDefault(); const v = titulo.trim(); if (!v) return; criar('pendencias', { titulo: v, prioridade: p, comodo: 'Geral', feito: false }); setTitulo(''); };
  const concluir = x => { editar('pendencias', x.id, { feito: true, feito_em: hoje() }); avisar('Uma a menos!', () => editar('pendencias', x.id, { feito: false, feito_em: null })); };
  const urg = abertas.filter(x => x.prioridade === 'urgente').length;
  return <>
    <form className="card add" onSubmit={add}>
      <div className="add-l"><input value={titulo} onChange={e => setTitulo(e.target.value)} placeholder="O que precisa fazer em casa?" aria-label="Nova pendência" enterKeyHint="done" /><button className="btn btn-tar" aria-label="Adicionar"><Plus /></button></div>
      <div className="pills">{PRIORIDADES.map(pr => <button type="button" key={pr.id} className={'pill prio' + (p === pr.id ? ' on' : '')} style={{ '--p': pr.cor }} onClick={() => setP(pr.id)}><i />{pr.nome}</button>)}</div>
    </form>
    {abertas.length > 0 && <p className="mute dica">{abertas.length} pendência{abertas.length > 1 ? 's' : ''}{urg ? ` · ${urg} urgente${urg > 1 ? 's' : ''}` : ''}{feitas.length ? ` · ${feitas.length} resolvida${feitas.length > 1 ? 's' : ''}` : ''}</p>}
    {grupos.length ? grupos.map(([pr, itens]) => <div key={pr.id}><h2><span className="bola" style={{ background: pr.cor }} />{pr.nome} <span className="mute">{itens.length}</span></h2>
      <div className="card" style={{ borderLeft: `6px solid ${pr.cor}` }}>{itens.map(x => { const d = x.prazo ? dias(x.prazo) : null;
        return <div key={x.id} className="row"><Check2 on={false} onClick={() => concluir(x)} label={'Resolvido: ' + x.titulo} cor={pr.cor} />
          <button className="grow txt" onClick={() => setForm(x)}><b className="t">{x.titulo}</b>
            <small className="mute">{x.comodo || 'Geral'}{x.prazo && <> · <span className={d < 0 ? 'neg' : ''}><CalendarClock size={12} /> {d < 0 ? 'atrasada' : d === 0 ? 'hoje' : dataBR(x.prazo)}</span></>}{x.nota ? ' · tem anotação' : ''}</small></button>
          <Avatar m={membro(x.responsavel_id)} size={26} /></div>; })}</div></div>)
      : <div className="card"><Vazio icone={Wrench} titulo="Nada pendente na casa" texto="Lâmpada queimada, tomada solta, porta rangendo? Anote aqui e escolha a prioridade." /></div>}
    {feitas.length > 0 && <details><summary>Resolvidas ({feitas.length})</summary><div className="card">{feitas.map(x => <div key={x.id} className="row feito">
      <Check2 on onClick={() => editar('pendencias', x.id, { feito: false, feito_em: null })} label="Reabrir" cor="var(--tar)" /><span className="grow"><span className="t">{x.titulo}</span>{x.feito_em && <small className="mute">resolvida {dataBR(x.feito_em)}</small>}</span>
      <button className="mini" onClick={() => remover('pendencias', x)}>Apagar</button></div>)}</div></details>}
    <button className="fab fab-tar" onClick={() => setForm({ prioridade: p, comodo: 'Geral' })} aria-label="Adicionar com detalhes"><Plus size={30} /></button>
    <Sheet aberto={!!form} fechar={() => setForm(null)} titulo="Pendência">
      {form && <Formulario campos={F_PEN} inicial={form} salvar={d => { form.id ? editar('pendencias', form.id, d) : criar('pendencias', { ...d, feito: false }); setForm(null); }} apagar={form.id ? () => { remover('pendencias', form); setForm(null); } : null} />}
    </Sheet>
  </>;
}

function Tarefas() {
  const { t, criar, editar, remover, membro, perfil, avisar } = useApp();
  const [form, setForm] = useState(null);
  const L = t.tarefas.map(x => ({ ...x, st: tarefaStatus(x) })).sort((a, b) => a.st.faltam - b.st.faltam);
  const fazer = L.filter(x => x.st.faltam <= 0), depois = L.filter(x => x.st.faltam > 0);
  const placar = perfil.membros.map(m => [m, t.tarefas.filter(x => x.responsavel_id === m.id).length]);
  const feito = x => { editar('tarefas', x.id, { ultima_vez: hoje() }); avisar('Mandou bem!', () => editar('tarefas', x.id, { ultima_vez: x.ultima_vez })); };
  const Row = ({ x }) => <div className="row"><Check2 on={false} onClick={() => feito(x)} label={'Fiz: ' + x.titulo} cor="var(--tar)" />
    <button className="grow txt" onClick={() => setForm(x)}><b className="t">{x.titulo}</b><small className={x.st.atrasada ? 'neg' : 'mute'}>{x.st.txt} · {FREQ[x.frequencia]?.[0] || 'Toda semana'}{x.ultima_vez ? ` · última ${dataBR(x.ultima_vez)}` : ''}</small></button>
    <Avatar m={membro(x.responsavel_id)} size={28} /></div>;
  return <>
    <p className="mute dica">Tarefas que se repetem: o app avisa quando estiver na hora de novo.</p>
    {t.tarefas.length > 0 && <div className="placar">{placar.map(([m, n]) => <div key={m.id}><Avatar m={m} size={34} /><span>{m.nome.split(' ')[0]}</span><b>{n}</b></div>)}<small className="mute">tarefas com cada um</small></div>}
    <h2>Para fazer</h2>
    <div className="card">{fazer.length ? fazer.map(x => <Row key={x.id} x={x} />) : <Vazio icone={Sparkles} titulo={t.tarefas.length ? 'Casa em dia!' : 'Dividam as tarefas'} texto={t.tarefas.length ? 'Nada pendente agora.' : 'Cadastre as tarefas que repetem e quem cuida de cada uma. O app avisa quando estiver na hora de novo.'} />}</div>
    {depois.length > 0 && <><h2>Mais pra frente</h2><div className="card">{depois.map(x => <Row key={x.id} x={x} />)}</div></>}
    <button className="fab fab-tar" onClick={() => setForm({ frequencia: 'semanal' })} aria-label="Adicionar"><Plus size={30} /></button>
    <Sheet aberto={!!form} fechar={() => setForm(null)} titulo="Tarefa">
      {form && <Formulario campos={F_TAR} inicial={form} salvar={d => { const { st, ...r } = d; form.id ? editar('tarefas', form.id, r) : criar('tarefas', r); setForm(null); }} apagar={form.id ? () => { remover('tarefas', form); setForm(null); } : null} />}
    </Sheet>
  </>;
}
