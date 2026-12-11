import { useState } from 'react';
import { ArrowLeft, Plus, MapPin, Star, Shuffle, Navigation, Heart, Check, ExternalLink } from 'lucide-react';
import { useApp } from '../store.jsx';
import { Abas, Formulario, Sheet, Vazio } from '../ui.jsx';
import { CAT_LUGARES, linkSeguro, wazeLugar } from '../util.js';

const F_LUG = [{ k: 'nome', label: 'Nome', req: true, ph: 'Ex.: Pizzaria do bairro' }, { k: 'categoria', label: 'Tipo', tipo: 'select', opts: CAT_LUGARES.map(c => [c.id, c.nome]) },
  { k: 'endereco', label: 'Bairro ou endereço' }, { k: 'link', label: 'Link (Instagram, site ou mapa)', tipo: 'url', ph: 'https://…' },
  { k: 'nota', label: 'Anotações', tipo: 'textarea', ph: 'Ex.: pedir a burrata, reservar antes, bom para aniversário' },
  { k: 'status', label: 'Status', tipo: 'select', opts: [['quero', 'Queremos ir'], ['fomos', 'Já fomos']] }, { k: 'avaliacao', label: 'Nota de vocês', tipo: 'stars', show: v => v.status === 'fomos' }];

export default function Lugares() {
  const { t, criar, editar, remover } = useApp();
  const [cat, setCat] = useState('todos'); const [st, setSt] = useState('quero');
  const [form, setForm] = useState(null); const [sorteado, setSorteado] = useState(null);
  const L = t.lugares.filter(l => (cat === 'todos' || l.categoria === cat) && (st === 'fomos' ? l.status === 'fomos' : l.status !== 'fomos'))
    .sort((a, b) => (b.avaliacao || 0) - (a.avaliacao || 0));
  const info = id => CAT_LUGARES.find(c => c.id === id) || CAT_LUGARES[0];
  const sortear = () => { const op = L.filter(l => l.id !== sorteado); if (op.length) setSorteado(op[Math.floor(Math.random() * op.length)].id); };
  const s = L.find(l => l.id === sorteado);

  const Card = ({ l, destaque }) => { const c = info(l.categoria);
    return <div className={'card lugar' + (destaque ? ' sorteado' : '')} style={{ '--c': c.cor }}>
      {destaque && <span className="selo">Hoje vai ser aqui?</span>}
      <button className="txt" onClick={() => setForm(l)}><span className="lugar-cat">{c.nome}</span><b className="lugar-n">{l.nome}</b>
        {l.endereco && <small className="mute"><MapPin size={12} /> {l.endereco}</small>}
        {l.avaliacao > 0 && <span className="estrelas">{[1, 2, 3, 4, 5].map(n => <Star key={n} size={15} fill={n <= l.avaliacao ? '#ffb020' : 'none'} color="#ffb020" />)}</span>}
        {l.nota && <p>{l.nota}</p>}</button>
      <div className="acts"><a className="btn leve" href={wazeLugar(l)} target="_blank" rel="noopener noreferrer"><Navigation size={16} /> Waze</a>
        {linkSeguro(l.link) && <a className="btn leve" href={linkSeguro(l.link)} target="_blank" rel="noopener noreferrer"><ExternalLink size={16} /> Link</a>}
        {l.status !== 'fomos' ? <button className="btn" style={{ background: c.cor }} onClick={() => { editar('lugares', l.id, { status: 'fomos' }); setForm({ ...l, status: 'fomos' }); }}><Check size={16} /> Fomos!</button>
          : <button className="btn leve" onClick={() => editar('lugares', l.id, { status: 'quero' })}><Heart size={16} /> Voltar</button>}</div></div>; };

  return <>
    <header className="topo"><div><a href="#/mais" className="voltar"><ArrowLeft size={18} /> Mais</a><h1>Lugares</h1></div>
      {st === 'quero' && L.length > 1 && <button className="mini sortear-m" onClick={sortear}><Shuffle size={15} /> {s ? 'Sortear outro' : 'Sortear'}</button>}</header>
    <Abas itens={[['quero', 'Queremos ir'], ['fomos', 'Já fomos']]} valor={st} mudar={v => { setSt(v); setSorteado(null); }} />
    <div className="pills scroll">{[['todos', 'Todos'], ...CAT_LUGARES.map(c => [c.id, c.nome])].map(([k, n]) => <button key={k} className={'pill' + (cat === k ? ' on' : '')} onClick={() => { setCat(k); setSorteado(null); }}>{n} <span className="mute">{k === 'todos' ? '' : t.lugares.filter(l => l.categoria === k && (st === 'fomos') === (l.status === 'fomos')).length || ''}</span></button>)}</div>
    {s && <Card l={s} destaque />}
    {L.filter(l => l.id !== sorteado).map(l => <Card key={l.id} l={l} />)}
    {!L.length && <div className="card"><Vazio icone={MapPin} titulo={st === 'fomos' ? 'Nenhum lugar visitado aqui' : 'Nada salvo aqui ainda'} texto="Viu um restaurante, bar ou passeio no Instagram? Salve com o +." /></div>}
    <button className="fab fab-lug" onClick={() => setForm({ categoria: cat === 'todos' ? 'comer' : cat, status: 'quero' })} aria-label="Adicionar"><Plus size={30} /></button>
    <Sheet aberto={!!form} fechar={() => setForm(null)} titulo="Lugar">
      {form && <Formulario key={form.id + form.status} campos={F_LUG} inicial={form} salvar={d => { form.id ? editar('lugares', form.id, d) : criar('lugares', d); setForm(null); }} apagar={form.id ? () => { remover('lugares', form); setForm(null); } : null} />}
    </Sheet>
  </>;
}
