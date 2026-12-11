import { useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, Receipt, PiggyBank, ArrowDownCircle, ArrowUpCircle, Repeat, Target } from 'lucide-react';
import { useApp } from '../store.jsx';
import { Abas, Avatar, Barra, Check2, Formulario, Rosca, Sheet, Vazio } from '../ui.jsx';
import { brl, brlCurto, CAT_DESPESA, CAT_RECEITA, COR_CAT, dataBR, dias, financasDoMes, hoje, nomeMes, proxMes, somaMes, ym } from '../util.js';

const F_CONTA = [
  { k: 'descricao', label: 'Conta', req: true, ph: 'Ex.: Aluguel, luz, internet' }, { k: 'valor', label: 'Valor (R$)', tipo: 'money', req: true, ph: '0,00' },
  { k: 'vencimento', label: 'Vencimento', tipo: 'date', req: true }, { k: 'categoria', label: 'Categoria', tipo: 'select', opts: CAT_DESPESA },
  { k: 'responsavel_id', label: 'Quem paga', tipo: 'membro' }, { k: 'recorrente', label: 'Repete todo mês', tipo: 'bool' }, { k: 'pago', label: 'Já está paga', tipo: 'bool' }];
const F_LANC = [
  { k: 'tipo', label: 'Tipo', tipo: 'select', opts: [['despesa', 'Gasto'], ['receita', 'Entrada']] },
  { k: 'descricao', label: 'Descrição', req: true, ph: 'Ex.: Mercado do mês, salário' }, { k: 'valor', label: 'Valor (R$)', tipo: 'money', req: true, ph: '0,00' },
  { k: 'categoria', label: 'Categoria', tipo: 'select', opts: CAT_DESPESA, show: v => v.tipo !== 'receita' }, { k: 'categoria', label: 'Categoria', tipo: 'select', opts: CAT_RECEITA, show: v => v.tipo === 'receita' },
  { k: 'data', label: 'Data', tipo: 'date', req: true }, { k: 'user_id', label: 'De quem', tipo: 'membro' }];
const F_META = [{ k: 'nome', label: 'Meta', req: true, ph: 'Ex.: Viagem de férias, reserva de emergência' }, { k: 'alvo', label: 'Quanto queremos juntar (R$)', tipo: 'money', req: true },
  { k: 'atual', label: 'Já guardamos (R$)', tipo: 'money' }, { k: 'prazo', label: 'Até quando', tipo: 'date' }];
const F_ORC = [{ k: 'categoria', label: 'Categoria', tipo: 'select', opts: CAT_DESPESA }, { k: 'limite', label: 'Limite por mês (R$)', tipo: 'money', req: true }];
const corCat = c => COR_CAT[Math.max(0, CAT_DESPESA.indexOf(c)) % COR_CAT.length];

