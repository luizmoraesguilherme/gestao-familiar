import { useEffect, useState } from 'react';
import { ArrowLeft, Plus, Target, PiggyBank, Trash2, Trophy, Pencil, CalendarClock, Sparkles, Luggage, ChevronRight } from 'lucide-react';
import { useApp } from '../store.jsx';
import { Abas, Avatar, Barra, Check2, Formulario, Sheet, Vazio } from '../ui.jsx';
import { useRateio } from './Viagens.jsx';
import { brl, brlCurto, CAT_OBJ, catObj, dataBR, hoje, mesesAte, progressoObj } from '../util.js';

const F_OBJ = [{ k: 'nome', label: 'Objetivo', req: true, ph: 'Ex.: Viajar para a Bahia em julho' },
  { k: 'categoria', label: 'Tipo', tipo: 'select', opts: CAT_OBJ.map(c => [c.id, c.nome]) },
  { k: 'descricao', label: 'Por que isso importa para vocês?', tipo: 'textarea', ph: 'Opcional, mas ajuda a manter a motivação' },
  { k: 'prazo', label: 'Até quando', tipo: 'date' },
  { k: 'alvo', label: 'Precisa juntar dinheiro? Quanto (R$)', tipo: 'money', ph: 'Deixe vazio se não precisar' },
  { k: 'atual', label: 'Já guardaram (R$)', tipo: 'money', show: v => !!v.alvo }];
const SUGESTOES = {
  viagem: ['Escolher o destino e as datas', 'Pesquisar passagens', 'Reservar hospedagem', 'Montar o roteiro', 'Separar documentos'],
  casa: ['Definir o que vai ser feito', 'Pedir 3 orçamentos', 'Escolher o fornecedor', 'Comprar o material', 'Acompanhar a obra'],
  dinheiro: ['Definir quanto guardar por mês', 'Abrir uma conta ou investimento separado', 'Programar transferência automática'],
  saude: ['Marcar consulta', 'Montar a rotina da semana', 'Acompanhar por 30 dias'],
  carreira: ['Escolher o curso', 'Reservar horário na agenda', 'Terminar o primeiro módulo'],
  casal: ['Escolher a data', 'Planejar o que vamos fazer', 'Reservar'],
  outro: []
};

export default function Objetivos() {
  const { t, criar, editar } = useApp();
  const [aba, setAba] = useState('andamento');
  const [sel, setSel] = useState(null);
  const [form, setForm] = useState(null);
  useEffect(() => { scrollTo(0, 0); }, [sel]);
  const lista = t.metas.map(o => ({ o, ...progressoObj(o, t.etapas) }));
  const vis = lista.filter(x => aba === 'feitos' ? x.o.concluido : !x.o.concluido).sort((a, b) => (a.o.prazo || '9999').localeCompare(b.o.prazo || '9999'));
  const atual = t.metas.find(o => o.id === sel);
  if (atual) return <Detalhe o={atual} voltar={() => setSel(null)} />;

  return <>
    <header className="topo"><div><a href="#/mais" className="voltar"><ArrowLeft size={18} /> Mais</a><h1>Objetivos</h1></div></header>
    <Abas itens={[['andamento', 'Em andamento'], ['feitos', 'Conquistados']]} valor={aba} mudar={setAba} />
    {vis.length ? vis.map(({ o, p, es, feitas, prox }) => { const c = catObj(o.categoria), m = mesesAte(o.prazo);
      return <button key={o.id} className="card obj" style={{ '--c': c.cor }} onClick={() => setSel(o.id)}>
        <div className="obj-top"><span className="obj-cat">{c.nome}</span>{o.prazo && <span className="mute obj-prazo"><CalendarClock size={13} /> {m === 0 ? 'este mês' : `${m} ${m === 1 ? 'mês' : 'meses'}`}</span>}</div>
        <b className="obj-n">{o.concluido && <Trophy size={18} color="#ffb020" />} {o.nome}</b>
        <div className="obj-p"><Barra p={p * 100} cor={c.cor} /><b>{Math.round(p * 100)}%</b></div>
        <small className="mute">{[es.length ? `${feitas} de ${es.length} etapas` : null, o.alvo > 0 ? `${brlCurto(o.atual)} de ${brlCurto(o.alvo)}` : null].filter(Boolean).join(' · ') || 'Toque para adicionar as etapas'}</small>
        {prox && !o.concluido && <span className="obj-prox">Próximo passo: <b>{prox.titulo}</b></span>}
      </button>; })
      : <div className="card"><Vazio icone={aba === 'feitos' ? Trophy : Target} titulo={aba === 'feitos' ? 'Nenhuma conquista ainda' : 'Qual é o próximo sonho de vocês?'}
        texto={aba === 'feitos' ? 'Quando concluírem um objetivo, ele aparece aqui.' : 'Uma viagem, a reforma da cozinha, a reserva de emergência… Crie o objetivo e quebrem em etapas pequenas.'} /></div>}
    <button className="fab fab-obj" onClick={() => setForm({ categoria: 'viagem' })} aria-label="Novo objetivo"><Plus size={30} /></button>
    <Sheet aberto={!!form} fechar={() => setForm(null)} titulo="Novo objetivo">
      {form && <Formulario campos={F_OBJ} inicial={form} textoSalvar="Criar objetivo" salvar={async d => {
        setForm(null); const novo = await criar('metas', { ...d, atual: d.atual || 0, concluido: false });
        if (novo?.id) { (SUGESTOES[d.categoria] || []).forEach((tt, i) => criar('etapas', { meta_id: novo.id, titulo: tt, feito: false, ordem: i })); setSel(novo.id); }
      }} />}
    </Sheet>
  </>;
}

