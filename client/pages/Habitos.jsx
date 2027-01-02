import { useState } from 'react';
import { Plus, Minus, Check, Flame, ChevronLeft, ChevronRight, CalendarCheck2, Dumbbell, Footprints, Cigarette, GlassWater, BookOpen, Pill, Moon, Beer, Smartphone, Candy, Flower2, Apple, Star } from 'lucide-react';
import { useApp } from '../store.jsx';
import { Avatar, Check2, Formulario, Kpis, Sheet, Vazio } from '../ui.jsx';
import { DIAS_CURTOS, dataBR, hoje, nomeMes, pad, pd, semana, somaMes, ym } from '../util.js';
import { TIPOS_TREINO } from './treino-util.js';
import { conta, cumpriu, dec, habitosDe, media, menos, placarHoje, reduz, resumoHab, textoHab, textoMedia, textoSeq, treinosDoDia, vezesDia } from './habito-util.js';

const ICONES = { treino: [Dumbbell, '#e8590c', 'Exercício'], corrida: [Footprints, '#4a7dff', 'Caminhada ou corrida'], cigarro: [Cigarette, '#6b7280', 'Cigarro'], agua: [GlassWater, '#1590b8', 'Água'],
  leitura: [BookOpen, '#9b5cff', 'Leitura'], remedio: [Pill, '#e5484d', 'Remédio'], sono: [Moon, '#4c5bd4', 'Sono'], comida: [Apple, '#2b8a3e', 'Alimentação'], calma: [Flower2, '#d6409f', 'Bem-estar'],
  bebida: [Beer, '#b7791f', 'Bebida'], celular: [Smartphone, '#475569', 'Celular'], doce: [Candy, '#ff4fa3', 'Doce'], outro: [Star, '#0f9488', 'Outro'] };
const icone = k => ICONES[k] || ICONES.outro;
const SUGESTOES = [
  { nome: 'Academia', icone: 'treino', tipo: 'fazer', dias: 3, treino: 'academia' }, { nome: 'Cigarro', icone: 'cigarro', tipo: 'reduzir', limite: null },
  { nome: 'Beber água', icone: 'agua', tipo: 'fazer', dias: 7, vezes: 8 }, { nome: 'Ler', icone: 'leitura', tipo: 'fazer', dias: 7 },
  { nome: 'Dormir cedo', icone: 'sono', tipo: 'fazer', dias: 5 }, { nome: 'Doce', icone: 'doce', tipo: 'reduzir', limite: 1 }
];
const CAMPOS = [
  { k: 'nome', label: 'Nome', req: true, ph: 'Ex.: Academia, cigarro, leitura' },
  { k: 'tipo', label: 'O que você quer', tipo: 'select', opts: [['fazer', 'Fazer mais'], ['reduzir', 'Diminuir ou parar']] },
  { k: 'dias', label: 'Quantos dias por semana', tipo: 'select', opts: [1, 2, 3, 4, 5, 6].map(n => [n, String(n)]).concat([[7, 'Todo dia']]), show: v => v.tipo === 'fazer' },
  { k: 'treino', label: 'Juntar com a área Treino', tipo: 'select', opts: [['', 'Não'], ['tudo', 'Qualquer treino'], ...TIPOS_TREINO.filter(x => x[0] !== 'outro')], show: v => v.tipo === 'fazer' && ['treino', 'corrida'].includes(v.icone) },
  { k: 'vezes', label: 'Quantas vezes no dia', tipo: 'number', ph: '1', show: v => v.tipo === 'fazer' && !(v.treino && ['treino', 'corrida'].includes(v.icone)) },
  { k: 'meta', label: 'Meta', tipo: 'select', opts: [['contar', 'Só contar'], ['max', 'Limite por dia'], ['zero', 'Parar de vez']], show: v => v.tipo === 'reduzir' },
  { k: 'limite', label: 'No máximo quantas vezes por dia', tipo: 'number', ph: 'Ex.: 5', show: v => v.tipo === 'reduzir' && v.meta === 'max' },
  { k: 'icone', label: 'Ícone', tipo: 'select', opts: Object.entries(ICONES).map(([k, [I, , n]]) => [k, <I size={20} role="img" aria-label={n} />]) },
  { k: 'user_id', label: 'De quem é (em "Os dois", cada um faz o seu check-in)', tipo: 'membro' }
];
const paraForm = h => ({ ...h, dias: h.dias || 7, vezes: h.vezes || 1, treino: h.treino || '', meta: h.limite == null ? 'contar' : h.limite === 0 ? 'zero' : 'max', limite: h.limite || '' });
const doForm = ({ meta, ...d }) => {
  const r = d.tipo === 'reduzir', treino = !r && ['treino', 'corrida'].includes(d.icone) && d.treino ? d.treino : null;
  return { nome: d.nome.trim(), tipo: d.tipo, icone: d.icone, user_id: d.user_id ?? null, treino, dias: r ? null : d.dias, vezes: r || treino ? 1 : Math.max(1, d.vezes || 1),
    limite: !r || meta === 'contar' ? null : meta === 'zero' ? 0 : d.limite > 0 ? d.limite : null };
};
export const IconeHab = ({ h, size = 40 }) => { const [I, cor] = icone(h.icone); return <span className="hab-ico" style={{ background: cor, width: size, height: size }}><I size={size * .52} color="#fff" /></span>; };

