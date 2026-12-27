import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, Pin, StickyNote, MapPin, Receipt, Luggage } from 'lucide-react';
import { useApp } from '../store.jsx';
import { Abas, AvatarSe, Check2, Formulario, Sheet, Vazio } from '../ui.jsx';
import { useRateio } from './Viagens.jsx';
import { brl, dataBR, hoje, iso, nomeMes, pad, pd, somaMes, ym } from '../util.js';
import { arrumarDatas } from './viagem-util.js';

export const F_EV = [{ k: 'titulo', label: 'O quê', req: true, ph: 'Ex.: Jantar com os amigos, dentista' }, { k: 'data', label: 'Dia', tipo: 'date', req: true },
  { k: 'hora', label: 'Hora (opcional)', tipo: 'time' }, { k: 'local', label: 'Onde', ph: 'Opcional' }, { k: 'user_id', label: 'De quem é', tipo: 'membro' }, { k: 'descricao', label: 'Detalhes', tipo: 'textarea' },
  { k: 'viagem', label: 'É uma viagem (abre os gastos para dividir)', tipo: 'bool', show: v => !v.temViagem }, { k: 'volta', label: 'Volta', tipo: 'date', show: v => v.viagem && !v.temViagem }];
export const F_REC = [{ k: 'texto', label: 'Recado', tipo: 'textarea', req: true, ph: 'Ex.: senha do Wi-Fi da casa da sua mãe, renovar seguro do carro em março…' },
  { k: 'importante', label: 'Importante (aparece no início)', tipo: 'bool' }, { k: 'user_id', label: 'Para quem', tipo: 'membro' }];
export const viagemDoEvento = (e, volta) => arrumarDatas({ nome: e.titulo, inicio: e.data, fim: volta || null });
const SEM = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];

