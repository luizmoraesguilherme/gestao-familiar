import { useEffect, useState } from 'react';
import { Dumbbell, Footprints, Bike, Waves, PersonStanding, Flower2, Trophy, Activity, Flame, Play, Plus, Check, Target, Timer } from 'lucide-react';
import { useApp } from '../store.jsx';
import { Abas, Avatar, AvatarSe, Barra, Check2, Formulario, Kpis, Sheet, Vazio } from '../ui.jsx';
import { DIAS_CURTOS, dataBR, hoje, iso, rotuloSemana, segunda, semana, somaDias } from '../util.js';
import { TIPOS_TREINO, COM_DISTANCIA, DIAS_FICHA, nomeTreino, textoDias, exercicios, doUsuario, diasTreinados, resumoTreino, duracao, km, quandoFoi, frasePosTreino } from './treino-util.js';

const ICONE = { academia: Dumbbell, corrida: Footprints, caminhada: Footprints, bike: Bike, natacao: Waves, funcional: PersonStanding, yoga: Flower2, esporte: Trophy, outro: Activity };
export const iconeTreino = tipo => ICONE[tipo] || Activity;
const ANDAMENTO = 'familia-treino-andamento';
const lerAndamento = () => { try { return JSON.parse(localStorage.getItem(ANDAMENTO)) || null; } catch { return null; } };
const gravarAndamento = a => { try { a ? localStorage.setItem(ANDAMENTO, JSON.stringify(a)) : localStorage.removeItem(ANDAMENTO); } catch {} };

const fTreino = fichas => [
  { k: 'tipo', label: 'O que foi', tipo: 'select', opts: TIPOS_TREINO },
  { k: 'ficha_id', label: 'Qual ficha', tipo: 'select', opts: fichas.map(f => [f.id, f.nome]), show: v => v.tipo === 'academia' && fichas.length > 0 },
  { k: 'duracao', label: 'Quanto tempo (minutos)', tipo: 'number', ph: 'Ex.: 45' },
  { k: 'distancia', label: 'Distância (km)', tipo: 'money', ph: 'Ex.: 5', show: v => COM_DISTANCIA.includes(v.tipo) },
  { k: 'data', label: 'Dia', tipo: 'date', req: true },
  { k: 'user_id', label: 'Quem treinou', tipo: 'membro' },
  { k: 'nota', label: 'Como foi (opcional)', tipo: 'textarea', ph: 'Ex.: subi a carga no supino' }
];
const F_FICHA = [
  { k: 'nome', label: 'Nome da ficha', req: true, ph: 'Ex.: Treino A · peito e tríceps' },
  { k: 'exercicios', label: 'Exercícios, um por linha', tipo: 'textarea', ph: 'Supino reto 4x10 · 30 kg\nCrucifixo 3x12\nTríceps na corda 3x15' },
  { k: 'dias', label: 'Em que dias (opcional)', tipo: 'multi', opts: DIAS_FICHA },
  { k: 'user_id', label: 'De quem é', tipo: 'membro' }
];

// Bolinhas de segunda a domingo: cheia = treinou naquele dia
const Bolinhas = ({ feitos, dias7, h, peq }) => <div className={'tre-dias' + (peq ? ' peq' : '')} aria-label={`${feitos.size} dias com treino nesta semana`}>
  {dias7.map((d, i) => <span key={d} className={(feitos.has(d) ? 'on' : '') + (d === h ? ' hj' : '')} title={DIAS_CURTOS[i] + (feitos.has(d) ? ': treinou' : '')}>
    <i>{!peq && feitos.has(d) && <Check size={15} strokeWidth={3.5} />}</i>{!peq && DIAS_CURTOS[i][0]}</span>)}</div>;

