import { useState } from 'react';
import { ArrowLeft, Plus, Car, Gauge, Fuel, Wrench, Check, AlertTriangle } from 'lucide-react';
import { useApp } from '../store.jsx';
import { Abas, Check2, Formulario, Sheet, Vazio } from '../ui.jsx';
import { brl, brlCurto, dataBR, hoje, manutStatus, somaMeses, TIPOS_MANUT, ym } from '../util.js';

const F_CARRO = [{ k: 'nome', label: 'Apelido', req: true, ph: 'Ex.: Onix, carro da Ana' }, { k: 'modelo', label: 'Modelo', ph: 'Ex.: Chevrolet Onix 1.0 2021' },
  { k: 'placa', label: 'Placa' }, { k: 'km_atual', label: 'Quilometragem atual', tipo: 'number', req: true }];
const F_MANUT = [{ k: 'tipo', label: 'Tipo', tipo: 'select', opts: TIPOS_MANUT.map(t => [t.id, t.nome]) },
  { k: 'titulo', label: 'Descrição', ph: 'Ex.: Óleo 5W30 + filtro', show: v => v.tipo === 'outro' },
  { k: 'data_prevista', label: 'Vence em (data)', tipo: 'date' }, { k: 'km_previsto', label: 'Ou com quantos km', tipo: 'number', ph: 'Ex.: 45000' },
  { k: 'repetir_meses', label: 'Repetir a cada (meses)', tipo: 'number', ph: '0 = não repete' }, { k: 'repetir_km', label: 'Repetir a cada (km)', tipo: 'number', ph: '0 = não repete' },
  { k: 'valor', label: 'Valor estimado (R$)', tipo: 'money' }, { k: 'nota', label: 'Anotações', tipo: 'textarea', ph: 'Oficina, peça, telefone…' }];
const F_FEITA = [{ k: 'feito_em', label: 'Quando foi feito', tipo: 'date', req: true }, { k: 'km_feito', label: 'Com quantos km', tipo: 'number' },
  { k: 'valor', label: 'Quanto custou (R$)', tipo: 'money' }, { k: 'lancar', label: 'Lançar o gasto em Finanças', tipo: 'bool' }];
const F_ABAST = [{ k: 'data', label: 'Data', tipo: 'date', req: true }, { k: 'km', label: 'Km no painel', tipo: 'number', req: true },
  { k: 'litros', label: 'Litros', tipo: 'money', req: true, ph: 'Ex.: 38,5' }, { k: 'valor', label: 'Valor total (R$)', tipo: 'money', req: true },
  { k: 'posto', label: 'Posto', ph: 'Opcional' }, { k: 'tanque_cheio', label: 'Completei o tanque (para calcular o consumo)', tipo: 'bool' }, { k: 'lancar', label: 'Lançar o gasto em Finanças', tipo: 'bool' }];
const nomeTipo = m => m.tipo === 'outro' ? (m.titulo || 'Manutenção') : (TIPOS_MANUT.find(t => t.id === m.tipo)?.nome || m.titulo || 'Manutenção');

// Consumo: entre dois abastecimentos de tanque cheio, km rodados / litros colocados depois do primeiro
export function consumo(abs) {
  const L = [...abs].sort((a, b) => a.km - b.km), r = [];
  let ini = null, litros = 0;
  for (const a of L) { if (ini) litros += a.litros; if (a.tanque_cheio) { if (ini && litros > 0) r.push((a.km - ini.km) / litros); ini = a; litros = 0; } }
  return r.length ? r.reduce((s, x) => s + x, 0) / r.length : null;
}