// Check-in de um dia: q = quantidade, null = tirar o check-in. Hábito ligado ao Treino cria ou tira o treino daquele dia
export function useCheckin() {
  const { t, perfil, criar, remover, marcarHabito, avisar } = useApp(), eu = perfil.user.id;
  return async (h, d, q) => {
    if (d > hoje()) return;
    if (!h.treino) return marcarHabito(h.id, eu, d, q);
    const ja = treinosDoDia(t, h, eu, d);
    if (q != null) { if (!ja.length) await criar('treinos', { data: d, user_id: eu, tipo: h.treino === 'tudo' ? 'outro' : h.treino }); return; }
    // Treino com detalhes ou feito junto não some com um toque aqui
    if (ja.some(x => x.user_id == null || x.duracao || x.distancia || x.nota || x.ficha_id) || ja.length > 1) return avisar('Esse dia tem treino com detalhes. Mude na área Treino.');
    if (ja[0] && typeof ja[0].id === 'number') remover('treinos', ja[0]);
  };
}

const Contador = ({ h, q, mudar }) => <div className="hab-cont">
  <button className="hab-b" onClick={() => mudar(menos(q))} disabled={q == null} aria-label={`Tirar um: ${h.nome}`}><Minus size={18} /></button>
  <b className={reduz(h) && q != null && !cumpriu(h, q) ? 'neg' : ''}>{q ?? '–'}{!reduz(h) && <small>/{vezesDia(h)}</small>}</b>
  <button className="hab-b mais" onClick={() => mudar((q || 0) + 1)} aria-label={`Mais um: ${h.nome}`}><Plus size={20} /></button></div>;

const classe = (h, q) => q == null ? '' : cumpriu(h, q) ? ' on' : reduz(h) ? ' mal' : ' meio';
const conteudo = (h, q, n) => q == null ? n : conta(h) ? q : cumpriu(h, q) ? <Check size={15} strokeWidth={3.5} /> : n;