export default function Treino() {
  const { t, perfil, criar, editar, remover, avisar, membro } = useApp();
  const [aba, setAba] = useState(() => location.hash.includes('fichas') ? 'fichas' : 'semana');
  const [form, setForm] = useState(null);
  const [andamento, setAndamento] = useState(lerAndamento);
  const [rodando, setRodando] = useState(false);
  const eu = perfil.user.id, h = hoje(), dias7 = semana(h), ini = dias7[0];
  const r = resumoTreino(t, eu, h);
  const outros = perfil.membros.filter(m => m.id !== eu);
  const fichas = [...t.fichas].sort((a, b) => (b.user_id === eu) - (a.user_id === eu) || a.nome.localeCompare(b.nome));
  const fichaAnd = andamento && t.fichas.find(f => f.id === andamento.ficha_id);
  const mudar = k => { setAba(k); history.replaceState(null, '', k === 'fichas' ? '#/treino/fichas' : '#/treino'); };
  useEffect(() => { if (andamento && t.fichas.length && !fichaAnd) { setAndamento(null); gravarAndamento(null); } }, [andamento, fichaAnd, t.fichas.length]);

  const anotar = async dados => {
    const uid = dados.user_id ?? eu, antes = diasTreinados(t.treinos, uid, ini, somaDias(ini, 6)).size;
    const novo = await criar('treinos', dados);
    if (!novo) return;
    const depois = diasTreinados([...t.treinos, novo], uid, ini, somaDias(ini, 6)).size;
    avisar(dados.data >= ini ? frasePosTreino(antes, depois, resumoTreino(t, uid, h).meta) : 'Treino anotado.', () => remover('treinos', novo, true));
  };
  const salvarTreino = item => d => {
    setForm(null);
    const dados = { ...d, distancia: COM_DISTANCIA.includes(d.tipo) && d.distancia > 0 ? d.distancia : null, ficha_id: d.tipo === 'academia' ? d.ficha_id ?? null : null, duracao: d.duracao > 0 ? d.duracao : null };
    if (item.id) editar('treinos', item.id, dados); else anotar(dados);
  };
  const salvarFicha = item => async d => { setForm(null); if (item.id) editar('fichas', item.id, d); else if (await criar('fichas', d)) avisar('Ficha pronta. Na academia, toque em Começar.'); };
  const salvarMeta = n => { setForm(null); const m = t.treino_metas.find(x => x.user_id === eu);
    m ? editar('treino_metas', m.id, { por_semana: n }) : criar('treino_metas', { user_id: eu, por_semana: n }); avisar(`Meta: ${n} ${n > 1 ? 'dias' : 'dia'} por semana.`); };

  // Ficha em andamento fica guardada no aparelho: dá para fechar o app no meio do treino
  const comecar = f => { const a = { ficha_id: f.id, inicio: Date.now(), feitos: [], user_id: eu }; setAndamento(a); gravarAndamento(a); setRodando(true); };
  const marcar = i => setAndamento(a => { const n = { ...a, feitos: a.feitos.includes(i) ? a.feitos.filter(x => x !== i) : [...a.feitos, i] }; gravarAndamento(n); return n; });
  const parar = () => { setRodando(false); setAndamento(null); gravarAndamento(null); };
  const terminar = () => {
    const a = andamento, total = exercicios(fichaAnd?.exercicios).length, min = Math.min(240, Math.max(1, Math.round((Date.now() - a.inicio) / 60000)));
    parar();
    anotar({ data: iso(new Date(a.inicio)), user_id: a.user_id, tipo: 'academia', ficha_id: a.ficha_id, duracao: min, nota: a.feitos.length < total ? `${a.feitos.length} de ${total} exercícios` : null });
  };

  const Linha = ({ x, comDia = true }) => { const I = iconeTreino(x.tipo), f = x.ficha_id && t.fichas.find(y => y.id === x.ficha_id);
    return <button className="row" onClick={() => setForm({ r: 'treinos', item: x })}>
      {comDia && <span className="dia"><b>{Number(x.data.slice(8))}</b>{x.data === h ? 'hoje' : dataBR(x.data, { weekday: 'short' }).replace('.', '')}</span>}
      <span className="ico-b tre-ico"><I size={17} color="#fff" /></span>
      <span className="grow"><b className="t um">{f ? f.nome : nomeTreino(x.tipo)}{x.distancia > 0 ? ` · ${km(x.distancia)}` : ''}</b>
        <small className="mute um">{[duracao(x.duracao), x.user_id == null && 'juntos', x.nota].filter(Boolean).join(' · ') || nomeTreino(x.tipo)}</small></span>
      <AvatarSe m={membro(x.user_id)} size={26} /></button>; };

  const daSemana = t.treinos.filter(x => x.data >= ini && x.data <= somaDias(ini, 6)).sort((a, b) => b.data.localeCompare(a.data) || String(b.id).localeCompare(String(a.id)));
  const antigos = t.treinos.filter(x => x.data && x.data < ini).sort((a, b) => b.data.localeCompare(a.data)).slice(0, 80);
  const grupos = []; for (const x of antigos) { const s = segunda(x.data); const g = grupos.find(g => g[0] === s); g ? g[1].push(x) : grupos.push([s, [x]]); }
  const doMes = t.treinos.filter(x => doUsuario(x, eu) && (x.data || '').slice(0, 7) === h.slice(0, 7));
  const minMes = doMes.reduce((s, x) => s + (x.duracao || 0), 0), kmMes = doMes.reduce((s, x) => s + (Number(x.distancia) || 0), 0);

  return <>
    <header className="topo"><h1>Treino</h1><a href="#/perfil" className="membros">{perfil.membros.map(m => <Avatar key={m.id} m={m} size={34} />)}</a></header>
    <Abas itens={[['semana', 'Semana'], ['fichas', 'Fichas da academia']]} valor={aba} mudar={mudar} />

    {andamento && fichaAnd && <button className="card tre-andando" onClick={() => setRodando(true)}><Timer size={22} />
      <span className="grow"><b className="t">{fichaAnd.nome} em andamento</b><small className="mute">{andamento.feitos.length} de {exercicios(fichaAnd.exercicios).length} exercícios · desde {new Date(andamento.inicio).toTimeString().slice(0, 5)}</small></span>
      <span className="mini">Continuar</span></button>}

    {aba === 'semana' ? <>
      <div className="card tre-hero">
        <div className="tre-hero-l"><span>Sua semana</span><b>{r.feitos} de {r.meta} {r.meta > 1 ? 'treinos' : 'treino'}</b>
          <small>{r.feitos >= r.meta ? 'Meta batida!' : `${r.meta - r.feitos === 1 ? 'Falta' : 'Faltam'} ${r.meta - r.feitos}`}{r.seq >= 2 && <> · <span className="nw"><Flame size={14} /> {r.seq} semanas seguidas</span></>}</small></div>
        <button className="mini tre-meta" onClick={() => setForm({ r: 'meta' })}><Target size={14} /> Meta {r.meta}x</button>
        <Bolinhas feitos={r.dias} dias7={dias7} h={h} />
        <button className="btn" onClick={() => setForm({ r: 'treinos', item: { tipo: r.fichaHoje ? 'academia' : r.ultimo?.tipo || 'academia', ficha_id: r.fichaHoje?.id ?? null, data: h, user_id: eu } })}>
          <Plus size={20} /> {r.hoje ? 'Anotar outro treino' : 'Treinei hoje'}</button>
      </div>

      {r.fichaHoje && !r.hoje && !andamento && <div className="card tre-ficha"><span className="ico-b tre-ico"><Dumbbell size={17} color="#fff" /></span>
        <span className="grow"><small className="mute">Hoje é dia de</small><b className="t um">{r.fichaHoje.nome}</b></span>
        <button className="btn btn-tre" onClick={() => comecar(r.fichaHoje)}><Play size={18} /> Começar</button></div>}

      {outros.length > 0 && <div className="card">{outros.map(m => { const o = resumoTreino(t, m.id, h);
        return <div key={m.id} className="row tre-par"><Avatar m={m} size={34} />
          <span className="grow"><b className="t">{m.nome.split(' ')[0]}: {o.feitos} de {o.meta}{o.feitos >= o.meta && <Check size={16} strokeWidth={3} color="var(--ok)" aria-label="meta batida" />}</b>
            <small className="mute um">{o.hoje ? 'Treinou hoje' : o.ultimo ? `${nomeTreino(o.ultimo.tipo)} ${quandoFoi(o.ultimo.data)}` : 'Nenhum treino anotado ainda'}</small></span>
          <Bolinhas feitos={o.dias} dias7={dias7} h={h} peq /></div>; })}</div>}

      {doMes.length > 0 && <Kpis cor="var(--tre)" itens={[{ t: 'Seu mês', v: `${doMes.length} treino${doMes.length > 1 ? 's' : ''}` }, { t: 'Tempo', v: duracao(minMes) || '-' },
        kmMes > 0 ? { t: 'Distância', v: km(kmMes) } : { t: 'Média', v: duracao(Math.round(minMes / doMes.length)) || '-' }]} />}

      <h2>Esta semana</h2>
      <div className="card">{daSemana.length ? daSemana.map(x => <Linha key={x.id} x={x} />) : <p className="vazio-l">Nenhum treino anotado nesta semana ainda.</p>}</div>

      {grupos.length > 0 && <details className="mais-op"><summary>Semanas anteriores</summary><div className="card">{grupos.map(([s, itens]) => <div key={s} className="grupo">
        <div className="grupo-t">{rotuloSemana(s)}<span>{itens.length}</span></div>{itens.map(x => <Linha key={x.id} x={x} />)}</div>)}</div></details>}
    </> : <>
      {fichas.length ? fichas.map(f => { const ex = exercicios(f.exercicios);
        return <div key={f.id} className="card tre-ficha">
          <button className="txt grow" onClick={() => setForm({ r: 'fichas', item: f })}><b className="t um">{f.nome}</b>
            <small className="mute um">{ex.length} exercício{ex.length === 1 ? '' : 's'}{f.dias ? ` · ${textoDias(f.dias)}` : ''}</small></button>
          <AvatarSe m={membro(f.user_id)} size={26} />
          <button className="btn btn-tre" onClick={() => comecar(f)} aria-label={'Começar ' + f.nome}><Play size={18} /> Começar</button></div>; })
        : <div className="card"><Vazio icone={Dumbbell} titulo="Monte a sua ficha" texto="Coloque os exercícios um por linha. Na academia, toque em Começar e vá marcando o que já fez." /></div>}
      {fichas.length > 0 && <p className="mute dica tre-dica">Toque no nome para mudar os exercícios.</p>}
      <button className="fab fab-tre" onClick={() => setForm({ r: 'fichas', item: { user_id: eu } })} aria-label="Nova ficha"><Plus size={30} /></button>
    </>}

    <Sheet aberto={form?.r === 'treinos'} fechar={() => setForm(null)} titulo={form?.item?.id ? 'Treino' : 'Anotar treino'}>
      {form?.r === 'treinos' && <Formulario campos={fTreino(fichas)} inicial={form.item} salvar={salvarTreino(form.item)} textoSalvar={form.item.id ? 'Salvar' : 'Anotar'}
        apagar={form.item.id ? () => { setForm(null); remover('treinos', form.item); } : null} />}
    </Sheet>
    <Sheet aberto={form?.r === 'fichas'} fechar={() => setForm(null)} titulo={form?.item?.id ? 'Ficha' : 'Nova ficha'}>
      {form?.r === 'fichas' && <Formulario campos={F_FICHA} inicial={form.item} salvar={salvarFicha(form.item)} apagar={form.item.id ? () => { setForm(null); remover('fichas', form.item); } : null} />}
    </Sheet>
    <Sheet aberto={form?.r === 'meta'} fechar={() => setForm(null)} titulo="Meta da semana">
      <p className="mute tre-meta-t">Quantos dias por semana você quer treinar?</p>
      <div className="pills tre-meta-p">{[1, 2, 3, 4, 5, 6, 7].map(n => <button key={n} className={'pill' + (n === r.meta ? ' on' : '')} onClick={() => salvarMeta(n)}>{n}x</button>)}</div>
    </Sheet>
    <Sheet aberto={rodando && !!fichaAnd} fechar={() => setRodando(false)} titulo={fichaAnd?.nome || 'Treino'}>
      {rodando && fichaAnd && <Execucao a={andamento} ficha={fichaAnd} marcar={marcar} terminar={terminar} cancelar={parar} />}
    </Sheet>
  </>;
}