export default function Financas() {
  const { t, criar, editar, remover, membro, avisar } = useApp();
  const [mes, setMes] = useState(ym(new Date()));
  const [aba, setAba] = useState('resumo');
  const [form, setForm] = useState(null); // {r, item}
  const [aporte, setAporte] = useState(null);
  const f = financasDoMes(t, mes), ant = financasDoMes(t, somaMes(mes, -1));
  const fechar = () => setForm(null);

  const pagar = async c => {
    await editar('contas', c.id, { pago: !c.pago });
    if (!c.pago && c.recorrente) {
      const prox = proxMes(c.vencimento);
      if (!t.contas.some(x => x.descricao === c.descricao && x.vencimento === prox)) {
        await criar('contas', { descricao: c.descricao, valor: c.valor, categoria: c.categoria, responsavel_id: c.responsavel_id, recorrente: true, pago: false, vencimento: prox });
        avisar(`Paga! Já deixei a de ${dataBR(prox)} na lista.`);
      }
    }
  };
  const salvar = (r, item) => async d => { fechar(); item?.id ? await editar(r, item.id, d) : await criar(r, d); };
  const novo = () => setForm(aba === 'lanc' ? { r: 'lancamentos', item: { tipo: 'despesa', data: mes === ym(new Date()) ? hoje() : mes + '-01', categoria: 'Mercado' } }
    : aba === 'metas' ? { r: 'metas', item: {} } : { r: 'contas', item: { vencimento: mes === ym(new Date()) ? hoje() : mes + '-10', categoria: 'Contas de casa', recorrente: true } });
  const cats = Object.entries(f.porCat).sort((a, b) => b[1] - a[1]);

  return <>
    <header className="topo topo-mes"><h1>Finanças</h1>
      <div className="mes"><button className="ico" onClick={() => setMes(somaMes(mes, -1))} aria-label="Mês anterior"><ChevronLeft /></button><b>{nomeMes(mes)}</b><button className="ico" onClick={() => setMes(somaMes(mes, 1))} aria-label="Próximo mês"><ChevronRight /></button></div>
    </header>
    <Abas itens={[['resumo', 'Resumo'], ['contas', 'Contas'], ['lanc', 'Lançamentos'], ['metas', 'Metas']]} valor={aba} mudar={setAba} />

    {aba === 'resumo' && <>
      <div className="card hero-fin">
        <span>Saldo do mês</span><b className={'big' + (f.saldo < 0 ? ' neg' : '')}>{brl(f.saldo)}</b>
        <div className="duo"><div><ArrowUpCircle size={18} color="var(--ok)" /> Entrou <b>{brl(f.receitas)}</b></div><div><ArrowDownCircle size={18} color="var(--erro)" /> Saiu <b>{brl(f.despesas)}</b></div></div>
        {ant.despesas > 0 && <small className="mute">Gastos {f.despesas > ant.despesas ? `${Math.round((f.despesas / ant.despesas - 1) * 100)}% acima` : `${Math.round((1 - f.despesas / ant.despesas) * 100)}% abaixo`} do mês passado</small>}
      </div>
      <h2>Para onde foi o dinheiro</h2>
      <div className="card">{cats.length ? <div className="graf"><Rosca dados={cats.map(([c, v]) => [c, v, corCat(c)])} total={f.despesas} centro={brlCurto(f.despesas)} sub="gastos" />
        <ul className="legenda">{cats.slice(0, 7).map(([c, v]) => <li key={c}><i style={{ background: corCat(c) }} /><span className="grow">{c}</span><b>{brlCurto(v)}</b></li>)}</ul></div>
        : <Vazio icone={Receipt} titulo="Nada lançado ainda" texto="Registre gastos em Lançamentos ou marque contas como pagas." />}</div>
      <h2 className="h2-acao">Orçamento do mês <button className="mini" onClick={() => setForm({ r: 'orcamentos', item: { categoria: 'Mercado' } })}><Plus size={16} /> Limite</button></h2>
      <div className="card">{t.orcamentos.length ? t.orcamentos.map(o => { const g = f.porCat[o.categoria] || 0, p = g / (o.limite || 1) * 100;
        return <button key={o.id} className="orc" onClick={() => setForm({ r: 'orcamentos', item: o })}>
          <div className="orc-l"><b>{o.categoria}</b><span className={p > 100 ? 'neg' : 'mute'}>{brlCurto(g)} de {brlCurto(o.limite)}</span></div>
          <Barra p={p} cor={p > 100 ? 'var(--erro)' : p > 80 ? 'var(--sol)' : corCat(o.categoria)} /></button>; })
        : <p className="mute" style={{ margin: 4 }}>Defina um limite por categoria (ex.: Mercado R$ 1.500) e acompanhe aqui quanto já foi.</p>}</div>
    </>}

    {aba === 'contas' && <div className="card">{f.contas.length ? [...f.contas].sort((a, b) => a.pago - b.pago || a.vencimento.localeCompare(b.vencimento)).map(c => { const d = dias(c.vencimento);
      return <div key={c.id} className={'row' + (c.pago ? ' feito' : '')}>
        <Check2 on={c.pago} onClick={() => pagar(c)} label="Marcar como paga" cor="var(--fin)" />
        <button className="grow txt" onClick={() => setForm({ r: 'contas', item: c })}><b className="t">{c.descricao} {c.recorrente && <Repeat size={13} className="mute" />}</b>
          <small>{c.pago ? <span className="tag ok">Paga</span> : d < 0 ? <span className="tag erro">Atrasada</span> : d <= 3 ? <span className="tag sol">{d === 0 ? 'Vence hoje' : `Vence em ${d}d`}</span> : <span className="tag">{dataBR(c.vencimento)}</span>} {c.categoria}</small></button>
        <span className="val">{brl(c.valor)}</span><Avatar m={membro(c.responsavel_id)} size={26} /></div>; })
      : <Vazio icone={Receipt} titulo="Nenhuma conta neste mês" texto="Toque no + para cadastrar aluguel, luz, cartão… As que repetem já aparecem no mês seguinte quando você marca como paga." />}
      {f.contas.length > 0 && <div className="total"><span>Total do mês</span><b>{brl(f.contas.reduce((s, c) => s + c.valor, 0))}</b></div>}</div>}

    {aba === 'lanc' && <div className="card">{f.lanc.length ? [...f.lanc].sort((a, b) => b.data.localeCompare(a.data)).map(l => <button key={l.id} className="row txt" onClick={() => setForm({ r: 'lancamentos', item: l })}>
      {l.tipo === 'receita' ? <ArrowUpCircle color="var(--ok)" /> : <ArrowDownCircle color={corCat(l.categoria)} />}
      <span className="grow"><b className="t">{l.descricao}</b><small className="mute">{dataBR(l.data)} · {l.categoria}</small></span>
      <span className={'val' + (l.tipo === 'receita' ? ' pos' : '')}>{l.tipo === 'receita' ? '+' : '−'}{brl(l.valor)}</span><Avatar m={membro(l.user_id)} size={26} /></button>)
      : <Vazio icone={PiggyBank} titulo="Sem lançamentos" texto="Anote salários, compras no débito, Pix… tudo que entrou ou saiu." />}</div>}

    {aba === 'metas' && (t.metas.length ? t.metas.map(x => { const p = x.atual / (x.alvo || 1) * 100;
      return <div key={x.id} className="card meta">
        <button className="txt" onClick={() => setForm({ r: 'metas', item: x })}><Target size={22} color="var(--fin)" /><b className="t">{x.nome}</b>{x.prazo && <small className="mute">até {dataBR(x.prazo, { month: 'short', year: 'numeric' })}</small>}</button>
        <div className="meta-n"><b>{brl(x.atual)}</b><span className="mute">de {brl(x.alvo)}</span></div>
        <Barra p={p} cor="var(--fin)" /><div className="meta-r"><span className="mute">{Math.round(p)}% · faltam {brlCurto(Math.max(0, x.alvo - x.atual))}</span><button className="mini" onClick={() => setAporte(x)}><PiggyBank size={16} /> Guardar</button></div>
      </div>; }) : <div className="card"><Vazio icone={Target} titulo="Sonhos com prazo" texto="Viagem, carro, reserva de emergência: crie uma meta e vão guardando juntos." /></div>)}

    {aba !== 'resumo' && <button className="fab" onClick={novo} aria-label="Adicionar"><Plus size={30} /></button>}

    <Sheet aberto={!!form} fechar={fechar} titulo={form ? ({ contas: 'Conta', lancamentos: 'Lançamento', metas: 'Meta', orcamentos: 'Limite do orçamento' }[form.r]) : ''}>
      {form && <Formulario campos={{ contas: F_CONTA, lancamentos: F_LANC, metas: F_META, orcamentos: F_ORC }[form.r]} inicial={form.item}
        salvar={salvar(form.r, form.item)} apagar={form.item?.id ? () => { fechar(); remover(form.r, form.item); } : null} />}
    </Sheet>
    <Sheet aberto={!!aporte} fechar={() => setAporte(null)} titulo={'Guardar para ' + (aporte?.nome || '')}>
      {aporte && <Formulario campos={[{ k: 'v', label: 'Quanto vão guardar agora (R$)', tipo: 'money', req: true }]} textoSalvar="Guardar"
        salvar={({ v }) => { editar('metas', aporte.id, { atual: aporte.atual + v }); setAporte(null); avisar('Mais perto do objetivo!'); }} />}
    </Sheet>
  </>;
}