export default function Habitos() {
  const { t, perfil, criar, editar, remover, avisar } = useApp();
  const [form, setForm] = useState(null);
  const [det, setDet] = useState(null); // { id, dia }
  const checkin = useCheckin();
  const eu = perfil.user.id, h0 = hoje(), dias7 = semana(h0), p = placarHoje(t, eu, h0);
  const outros = perfil.membros.filter(m => m.id !== eu).map(m => [m, habitosDe(t, m.id)]).filter(([, l]) => l.length);
  const aberto = det && t.habitos.find(x => x.id === det.id);
  const usados = new Set(p.lista.map(([h]) => h.nome.toLowerCase())), sug = SUGESTOES.filter(s => !usados.has(s.nome.toLowerCase()));
  const novo = (s = { tipo: 'fazer', icone: 'outro', dias: 7 }) => setForm({ user_id: eu, ...s });
  const salvar = async d => {
    const f = form, dados = doForm(d); setForm(null);
    if (f.id) return editar('habitos', f.id, dados);
    if (await criar('habitos', dados)) avisar('Criado! Agora é só fazer o check-in.');
  };
  const apagar = async () => { const f = form; setForm(null); setDet(null); await remover('habitos', f, true); avisar('Hábito apagado.'); };
  const Sugestoes = () => sug.length > 0 && <div className="sugestoes hab-sug">{sug.map(s => { const [I, cor] = icone(s.icone);
    return <button key={s.nome} className="sug" onClick={() => novo(s)}><I size={16} style={{ color: cor }} /> {s.nome}</button>; })}</div>;

  return <>
    <header className="topo"><div><h1>Hábitos</h1>{p.total > 0 && <span className="mute">{p.feitos === p.total ? 'Check-in de hoje completo!' : `Check-in de hoje: ${p.feitos} de ${p.total}`}</span>}</div>
      <a href="#/perfil" className="membros">{perfil.membros.map(m => <Avatar key={m.id} m={m} size={34} />)}</a></header>

    {!p.total && <div className="card"><Vazio icone={CalendarCheck2} titulo="O que você quer acompanhar?" texto="Crie um hábito para fazer mais ou para diminuir, e marque todo dia com um toque." /><Sugestoes /></div>}

    {p.lista.map(([h, r]) => <div key={h.id} className="card hab">
      <div className="hab-top"><button className="hab-nome" onClick={() => setDet({ id: h.id, dia: h0 })}><IconeHab h={h} />
        <span className="grow"><b className="t um">{h.nome}</b><small className="mute um">{textoHab(h, r)}</small></span></button>
        {conta(h) ? <Contador h={h} q={r.q} mudar={q => checkin(h, h0, q)} />
          : <button className={'hab-ok' + (r.ok ? ' on' : '')} aria-pressed={r.ok} aria-label={`${h.nome}: check-in de hoje`} onClick={() => checkin(h, h0, r.ok ? null : 1)}><Check size={24} strokeWidth={3} /></button>}</div>
      <div className="hab-dias">{dias7.map((d, i) => { const q = r.m.get(d);
        return <button key={d} disabled={d > h0} className={'hab-d' + classe(h, q) + (d === h0 ? ' hj' : '')} aria-label={`${DIAS_CURTOS[i]}, ${h.nome}: ${q == null ? 'sem check-in' : conta(h) ? q : 'feito'}`}
          onClick={() => conta(h) ? setDet({ id: h.id, dia: d }) : checkin(h, d, cumpriu(h, q) ? null : 1)}><small>{DIAS_CURTOS[i][0]}</small><i>{conteudo(h, q, '')}</i></button>; })}</div>
      {(r.seq >= 2 || reduz(h)) && <div className="hab-pe">{r.seq >= 2 && <span className="nw"><Flame size={15} /> {textoSeq(h, r.seq)}</span>}
        {reduz(h) && r.media != null && <small className="mute">{textoMedia(r)}</small>}
        {reduz(h) && r.q == null && <button className="mini" onClick={() => checkin(h, h0, 0)}><Check size={14} /> Nenhum hoje</button>}</div>}
    </div>)}

    <button className="btn leve grande hab-novo" onClick={() => novo()}><Plus size={20} /> Novo hábito</button>

    {outros.map(([m, l]) => <div key={m.id}><h2><Avatar m={m} size={28} /> {m.nome.split(' ')[0]}</h2><div className="card">{l.map(h => { const r = resumoHab(t, h, m.id, h0);
      return <div key={h.id} className="row"><IconeHab h={h} size={34} /><span className="grow"><b className="t um">{h.nome}</b><small className="mute um">{textoHab(h, r)}</small></span>
        <span className="hab-mini" aria-hidden="true">{dias7.map(d => <i key={d} className={classe(h, r.m.get(d)).trim()} />)}</span></div>; })}</div></div>)}

    <Sheet aberto={!!aberto && !form} fechar={() => setDet(null)} titulo={aberto?.nome || ''}>
      {aberto && <Detalhe key={aberto.id} h={aberto} diaInicial={det.dia} checkin={checkin} editar={() => setForm(aberto)} />}
    </Sheet>
    <Sheet aberto={!!form} fechar={() => setForm(null)} titulo={form?.id ? 'Editar hábito' : 'Novo hábito'}>
      {form && <>{!form.id && p.total > 0 && <Sugestoes />}
        <Formulario key={form.id || form.nome || 'novo'} campos={CAMPOS} inicial={paraForm(form)} salvar={salvar} textoSalvar={form.id ? 'Salvar' : 'Criar'} apagar={form.id ? apagar : null} /></>}
    </Sheet>
  </>;
}