// Tela da academia: relógio, exercícios para ir marcando e o botão de terminar (que já anota o treino)
function Execucao({ a, ficha, marcar, terminar, cancelar }) {
  const [agora, setAgora] = useState(Date.now());
  const [conf, setConf] = useState(false);
  useEffect(() => { const id = setInterval(() => setAgora(Date.now()), 1000); return () => clearInterval(id); }, []);
  const ex = exercicios(ficha.exercicios), s = Math.max(0, Math.floor((agora - a.inicio) / 1000));
  const relogio = (s >= 3600 ? Math.floor(s / 3600) + ':' : '') + String(Math.floor(s / 60) % 60).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
  return <div className="pilha">
    <div className="tre-relogio"><Timer size={22} /><b>{relogio}</b><small className="mute">{a.feitos.length} de {ex.length}</small></div>
    <Barra p={ex.length ? a.feitos.length / ex.length * 100 : 0} cor="var(--tre)" />
    <div className="lista-ing">{ex.map((e, i) => { const on = a.feitos.includes(i);
      return <div key={i} className={'row' + (on ? ' feito' : '')}><Check2 on={on} onClick={() => marcar(i)} label={(on ? 'Desmarcar ' : 'Feito: ') + e} cor="var(--tre)" />
        <button type="button" className="grow txt" onClick={() => marcar(i)}><span className="t">{e}</span></button></div>; })}</div>
    <button className="btn grande btn-tre" onClick={terminar}><Check size={20} /> Terminar e anotar</button>
    <button className="link-btn" onClick={() => conf ? cancelar() : setConf(true)}>{conf ? 'Toque de novo para cancelar sem anotar' : 'Cancelar este treino'}</button>
  </div>;
}
