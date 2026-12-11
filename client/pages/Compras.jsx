import { useEffect, useState } from 'react';
import { Plus, ShoppingBasket, PackageOpen, Trash2, Pencil } from 'lucide-react';
import { useApp } from '../store.jsx';
import { Abas, Check2, Formulario, Sheet, Vazio } from '../ui.jsx';
import { CAT_COMPRAS } from '../util.js';
import Cardapio, { origemCompra } from './Cardapio.jsx';

const F_ITEM = [{ k: 'nome', label: 'Item', req: true }, { k: 'qtd', label: 'Quantidade', ph: 'Ex.: 2 pacotes' }, { k: 'categoria', label: 'Seção', tipo: 'select', opts: CAT_COMPRAS }];
const norm = s => s.trim().toLowerCase();

// Põe na lista e guarda nos itens frequentes. Usado aqui e no atalho "Compra" da tela inicial
export function useCompras() {
  const { t, criar, avisar } = useApp();
  const pend = t.compras.filter(c => !c.feito);
  const naLista = new Set(pend.map(c => norm(c.nome)));
  const acabou = t.despensa.filter(d => !naLista.has(norm(d.nome))).sort((a, b) => a.nome.localeCompare(b.nome));
  const adicionar = (n, c) => {
    n = n.trim(); if (!n) return false;
    if (naLista.has(norm(n))) { avisar(`${n} já está na lista`); return false; }
    criar('compras', { nome: n, categoria: c, feito: false });
    if (!t.despensa.some(d => norm(d.nome) === norm(n))) criar('despensa', { nome: n, categoria: c });
    return true;
  };
  return { pend, acabou, adicionar };
}

export function AddCompra({ rapido }) {
  const { avisar } = useApp();
  const { adicionar } = useCompras();
  const [nome, setNome] = useState(''); const [cat, setCat] = useState('Mercado');
  const enviar = e => { e.preventDefault(); const n = nome.trim(); if (adicionar(n, cat)) { setNome(''); if (rapido) avisar(`${n} na lista`); } };
  return <form className="card add" onSubmit={enviar}>
    <div className="add-l"><input value={nome} onChange={e => setNome(e.target.value)} placeholder="O que está faltando?" aria-label="Novo item" enterKeyHint="done" autoFocus={rapido} /><button className="btn" aria-label="Adicionar"><Plus /></button></div>
    <div className="pills scroll compacta">{CAT_COMPRAS.map(c => <button type="button" key={c} className={'pill' + (c === cat ? ' on' : '')} onClick={() => setCat(c)}>{c}</button>)}</div>
  </form>;
}

// Itens que já foram comprados antes: um toque devolve para a lista
export function Acabou({ editavel }) {
  const { remover, avisar } = useApp();
  const { acabou, adicionar } = useCompras();
  const [ed, setEd] = useState(false);
  if (!acabou.length) return null;
  return <>
    <h2 className="h2-acao"><span><PackageOpen size={20} /> Acabou alguma coisa?</span>{editavel && <button className="mini" onClick={() => setEd(!ed)}>{ed ? 'Pronto' : <><Pencil size={14} /> Editar</>}</button>}</h2>
    <p className="mute dica">{ed ? 'Toque para tirar dos itens frequentes.' : 'Um toque coloca de volta na lista.'}</p>
    <div className="acabou">{acabou.map(d => <button key={d.id} className={'chip-a' + (ed ? ' rem' : '')} onClick={() => ed ? remover('despensa', d) : adicionar(d.nome, d.categoria) && avisar(`${d.nome} voltou para a lista`)}>{ed ? <Trash2 size={14} /> : <Plus size={14} />} {d.nome}</button>)}</div>
  </>;
}

const abaDoHash = () => location.hash.includes('cardapio') ? 'cardapio' : 'lista';

// Uma aba só para comprar: a lista e o cardápio da semana (que enche a lista)
export default function Compras() {
  const [aba, setAba] = useState(abaDoHash);
  useEffect(() => { const f = () => setAba(abaDoHash()); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  const mudar = k => { setAba(k); history.replaceState(null, '', k === 'cardapio' ? '#/compras/cardapio' : '#/compras'); };
  const { pend } = useCompras();
  return <>
    <header className="topo"><h1>Compras</h1>{aba === 'lista' && <span className="contador">{pend.length}</span>}</header>
    <Abas itens={[['lista', 'Lista de compras'], ['cardapio', 'Cardápio da semana']]} valor={aba} mudar={mudar} />
    {aba === 'cardapio' ? <Cardapio /> : <Lista />}
  </>;
}

function Lista() {
  const { t, criar, editar, remover, avisar } = useApp();
  const { pend } = useCompras();
  const [form, setForm] = useState(null);
  const carrinho = t.compras.filter(c => c.feito);
  const limpar = () => { const it = [...carrinho]; it.forEach(i => remover('compras', i, true)); avisar(`${it.length} ite${it.length > 1 ? 'ns' : 'm'} tirado${it.length > 1 ? 's' : ''} da lista`, () => it.forEach(({ id, household_id, created_at, updated_at, ...r }) => criar('compras', r))); };
  const grupos = CAT_COMPRAS.map(c => [c, pend.filter(i => (i.categoria || 'Outros') === c)]).filter(g => g[1].length);

  return <>
    <AddCompra />
    <Acabou editavel />

    <h2>Para comprar</h2>
    {grupos.length ? <div className="card">{grupos.map(([c, itens]) => <div key={c} className="grupo"><div className="grupo-t">{c}<span>{itens.length}</span></div>
      {itens.map(i => <div key={i.id} className="row">
        <Check2 on={false} onClick={() => editar('compras', i.id, { feito: true })} label={'Peguei ' + i.nome} cor="var(--com)" />
        <button className="grow txt" onClick={() => setForm(i)}><b className="t">{i.nome}</b>{(i.qtd || origemCompra(t, i)) && <small className="mute um">{[i.qtd, origemCompra(t, i)].filter(Boolean).join(' · ')}</small>}</button></div>)}</div>)}</div>
      : <div className="card"><Vazio icone={ShoppingBasket} titulo="Lista zerada" texto="Escreva acima ou toque num item frequente quando algo acabar." /></div>}

    {carrinho.length > 0 && <><h2 className="h2-acao">No carrinho <button className="mini" onClick={limpar}><Trash2 size={14} /> Limpar</button></h2>
      <div className="card">{carrinho.map(i => <div key={i.id} className="row feito"><Check2 on onClick={() => editar('compras', i.id, { feito: false })} label="Desmarcar" cor="var(--com)" /><span className="grow t">{i.nome}</span></div>)}</div></>}

    <Sheet aberto={!!form} fechar={() => setForm(null)} titulo="Item">
      {form && <Formulario campos={F_ITEM} inicial={form} salvar={d => { editar('compras', form.id, d); setForm(null); }} apagar={() => { remover('compras', form); setForm(null); }} />}
    </Sheet>
  </>;
}