export default function Agenda() {
  const { t, criar, editar, remover, membro } = useApp();
  const [aba, setAba] = useState(() => location.hash.includes('recados') ? 'recados' : 'agenda');
  useEffect(() => { const f = () => location.hash.includes('recados') && setAba('recados'); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  const [mes, setMes] = useState(ym(new Date()));
  const [dia, setDia] = useState(hoje());
  const [form, setForm] = useState(null);
  const fechar = () => setForm(null), rat = useRateio();
  const salvar = (r, item) => async ({ viagem, volta, temViagem, ...d }) => {
    fechar(); const novo = await (item?.id ? editar(r, item.id, d) : criar(r, d));
    if (novo?.id && viagem) rat.abrirOuCriar('evento_id', novo, viagemDoEvento(novo, volta));
  };

  const ini = pd(mes), offset = ini.getDay(), fim = new Date(ini.getFullYear(), ini.getMonth() + 1, 0).getDate();
  const celulas = [...Array(offset).fill(null), ...Array.from({ length: fim }, (_, i) => mes + '-' + pad(i + 1))];
  const evDia = d => t.eventos.filter(e => e.data === d), ctDia = d => t.contas.filter(c => c.vencimento === d && !c.pago);
  const lista = evDia(dia).sort((a, b) => (a.hora || '').localeCompare(b.hora || ''));
  const proximos = t.eventos.filter(e => e.data > dia).sort((a, b) => (a.data + (a.hora || '')).localeCompare(b.data + (b.hora || ''))).slice(0, 5);
  const recPend = t.lembretes.filter(l => !l.feito).sort((a, b) => b.importante - a.importante), recFeitos = t.lembretes.filter(l => l.feito);

  const Ev = ({ e, comData }) => <button className="row" onClick={() => setForm({ r: 'eventos', item: e })}>
    {comData ? <span className="dia"><b>{dataBR(e.data, { day: 'numeric' })}</b>{dataBR(e.data, { month: 'short' }).replace('.', '')}</span> : <span className="hora">{e.hora || 'Dia todo'}</span>}
    <span className="grow"><b className="t um">{e.titulo}</b>{(e.local || comData) && <small className="mute um">{comData ? (e.hora || 'Dia todo') : ''}{comData && e.local ? ' · ' : ''}{e.local && <><MapPin size={12} style={{ verticalAlign: -1 }} /> {e.local}</>}</small>}</span>
    <AvatarSe m={membro(e.user_id)} size={26} /></button>;

  return <>
    <header className="topo"><h1>Agenda e recados</h1></header>
    <Abas itens={[['agenda', 'Agenda do casal'], ['recados', 'Recados']]} valor={aba} mudar={setAba} />
    {aba === 'agenda' ? <>
      <div className="card cal">
        <div className="mes"><button className="ico" onClick={() => setMes(somaMes(mes, -1))} aria-label="Mês anterior"><ChevronLeft /></button><b>{nomeMes(mes)}</b><button className="ico" onClick={() => setMes(somaMes(mes, 1))} aria-label="Próximo mês"><ChevronRight /></button></div>
        <div className="cal-g">{SEM.map((s, i) => <span key={i} className="cal-s">{s}</span>)}
          {celulas.map((d, i) => d ? <button key={d} className={'cal-d' + (d === dia ? ' sel' : '') + (d === hoje() ? ' hj' : '')} onClick={() => setDia(d)} aria-label={dataBR(d, { day: 'numeric', month: 'long' })}>
            {Number(d.slice(8))}<span className="pts">{evDia(d).slice(0, 3).map(e => <i key={e.id} style={{ background: membro(e.user_id)?.cor || 'var(--age)' }} />)}{ctDia(d).length > 0 && <i style={{ background: 'var(--fin)' }} />}</span></button> : <span key={'v' + i} />)}</div>
        {mes !== ym(new Date()) && <button className="mini" onClick={() => { setMes(ym(new Date())); setDia(hoje()); }}>Voltar para hoje</button>}
      </div>
      <h2>{dia === hoje() ? 'Hoje' : dataBR(dia, { weekday: 'long', day: 'numeric', month: 'long' })}</h2>
      <div className="card">{lista.length || ctDia(dia).length ? <>{lista.map(e => <Ev key={e.id} e={e} />)}
        {ctDia(dia).map(c => <a key={c.id} href="#/financas" className="row link"><span className="hora"><Receipt size={18} color="var(--fin)" /></span><span className="grow"><b className="t">Vence: {c.descricao}</b></span><span className="val">{brl(c.valor)}</span></a>)}</>
        : <p className="vazio-l">Dia livre. Toque no + para marcar algo.</p>}</div>
      {proximos.length > 0 && <><h2>Depois</h2><div className="card">{proximos.map(e => <Ev key={e.id} e={e} comData />)}</div></>}
    </> : <>
      <div className="recados">{recPend.length ? recPend.map(l => <div key={l.id} className={'post' + (l.importante ? ' imp' : '')}>
        <button className="txt grow" onClick={() => setForm({ r: 'lembretes', item: l })}>{l.importante && <Pin size={16} />} {l.texto}</button>
        <div className="post-r"><AvatarSe m={membro(l.user_id)} size={24} /><span /><Check2 on={false} onClick={() => editar('lembretes', l.id, { feito: true })} label="Resolvido" /></div></div>)
        : <div className="card"><Vazio icone={StickyNote} titulo="Mural vazio" texto="Use para pontos importantes: senhas, documentos, combinados, ideias de presente…" /></div>}</div>
      {recFeitos.length > 0 && <details><summary>Resolvidos ({recFeitos.length})</summary><div className="card">{recFeitos.map(l => <div key={l.id} className="row feito"><Check2 on onClick={() => editar('lembretes', l.id, { feito: false })} label="Reabrir" /><span className="grow t">{l.texto}</span><button className="mini" onClick={() => remover('lembretes', l)}>Apagar</button></div>)}</div></details>}
    </>}
    <button className="fab fab-age" onClick={() => setForm(aba === 'agenda' ? { r: 'eventos', item: { data: dia } } : { r: 'lembretes', item: { importante: false } })} aria-label="Adicionar"><Plus size={30} /></button>
    <Sheet aberto={!!form} fechar={fechar} titulo={form?.r === 'eventos' ? 'Compromisso' : 'Recado'}>
      {form?.r === 'eventos' && form.item.id && rat.de('evento_id', form.item.id) && <button className="btn leve grande" onClick={() => rat.abrirOuCriar('evento_id', form.item)}><Luggage size={18} /> Ver gastos da viagem</button>}
      {form && <Formulario campos={form.r === 'eventos' ? F_EV : F_REC} inicial={form.r === 'eventos' ? { ...form.item, temViagem: !!(form.item.id && rat.de('evento_id', form.item.id)) } : form.item} salvar={salvar(form.r, form.item)} apagar={form.item?.id ? () => { fechar(); remover(form.r, form.item); } : null} />}
    </Sheet>
  </>;
}
