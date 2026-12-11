import { useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, BookOpen, ChefHat, ShoppingCart, Check, ExternalLink, Pencil, CalendarPlus, Sparkles } from 'lucide-react';
import { useApp } from '../store.jsx';
import { AvatarSe, Check2, Formulario, Sheet } from '../ui.jsx';
import { DIAS_CURTOS, hoje, linkSeguro, pd, quando, rotuloSemana, segunda, semana, somaDias } from '../util.js';
import { TIPOS_REF, nomeTipo, ordemTipo, lerLista, chave, RECEITAS_PRONTAS } from './cozinha.js';

const F_RECEITA = [{ k: 'nome', label: 'Nome', req: true, ph: 'Ex.: Strogonoff da vó' },
  { k: 'ingredientes', label: 'Ingredientes, um por linha', tipo: 'textarea', ph: '500 g de carne\n1 cebola\n1 caixinha de creme de leite' },
  { k: 'modo', label: 'Modo de preparo (opcional)', tipo: 'textarea' }, { k: 'link', label: 'Link da receita ou do vídeo (opcional)', tipo: 'url', ph: 'https://' }];
const sem = ({ id, household_id, created_at, updated_at, created_by, ...resto }) => resto;
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

// Na lista de compras: de qual refeição veio o item ("Strogonoff (ter)")
export function origemCompra(t, c) {
  const r = c.refeicao_id && t.refeicoes.find(x => x.id === c.refeicao_id);
  if (!r) return '';
  const q = quando(r.data);
  return `${r.titulo} (${q === 'hoje' || q === 'amanhã' ? q : DIAS_CURTOS[(pd(r.data).getDay() + 6) % 7].toLowerCase()})`;
}

export default function Cardapio() {
  const { t, membro } = useApp();
  const h = hoje();
  const [ini, setIni] = useState(() => segunda(h));
  const [ref, setRef] = useState(null);
  const [rec, setRec] = useState(null);
  const dias7 = semana(ini);
  const doDia = d => t.refeicoes.filter(r => r.data === d).sort((a, b) => ordemTipo(a.tipo) - ordemTipo(b.tipo));
  const status = r => { const lig = t.compras.filter(c => c.refeicao_id === r.id), falta = lig.filter(c => !c.feito).length; return { falta, comprados: lig.length - falta }; };
  const usos = id => t.refeicoes.filter(r => r.receita_id === id).length;
  const receitas = [...t.receitas].sort((a, b) => usos(b.id) - usos(a.id) || a.nome.localeCompare(b.nome));
  const planejadas = dias7.reduce((s, d) => s + doDia(d).length, 0);
  const tipoPadrao = d => {
    const tem = new Set(doDia(d).map(r => r.tipo));
    if (d === h && new Date().getHours() < 14 && !tem.has('almoco')) return 'almoco';
    return !tem.has('jantar') ? 'jantar' : !tem.has('almoco') ? 'almoco' : 'lanche';
  };
  const novo = (d, extra) => setRef({ data: d, tipo: tipoPadrao(d), ...extra });
  const proximoLivre = () => dias7.find(d => d >= h && !doDia(d).length) || (dias7.includes(h) ? h : dias7[0]);

  return <>
    <div className="card cd-sem">
      <button className="ico" onClick={() => setIni(somaDias(ini, -7))} aria-label="Semana anterior"><ChevronLeft /></button>
      <span className="grow"><b>{ini === segunda(h) ? 'Esta semana' : ini === somaDias(segunda(h), 7) ? 'Semana que vem' : rotuloSemana(ini)}</b>
        <small className="mute">{ini === segunda(h) || ini === somaDias(segunda(h), 7) ? rotuloSemana(ini) + ' · ' : ''}{planejadas ? plural(planejadas, 'refeição', 'refeições') : 'nada planejado'}</small></span>
      <button className="ico" onClick={() => setIni(somaDias(ini, 7))} aria-label="Próxima semana"><ChevronRight /></button>
    </div>

    <div className="card cd-dias">{dias7.map((d, i) => { const rs = doDia(d);
      return <div key={d} className={'cd-dia' + (d === h ? ' hj' : '') + (d < h ? ' passou' : '')}>
        <span className="dia"><b>{Number(d.slice(8))}</b>{d === h ? 'hoje' : DIAS_CURTOS[i].toLowerCase()}</span>
        <div className="cd-refs">{rs.length ? rs.map(r => { const st = status(r);
          return <button key={r.id} className="cd-ref" onClick={() => setRef(r)}><span className="grow">
            <small className="cd-tipo">{nomeTipo(r.tipo)}</small><b className="um">{r.titulo}</b>
            {(st.falta > 0 || st.comprados > 0) && <small className={'cd-st' + (st.falta ? '' : ' ok')}>{st.falta ? <><ShoppingCart size={12} /> {st.falta} na lista</> : <><Check size={12} /> tudo comprado</>}</small>}
          </span><AvatarSe m={membro(r.user_id)} size={24} /></button>; })
          : <button className="cd-livre" onClick={() => novo(d)}>{d < h ? 'Nada anotado' : 'Planejar'}</button>}</div>
        {rs.length > 0 && <button className="cd-add" onClick={() => novo(d)} aria-label={`Planejar mais uma refeição: ${DIAS_CURTOS[i]} ${Number(d.slice(8))}`}><Plus size={20} /></button>}
      </div>; })}</div>
    {ini !== segunda(h) && <button className="link-btn" onClick={() => setIni(segunda(h))}>Voltar para esta semana</button>}

    <h2><BookOpen size={20} /> Receitas</h2>
    <p className="mute dica">{receitas.length ? 'Toque para ver, mudar ou planejar.' : 'O que vocês planejarem fica guardado aqui, com os ingredientes.'}</p>
    <div className="acabou">{receitas.map(r => <button key={r.id} className="chip-a cd-rec" onClick={() => setRec(r)}><ChefHat size={14} /> {r.nome}</button>)}
      <button className="chip-a" onClick={() => setRec({})}><Plus size={14} /> Nova receita</button></div>

    <Sheet aberto={!!ref} fechar={() => setRef(null)} titulo={ref?.id ? 'Refeição' : 'Planejar refeição'}>
      {ref && <FormRefeicao item={ref} dias7={semana(ref.data)} fechar={() => setRef(null)} />}
    </Sheet>
    <Sheet aberto={!!rec} fechar={() => setRec(null)} titulo={rec?.id ? 'Receita' : 'Nova receita'}>
      {rec && <FormReceita item={rec} fechar={() => setRec(null)} planejar={r => { setRec(null); novo(proximoLivre(), { titulo: r.nome, receita_id: r.id, ingredientes: r.ingredientes || '' }); }} />}
    </Sheet>
  </>;
}

