import { useState } from 'react';
import { Plus, Sparkles, ArrowLeft } from 'lucide-react';
import { useApp } from '../store.jsx';
import { Avatar, Check2, Formulario, Sheet, Vazio } from '../ui.jsx';
import { dataBR, FREQ, hoje, tarefaStatus } from '../util.js';

const F_TAR = [{ k: 'titulo', label: 'Tarefa', req: true, ph: 'Ex.: Tirar o lixo, trocar roupa de cama' }, { k: 'frequencia', label: 'Com que frequência', tipo: 'select', opts: Object.entries(FREQ).map(([k, v]) => [k, v[0]]) },
  { k: 'responsavel_id', label: 'Quem cuida', tipo: 'membro' }];

export default function Tarefas() {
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
    <header className="topo"><div><a href="#/inicio" className="voltar"><ArrowLeft size={18} /> Início</a><h1>Tarefas da casa</h1></div></header>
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