function Detalhe({ o, voltar }) {
  const { t, criar, editar, remover, membro, avisar } = useApp();
  const [nova, setNova] = useState(''); const [editarObj, setEditarObj] = useState(false); const [aporte, setAporte] = useState(false); const [etapa, setEtapa] = useState(null);
  const rat = useRateio();
  const { p, es, feitas } = progressoObj(o, t.etapas), c = catObj(o.categoria), m = mesesAte(o.prazo);
  const ordenadas = [...es].sort((a, b) => a.feito - b.feito || (a.ordem || 0) - (b.ordem || 0) || String(a.id).localeCompare(String(b.id)));
  const falta = Math.max(0, (o.alvo || 0) - (o.atual || 0)), porMes = m ? falta / m : falta;
  const add = e => { e.preventDefault(); const v = nova.trim(); if (!v) return; criar('etapas', { meta_id: o.id, titulo: v, feito: false, ordem: es.length }); setNova(''); };
  const toggle = async x => {
    await editar('etapas', x.id, { feito: !x.feito });
    if (!x.feito && feitas + 1 === es.length && !(o.alvo > 0 && o.atual < o.alvo)) avisar('Todas as etapas feitas! Já podem marcar como conquistado.');
  };
  const apagarObj = () => { es.forEach(e => remover('etapas', e, true)); remover('metas', o); voltar(); };
  return <>
    <header className="topo"><div><button className="voltar" onClick={voltar} style={{ border: 0, background: 'none', padding: 0 }}><ArrowLeft size={18} /> Objetivos</button><h1>{o.nome}</h1></div>
      <button className="ico" onClick={() => setEditarObj(true)} aria-label="Editar objetivo"><Pencil size={20} /></button></header>
    <div className="card obj-hero" style={{ '--c': c.cor }}>
      <div className="obj-anel" style={{ '--p': p * 360 + 'deg' }}><b>{Math.round(p * 100)}%</b></div>
      <div className="grow"><span className="obj-cat">{c.nome}</span>
        {o.prazo && <p className="mute" style={{ margin: '2px 0' }}>Até {dataBR(o.prazo, { day: 'numeric', month: 'long', year: 'numeric' })}{m != null ? ` · faltam ${m} ${m === 1 ? 'mês' : 'meses'}` : ''}</p>}
        {o.descricao && <p style={{ margin: '6px 0 0' }}>{o.descricao}</p>}</div>
    </div>
    {o.categoria === 'viagem' && <button className="card row-in via-link" onClick={() => rat.abrirOuCriar('meta_id', o, { nome: o.nome })}><span className="ico-b" style={{ background: 'var(--via)' }}><Luggage size={17} color="#fff" /></span>
      <span className="grow"><b className="t">Gastos da viagem</b><small className="mute">Quem pagou o quê e quanto acertar</small></span><ChevronRight size={18} className="mute" /></button>}
    {o.alvo > 0 && <><h2><PiggyBank size={20} /> Dinheiro</h2><div className="card">
      <div className="meta-n"><b>{brl(o.atual)}</b><span className="mute">de {brl(o.alvo)}</span></div><Barra p={(o.atual / o.alvo) * 100} cor="var(--fin)" />
      <div className="meta-r"><span className="mute">{falta > 0 ? `${m ? `Guardando ${brlCurto(porMes)} por mês vocês chegam lá` : `Faltam ${brlCurto(falta)}`}` : 'Valor alcançado!'}</span>
        {falta > 0 && <button className="mini" onClick={() => setAporte(true)}><PiggyBank size={14} /> Guardar</button>}</div></div></>}
    <h2>Etapas <span className="mute">{feitas}/{es.length}</span></h2>
    <div className="card">
      <form className="add-l" onSubmit={add}><input value={nova} onChange={e => setNova(e.target.value)} placeholder="Adicionar etapa…" aria-label="Nova etapa" enterKeyHint="done" /><button className="btn btn-obj" aria-label="Adicionar"><Plus /></button></form>
      {ordenadas.map(x => <div key={x.id} className={'row' + (x.feito ? ' feito' : '')}><Check2 on={x.feito} onClick={() => toggle(x)} label={x.titulo} cor={c.cor} />
        <button className="grow txt" onClick={() => setEtapa(x)}><span className="t">{x.titulo}</span>{(x.prazo || x.responsavel_id) && <small className="mute">{x.prazo ? dataBR(x.prazo) : ''}</small>}</button>
        {x.responsavel_id && <Avatar m={membro(x.responsavel_id)} size={24} />}</div>)}
      {!es.length && <p className="mute" style={{ margin: '10px 4px 4px' }}>Quebrem o objetivo em passos pequenos. Cada passo marcado faz a barra andar.</p>}
    </div>
    {!o.concluido ? <button className="btn grande btn-obj" style={{ marginTop: 8 }} onClick={() => { editar('metas', o.id, { concluido: true, concluido_em: hoje() }); avisar('Conquistado! Parabéns aos dois.'); }}><Trophy size={20} /> Marcar como conquistado</button>
      : <button className="btn grande leve" style={{ marginTop: 8 }} onClick={() => editar('metas', o.id, { concluido: false, concluido_em: null })}><Sparkles size={18} /> Reabrir objetivo</button>}
    <Sheet aberto={editarObj} fechar={() => setEditarObj(false)} titulo="Editar objetivo">
      {editarObj && <Formulario campos={F_OBJ} inicial={o} salvar={d => { editar('metas', o.id, d); setEditarObj(false); }} apagar={() => { setEditarObj(false); apagarObj(); }} />}
    </Sheet>
    <Sheet aberto={aporte} fechar={() => setAporte(false)} titulo={'Guardar para ' + o.nome}>
      {aporte && <Formulario campos={[{ k: 'v', label: 'Quanto vão guardar agora (R$)', tipo: 'money', req: true }]} textoSalvar="Guardar"
        salvar={({ v }) => { editar('metas', o.id, { atual: (o.atual || 0) + v }); setAporte(false); avisar('Mais perto do objetivo!'); }} />}
    </Sheet>
    <Sheet aberto={!!etapa} fechar={() => setEtapa(null)} titulo="Etapa">
      {etapa && <Formulario campos={[{ k: 'titulo', label: 'Etapa', req: true }, { k: 'responsavel_id', label: 'Quem faz', tipo: 'membro' }, { k: 'prazo', label: 'Prazo', tipo: 'date' }]} inicial={etapa}
        salvar={d => { editar('etapas', etapa.id, d); setEtapa(null); }} apagar={() => { remover('etapas', etapa); setEtapa(null); }} />}
    </Sheet>
  </>;
}