// Histórico do mês: toque num dia para marcar ou corrigir
function Detalhe({ h, diaInicial, checkin, editar }) {
  const { t, perfil } = useApp(), hj = hoje();
  const [dia, setDia] = useState(diaInicial), [mes, setMes] = useState(diaInicial.slice(0, 7));
  const r = resumoHab(t, h, perfil.user.id, hj), q = r.m.get(dia), atual = ym(new Date());
  const ini = pd(mes), vazios = (ini.getDay() + 6) % 7, n = new Date(ini.getFullYear(), ini.getMonth() + 1, 0).getDate();
  const ds = Array.from({ length: n }, (_, i) => `${mes}-${pad(i + 1)}`), regs = ds.filter(d => r.m.has(d)), ok = regs.filter(d => cumpriu(h, r.m.get(d))).length;
  const total = regs.reduce((s, d) => s + r.m.get(d), 0), med = regs.length ? media(r.m, ds[n - 1], n) : null;
  const doMes = mes === atual ? 'Neste mês' : 'No mês';
  return <div className="pilha">
    <Kpis cor="var(--hab)" itens={reduz(h)
      ? [{ t: doMes, v: total, s: total === 1 ? 'vez' : 'vezes' }, { t: 'Média', v: med == null ? '–' : dec(med), s: 'por dia' }, h.limite != null ? { t: 'Sequência', v: r.seq, s: r.seq === 1 ? 'dia' : 'dias' } : { t: 'Check-ins', v: regs.length, s: regs.length === 1 ? 'dia' : 'dias' }]
      : [{ t: doMes, v: ok, s: ok === 1 ? 'dia' : 'dias' }, { t: 'Na semana', v: `${r.feitos}/${h.dias || 7}`, s: 'dias' }, { t: 'Sequência', v: r.seq, s: textoSeq(h, r.seq).split(' ')[1] }]} />
    <div className="card cal hab-cal">
      <div className="mes"><button className="ico" onClick={() => setMes(somaMes(mes, -1))} aria-label="Mês anterior"><ChevronLeft size={22} /></button><b>{nomeMes(mes)}</b>
        <button className="ico" disabled={mes >= atual} onClick={() => setMes(somaMes(mes, 1))} aria-label="Próximo mês"><ChevronRight size={22} /></button></div>
      <div className="cal-g">{DIAS_CURTOS.map(d => <span key={d} className="cal-s">{d[0]}</span>)}{Array.from({ length: vazios }, (_, i) => <span key={'v' + i} />)}
        {ds.map(d => { const x = r.m.get(d); return <button key={d} disabled={d > hj} onClick={() => setDia(d)} aria-pressed={d === dia} aria-label={`${dataBR(d)}: ${x == null ? 'sem check-in' : conta(h) ? x : 'feito'}`}
          className={'hab-d' + classe(h, x) + (d === hj ? ' hj' : '') + (d === dia ? ' sel' : '')}><i>{conteudo(h, x, Number(d.slice(8)))}</i></button>; })}</div>
      <div className="hab-dia"><span className="grow"><b className="t">{dia === hj ? 'Hoje' : dataBR(dia, { weekday: 'long', day: 'numeric', month: 'short' }).replace('.', '')}</b>
        <small className="mute">{q == null ? 'Sem check-in' : reduz(h) ? (q === 0 ? 'Nenhum' : `${q} ${q === 1 ? 'vez' : 'vezes'}`) : cumpriu(h, q) ? 'Feito' : `${q} de ${vezesDia(h)}`}</small></span>
        {reduz(h) && q == null && <button className="mini" onClick={() => checkin(h, dia, 0)}>Nenhum</button>}
        {conta(h) ? <Contador h={h} q={q} mudar={x => checkin(h, dia, x)} /> : <Check2 on={cumpriu(h, q)} cor="var(--hab)" label="Check-in do dia" onClick={() => checkin(h, dia, cumpriu(h, q) ? null : 1)} />}</div>
    </div>
    {h.treino && <p className="mute dica hab-dica">Este hábito usa os treinos da área <a href="#/treino">Treino</a>: marcar aqui aparece lá, e o que você anota lá conta aqui.</p>}
    <button className="btn leve" onClick={editar}>Editar hábito</button>
  </div>;
}

// Início: um toque em cada hábito faz o check-in do dia
export function CheckinInicio() {
  const { t, perfil, avisar } = useApp(), checkin = useCheckin(), hj = hoje(), p = placarHoje(t, perfil.user.id, hj);
  if (!p.total) return null;
  const tocar = (h, r) => {
    if (!conta(h)) return checkin(h, hj, r.ok ? null : 1);
    const n = (r.q || 0) + 1;
    checkin(h, hj, n); avisar(`${h.nome}: ${n} hoje`, () => checkin(h, hj, r.q ?? null));
  };
  return <><h2 className="h2-acao">Check-in de hoje<a href="#/habitos" className="mini">{p.feitos} de {p.total}<ChevronRight size={16} /></a></h2>
    <div className="card hab-home">{p.lista.map(([h, r]) => <button key={h.id} className="hab-hb" onClick={() => tocar(h, r)} aria-pressed={conta(h) ? undefined : r.ok} aria-label={conta(h) ? `${h.nome}: ${r.q ?? 0} hoje, somar um` : `${h.nome}: check-in de hoje`}>
      <span className={'hab-hi' + (r.marcado ? ' on' : '')}><IconeHab h={h} size={50} />
        <i className={reduz(h) && r.q != null && !r.ok ? 'mal' : r.marcado ? 'on' : ''}>{conta(h) ? (r.q ?? <Plus size={13} strokeWidth={3.5} />) : r.ok && <Check size={13} strokeWidth={4} />}</i></span>
      <small className="um">{h.nome}</small></button>)}</div></>;
}