export default function Carro() {
  const { t, criar, editar, remover, avisar } = useApp();
  const [selId, setSelId] = useState(null); const [aba, setAba] = useState('manut');
  const [form, setForm] = useState(null); // {tipo:'carro'|'manut'|'feita'|'abast'|'km', item}
  const v = t.veiculos.find(x => x.id === selId) || t.veiculos[0];
  const fechar = () => setForm(null);

  const criarCarro = async d => {
    fechar(); const novo = await criar('veiculos', d); if (!novo?.id) return; setSelId(novo.id);
    if (d.lembretes) for (const tp of TIPOS_MANUT.filter(x => x.id !== 'outro'))
      criar('manutencoes', { veiculo_id: novo.id, tipo: tp.id, repetir_meses: tp.meses, repetir_km: tp.km, km_previsto: tp.km ? (d.km_atual || 0) + tp.km : null, feito: false });
  };
  const concluir = async (m, d) => {
    fechar();
    await editar('manutencoes', m.id, { feito: true, feito_em: d.feito_em, km_feito: d.km_feito || null, valor: d.valor || m.valor });
    const prox = { veiculo_id: m.veiculo_id, tipo: m.tipo, titulo: m.titulo, repetir_meses: m.repetir_meses, repetir_km: m.repetir_km, valor: m.valor, nota: m.nota, feito: false,
      data_prevista: m.repetir_meses ? somaMeses(d.feito_em, m.repetir_meses) : null, km_previsto: m.repetir_km ? (d.km_feito || v.km_atual || 0) + m.repetir_km : null };
    if (prox.data_prevista || prox.km_previsto) await criar('manutencoes', prox);
    if (d.km_feito && d.km_feito > (v.km_atual || 0)) editar('veiculos', v.id, { km_atual: d.km_feito });
    if (d.lancar && d.valor) criar('lancamentos', { tipo: 'despesa', descricao: `${nomeTipo(m)} (${v.nome})`, valor: d.valor, categoria: 'Transporte', data: d.feito_em });
    avisar(prox.data_prevista || prox.km_previsto ? 'Feito! Já agendei a próxima.' : 'Feito!');
  };
  const abastecer = async d => {
    fechar(); const { lancar, ...dados } = d;
    await criar('abastecimentos', { ...dados, veiculo_id: v.id });
    if (d.km > (v.km_atual || 0)) editar('veiculos', v.id, { km_atual: d.km });
    if (lancar) criar('lancamentos', { tipo: 'despesa', descricao: `Combustível (${v.nome})`, valor: d.valor, categoria: 'Transporte', data: d.data });
  };

  if (!v) return <>
    <header className="topo"><div><a href="#/mais" className="voltar"><ArrowLeft size={18} /> Mais</a><h1>Carro</h1></div></header>
    <div className="card"><Vazio icone={Car} titulo="Cadastre o carro de vocês" texto="O app lembra de óleo, revisão, IPVA, licenciamento e seguro, por data ou por km, e calcula o consumo." />
      <button className="btn grande btn-car" onClick={() => setForm({ tipo: 'carro', item: { lembretes: true } })}><Plus size={20} /> Cadastrar carro</button></div>
    <Sheet aberto={!!form} fechar={fechar} titulo="Novo carro">{form && <Formulario campos={[...F_CARRO, { k: 'lembretes', label: 'Já criar os lembretes comuns (óleo, revisão, pneus, IPVA, licenciamento, seguro)', tipo: 'bool' }]} inicial={form.item} salvar={criarCarro} />}</Sheet>
  </>;

  const ms = t.manutencoes.filter(m => m.veiculo_id === v.id), abs = t.abastecimentos.filter(a => a.veiculo_id === v.id);
  const pend = ms.filter(m => !m.feito).map(m => ({ m, st: manutStatus(m, v) }));
  const ordem = x => x.st.atrasada ? 0 : x.st.breve ? 1 : 2;
  pend.sort((a, b) => ordem(a) - ordem(b) || (a.m.data_prevista || '9999').localeCompare(b.m.data_prevista || '9999') || (a.st.k ?? 1e9) - (b.st.k ?? 1e9));
  const feitas = ms.filter(m => m.feito).sort((a, b) => (b.feito_em || '').localeCompare(a.feito_em || ''));
  const kml = consumo(abs), mes = ym(new Date()), gastoMes = abs.filter(a => (a.data || '').slice(0, 7) === mes).reduce((s, a) => s + a.valor, 0);
  const atras = pend.filter(x => x.st.atrasada).length;

  return <>
    <header className="topo"><div><a href="#/mais" className="voltar"><ArrowLeft size={18} /> Mais</a><h1>Carro</h1></div>
      <button className="mini" onClick={() => setForm({ tipo: 'carro', item: {} })}><Plus size={14} /> Outro carro</button></header>
    {t.veiculos.length > 1 && <div className="pills scroll">{t.veiculos.map(x => <button key={x.id} className={'pill' + (x.id === v.id ? ' on' : '')} onClick={() => setSelId(x.id)}>{x.nome}</button>)}</div>}
    <div className="card carro-hero">
      <button className="txt grow" onClick={() => setForm({ tipo: 'carro', item: v })}><span className="obj-cat" style={{ color: 'var(--car)' }}>{v.placa || 'Sem placa'}</span><b className="obj-n">{v.nome}</b>{v.modelo && <small className="mute">{v.modelo}</small>}</button>
      <button className="km" onClick={() => setForm({ tipo: 'km', item: { km_atual: v.km_atual } })}><Gauge size={18} /><b>{(v.km_atual || 0).toLocaleString('pt-BR')}</b><small>km · atualizar</small></button>
    </div>
    <div className="indicadores dois" style={{ marginBottom: 14 }}>
      <div className="ind"><span>Manutenção</span><b className={atras ? 'neg' : ''}>{atras ? `${atras} atrasada${atras > 1 ? 's' : ''}` : 'Em dia'}</b><small>{pend.filter(x => x.st.breve).length} para os próximos 30 dias</small></div>
      <div className="ind"><span>Consumo médio</span><b>{kml ? kml.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' km/l' : '—'}</b><small>{brlCurto(gastoMes)} de combustível no mês</small></div>
    </div>
    <Abas itens={[['manut', 'Manutenção'], ['abast', 'Abastecimentos']]} valor={aba} mudar={setAba} />
    {aba === 'manut' ? <>
      <div className="card">{pend.length ? pend.map(({ m, st }) => <div key={m.id} className="row">
        <Check2 on={false} onClick={() => setForm({ tipo: 'feita', item: { ...m, feito_em: hoje(), km_feito: v.km_atual, lancar: true } })} label={'Feito: ' + nomeTipo(m)} cor="var(--car)" />
        <button className="grow txt" onClick={() => setForm({ tipo: 'manut', item: m })}><b className="t">{st.atrasada && <AlertTriangle size={15} color="var(--erro)" />}{nomeTipo(m)}</b>
          <small className={st.atrasada ? 'neg' : st.breve ? 'sol-t' : 'mute'}>{st.txt}{m.valor ? ` · ~${brlCurto(m.valor)}` : ''}</small></button></div>)
        : <Vazio icone={Wrench} titulo="Nada agendado" texto="Toque no + para adicionar óleo, revisão, IPVA…" />}</div>
      {feitas.length > 0 && <details><summary>Histórico ({feitas.length})</summary><div className="card">{feitas.map(m => <div key={m.id} className="row feito"><Check size={18} color="var(--ok)" />
        <span className="grow"><span className="t">{nomeTipo(m)}</span><small className="mute">{dataBR(m.feito_em)}{m.km_feito ? ` · ${m.km_feito.toLocaleString('pt-BR')} km` : ''}{m.valor ? ` · ${brl(m.valor)}` : ''}</small></span>
        <button className="mini" onClick={() => remover('manutencoes', m)}>Apagar</button></div>)}</div></details>}
    </> : <div className="card">{abs.length ? [...abs].sort((a, b) => b.km - a.km).map(a => <button key={a.id} className="row txt" style={{ flexDirection: 'row', alignItems: 'center' }} onClick={() => setForm({ tipo: 'abast', item: a })}>
        <Fuel size={20} color="var(--car)" /><span className="grow"><b className="t">{dataBR(a.data)} · {a.litros.toLocaleString('pt-BR')} L</b><small className="mute">{a.km.toLocaleString('pt-BR')} km{a.posto ? ` · ${a.posto}` : ''} · {brl(a.valor / (a.litros || 1))}/L</small></span><span className="val">{brl(a.valor)}</span></button>)
      : <Vazio icone={Fuel} titulo="Nenhum abastecimento" texto="Registre quando abastecer. Completando o tanque, o app calcula o consumo médio." />}</div>}
    <button className="fab fab-car" onClick={() => setForm(aba === 'manut' ? { tipo: 'manut', item: { tipo: 'oleo', repetir_meses: 12, repetir_km: 10000, km_previsto: (v.km_atual || 0) + 10000 } } : { tipo: 'abast', item: { data: hoje(), km: v.km_atual, tanque_cheio: true, lancar: true } })} aria-label="Adicionar"><Plus size={30} /></button>

    <Sheet aberto={!!form} fechar={fechar} titulo={form ? { carro: form.item.id ? 'Carro' : 'Novo carro', manut: 'Manutenção', feita: 'Marcar como feita', abast: 'Abastecimento', km: 'Quilometragem' }[form.tipo] : ''}>
      {form?.tipo === 'carro' && <Formulario campos={form.item.id ? F_CARRO : [...F_CARRO, { k: 'lembretes', label: 'Já criar os lembretes comuns', tipo: 'bool' }]} inicial={form.item}
        salvar={d => { if (form.item.id) { fechar(); editar('veiculos', form.item.id, d); } else criarCarro(d); }} apagar={form.item.id ? () => { fechar(); ms.forEach(m => remover('manutencoes', m, true)); abs.forEach(a => remover('abastecimentos', a, true)); remover('veiculos', v); setSelId(null); } : null} />}
      {form?.tipo === 'km' && <Formulario campos={[{ k: 'km_atual', label: 'Km que está no painel agora', tipo: 'number', req: true }]} inicial={{ ...form.item, id: 1 }} salvar={d => { fechar(); editar('veiculos', v.id, d); }} />}
      {form?.tipo === 'manut' && <Formulario campos={F_MANUT} inicial={form.item} salvar={d => { fechar(); form.item.id ? editar('manutencoes', form.item.id, d) : criar('manutencoes', { ...d, veiculo_id: v.id, feito: false }); }} apagar={form.item.id ? () => { fechar(); remover('manutencoes', form.item); } : null} />}
      {form?.tipo === 'feita' && <Formulario campos={F_FEITA} inicial={form.item} textoSalvar="Feito" salvar={d => concluir(form.item, d)} />}
      {form?.tipo === 'abast' && <Formulario campos={form.item.id ? F_ABAST.filter(c => c.k !== 'lancar') : F_ABAST} inicial={form.item} salvar={d => { if (form.item.id) { fechar(); editar('abastecimentos', form.item.id, d); } else abastecer(d); }} apagar={form.item.id ? () => { fechar(); remover('abastecimentos', form.item); } : null} />}
    </Sheet>
  </>;
}