function FormReceita({ item, fechar, planejar }) {
  const { criar, editar, remover, avisar } = useApp();
  const salvar = async d => { fechar(); if (item.id) editar('receitas', item.id, d); else if (await criar('receitas', d)) avisar('Receita guardada.'); };
  return <div className="pilha">
    {item.id && <button className="btn grande" onClick={() => planejar(item)}><CalendarPlus size={20} /> Planejar esta receita</button>}
    <Formulario campos={F_RECEITA} inicial={item} salvar={salvar} apagar={item.id ? () => { fechar(); remover('receitas', item); } : null} />
  </div>;
}

function FormRefeicao({ item, dias7, fechar }) {
  const { t, perfil, criar, editar, remover, avisar } = useApp();
  const [v, setV] = useState(() => ({ tipo: 'jantar', user_id: null, receita_id: null, ...item, titulo: item.titulo || '', ingredientes: item.ingredientes || '' }));
  const [toques, setToques] = useState({});
  const [editIng, setEditIng] = useState(!item.ingredientes);
  const [guardar, setGuardar] = useState(true);
  const [ideia, setIdeia] = useState(null);
  const [conf, setConf] = useState(false);
  const set = (k, x) => setV(s => ({ ...s, [k]: x }));
  const receita = t.receitas.find(r => r.id === v.receita_id);

  // Sugestões: receitas da família (mais usadas primeiro) e, para começar, algumas receitas prontas
  const q = chave(v.titulo), salvos = new Set(t.receitas.map(r => chave(r.nome)));
  const usos = id => t.refeicoes.filter(r => r.receita_id === id).length;
  const escolhida = receita || (ideia && chave(ideia.nome) === q);
  const sugestoes = escolhida ? [] : [
    ...t.receitas.filter(r => !q || chave(r.nome).includes(q)).sort((a, b) => usos(b.id) - usos(a.id)).map(r => ({ r, salva: true })),
    ...RECEITAS_PRONTAS.filter(r => !salvos.has(chave(r.nome)) && (!q || chave(r.nome).includes(q))).map(r => ({ r }))
  ].slice(0, q ? 6 : 8);
  const escolher = ({ r, salva }) => {
    setV(s => ({ ...s, titulo: r.nome, receita_id: salva ? r.id : null, ingredientes: r.ingredientes || '' }));
    setIdeia(salva ? null : r); setEditIng(!r.ingredientes); setToques({});
  };
  const mudarTitulo = x => {
    const n = { ...v, titulo: x };
    if (v.receita_id && chave(x) !== chave(receita?.nome)) n.receita_id = null;
    const igual = !n.receita_id && !v.ingredientes.trim() && t.receitas.find(r => chave(r.nome) === chave(x));
    if (igual) { n.receita_id = igual.id; n.ingredientes = igual.ingredientes || ''; setEditIng(!igual.ingredientes); }
    setV(n);
    if (ideia && chave(x) !== chave(ideia.nome)) setIdeia(null);
  };

  // Cada ingrediente: já na lista, comprado, desta refeição (na lista) ou livre para marcar
  const pend = t.compras.filter(c => !c.feito);
  const ligados = item.id ? t.compras.filter(c => c.refeicao_id === item.id) : [];
  const ings = lerLista(v.ingredientes).map(i => {
    const meu = ligados.find(c => chave(c.nome) === i.k), outro = !meu && pend.find(c => chave(c.nome) === i.k);
    const st = meu ? (meu.feito ? 'comprado' : 'meu') : outro ? 'lista' : 'livre';
    const padrao = st === 'meu' || (st === 'livre' && !item.id && !i.basico && !i.opcional);
    return { ...i, st, meu, on: st === 'comprado' || st === 'lista' ? null : (i.k in toques ? toques[i.k] : padrao) };
  });
  const pegar = ings.filter(i => i.st === 'livre' && i.on), tirar = ings.filter(i => i.st === 'meu' && !i.on);
  const TAG = { lista: 'já está na lista', comprado: 'comprado', meu: 'na lista' };
  const podeGuardar = !v.receita_id && v.titulo.trim() && v.ingredientes.trim() && !salvos.has(q);
  const modo = receita?.modo || ideia?.modo, link = linkSeguro(receita?.link);

  const salvar = async e => {
    e.preventDefault();
    const titulo = v.titulo.trim(); if (!titulo) return;
    fechar();
    let receita_id = v.receita_id || null;
    if (podeGuardar && guardar) receita_id = (await criar('receitas', { nome: titulo, ingredientes: v.ingredientes.trim(), modo: ideia?.modo || null }))?.id || null;
    const dados = { data: v.data, tipo: v.tipo, titulo, receita_id, ingredientes: v.ingredientes.trim() || null, user_id: v.user_id ?? null };
    const r = item.id ? await editar('refeicoes', item.id, dados) : await criar('refeicoes', dados);
    if (!r) return;
    const novos = (await Promise.all(pegar.map(i => criar('compras', { nome: i.nome, qtd: i.qtd || null, categoria: i.secao, feito: false, refeicao_id: r.id })))).filter(Boolean);
    tirar.forEach(i => remover('compras', i.meu, true));
    const partes = [item.id ? `${titulo}: salvo` : `${titulo} no cardápio de ${quando(v.data)}`];
    if (novos.length) partes.push(`${plural(novos.length, 'item', 'itens')} na lista`);
    if (tirar.length) partes.push(`${plural(tirar.length, 'item saiu', 'itens saíram')} da lista`);
    avisar(partes.join(' · '), item.id ? null : () => { remover('refeicoes', r, true); novos.forEach(c => remover('compras', c, true)); });
  };

  // Apagar a refeição tira da lista o que era só dela (o que outra refeição também usa fica)
  const apagar = () => {
    if (!conf) return setConf(true);
    fechar();
    const outras = t.refeicoes.filter(r => r.id !== item.id && r.data >= hoje());
    const usa = c => outras.find(r => lerLista(r.ingredientes).some(i => i.k === chave(c.nome)));
    const sair = [];
    for (const c of ligados.filter(c => !c.feito)) { const o = usa(c); if (o) editar('compras', c.id, { refeicao_id: o.id }); else sair.push(c); }
    remover('refeicoes', item, true);
    sair.forEach(c => remover('compras', c, true));
    avisar(`${item.titulo} saiu do cardápio${sair.length ? ` · ${plural(sair.length, 'item saiu', 'itens saíram')} da lista` : ''}`, async () => {
      const nova = await criar('refeicoes', sem(item));
      sair.forEach(c => criar('compras', { ...sem(c), refeicao_id: nova?.id ?? null }));
    });
  };

  return <form className="form" onSubmit={salvar}>
    <div className="campo"><label htmlFor="f_titulo">O que vai ter?</label>
      <input id="f_titulo" value={v.titulo} onChange={e => mudarTitulo(e.target.value)} placeholder="Ex.: Strogonoff" required autoFocus={!item.id && !item.titulo} autoComplete="off" />
      {sugestoes.length > 0 && <div className="sugestoes">{sugestoes.map(s => <button type="button" key={(s.salva ? 'r' : 'p') + s.r.nome} className="sug" onClick={() => escolher(s)}>
        {s.salva ? <ChefHat size={14} /> : <Sparkles size={14} />} {s.r.nome}</button>)}</div>}
    </div>
    <div className="campo"><label>Dia</label><div className="pills compacta">{dias7.map((d, i) =>
      <button type="button" key={d} className={'pill' + (v.data === d ? ' on' : '')} onClick={() => set('data', d)}>{DIAS_CURTOS[i]} {Number(d.slice(8))}</button>)}</div></div>
    <div className="campo"><label>Refeição</label><div className="pills compacta">{TIPOS_REF.map(([k, n]) =>
      <button type="button" key={k} className={'pill' + (v.tipo === k ? ' on' : '')} onClick={() => set('tipo', k)}>{n}</button>)}</div></div>
    <div className="campo"><label>Quem cozinha</label><div className="pills compacta">{[...perfil.membros.map(m => [m.id, m.nome.split(' ')[0]]), [null, 'Os dois']].map(([id, n]) =>
      <button type="button" key={String(id)} className={'pill' + ((v.user_id ?? null) === id ? ' on' : '')} onClick={() => set('user_id', id)}>{n}</button>)}</div></div>

    {editIng && <div className="campo"><label htmlFor="f_ing">Ingredientes, um por linha</label>
      <textarea id="f_ing" value={v.ingredientes} onChange={e => set('ingredientes', e.target.value)} placeholder={'500 g de carne\n1 cebola\n1 caixinha de creme de leite'} /></div>}
    {ings.length > 0 && <div className="campo"><div className="cd-ing-t"><label>{editIng ? 'O que comprar' : 'Ingredientes'} <span className="mute">· marque o que falta</span></label>
        {!editIng && <button type="button" className="mini" onClick={() => setEditIng(true)}><Pencil size={14} /> Mudar</button>}</div>
      <div className="lista-ing">{ings.map(i => { const troca = () => setToques(s => ({ ...s, [i.k]: !i.on }));
        const tag = TAG[i.st] || (i.opcional ? 'opcional' : i.basico ? 'tem em casa?' : '');
        return <div key={i.k} className={'row' + (i.on === null ? ' fixo' : '')}>
          {i.on === null ? <span className="chk on fixo" aria-hidden="true"><Check size={16} strokeWidth={3.5} /></span> : <Check2 on={i.on} onClick={troca} label={(i.on ? 'Não comprar ' : 'Comprar ') + i.nome} cor="var(--com)" />}
          <button type="button" className="grow txt" onClick={i.on === null ? undefined : troca} disabled={i.on === null}><b className="t">{i.nome}</b>
            {(i.qtd || tag) && <small className="mute um">{[i.qtd, tag].filter(Boolean).join(' · ')}</small>}</button>
        </div>; })}</div></div>}
    {podeGuardar && <button type="button" className={'toggle' + (guardar ? ' on' : '')} onClick={() => setGuardar(!guardar)}><span className="tg"><Check size={14} /></span>Guardar nas receitas</button>}
    {(modo || link) && <details className="mais-op"><summary>Modo de preparo</summary>{modo && <p className="cd-modo">{modo}</p>}
      {link && <a className="mini" href={link} target="_blank" rel="noopener noreferrer"><ExternalLink size={14} /> Abrir a receita</a>}</details>}
    <div className="acts">
      {item.id && <button type="button" className="btn del" onClick={apagar}>{conf ? 'Confirmar' : 'Apagar'}</button>}
      <button className="btn">{pegar.length ? `Salvar e pôr ${pegar.length} na lista` : 'Salvar'}</button>
    </div>
  </form>;
}

// Para o Início e o Mais: o que tem hoje e a próxima refeição planejada
export function resumoCardapio(t, h = hoje()) {
  const hojeR = t.refeicoes.filter(r => r.data === h).sort((a, b) => ordemTipo(a.tipo) - ordemTipo(b.tipo));
  const falta = t.compras.filter(c => !c.feito && hojeR.some(r => r.id === c.refeicao_id)).length;
  const prox = t.refeicoes.filter(r => r.data >= h).sort((a, b) => a.data.localeCompare(b.data) || ordemTipo(a.tipo) - ordemTipo(b.tipo))[0] || null;
  return { hojeR, falta, prox };
}
