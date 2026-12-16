import { useState } from 'react';
import { Check, ClipboardList, AlertTriangle } from 'lucide-react';
import { dataBR } from '../util.js';

export const CONDICOES = ['Hipertensão', 'Diabetes', 'Cardiopatia', 'Marca-passo', 'Osteoporose', 'Artrose', 'Hérnia de disco', 'AVC', 'Trombose', 'Labirintite', 'Câncer', 'Gestante', 'Fibromialgia', 'Depressão/ansiedade'];
const TIPOS_DOR = ['Pontada', 'Queimação', 'Latejante', 'Peso', 'Formigamento', 'Choque', 'Rigidez'];

// Seções da ficha: [chave, rótulo, tipo, placeholder]
const SECOES = [
  ['Identificação', [['nascimento', 'Data de nascimento', 'date'], ['profissao', 'Profissão', 'text'], ['medico', 'Médico que acompanha', 'text', 'Nome e especialidade'], ['emergencia', 'Contato de emergência', 'text', 'Nome e telefone']]],
  ['Queixa', [['queixa', 'Queixa principal', 'area', 'O que trouxe a cliente até aqui'], ['inicio', 'Desde quando', 'text', 'Ex.: há 3 meses, depois de uma queda'], ['historia', 'História da queixa', 'area', 'Como começou, o que já tentou, diagnóstico'],
    ['dor_nivel', 'Nível de dor (0 a 10)', 'escala'], ['dor_local', 'Onde dói', 'text', 'Ex.: lombar, joelho direito'], ['dor_tipo', 'Como é a dor', 'multi', TIPOS_DOR], ['piora', 'O que piora', 'text'], ['melhora', 'O que melhora', 'text']]],
  ['Saúde', [['condicoes', 'Condições de saúde', 'multi', CONDICOES], ['cirurgias', 'Cirurgias', 'area', 'Qual e quando'], ['medicamentos', 'Medicamentos em uso', 'area'], ['alergias', 'Alergias', 'text'], ['exames', 'Exames', 'area', 'Raio-X, ressonância, laudos…'], ['pressao', 'Pressão arterial na avaliação', 'text', 'Ex.: 12/8']]],
  ['Hábitos', [['atividade', 'Atividade física', 'text', 'Qual e quantas vezes por semana'], ['sono', 'Sono', 'text', 'Dorme bem? Quantas horas?'], ['fuma', 'Fuma', 'bool'], ['agua', 'Bebe água suficiente', 'bool']]],
  ['Plano', [['objetivos', 'Objetivos do tratamento', 'area', 'O que a cliente quer conseguir'], ['conduta', 'Conduta / plano de tratamento', 'area'], ['observacoes', 'Observações', 'area']]]
];

export const temAnamnese = a => !!a && Object.entries(a).some(([k, v]) => k !== 'atualizado_em' && (Array.isArray(v) ? v.length : v !== '' && v != null && v !== false));

// Resumo curto para a ficha: queixa, dor e alertas de saúde
export function ResumoAnamnese({ a, abrir }) {
  const ok = temAnamnese(a);
  return <button type="button" className="fis-anam-res" onClick={abrir}>
    <span className="fis-anam-ico"><ClipboardList size={22} /></span>
    <span className="grow">
      <b className="t">Anamnese</b>
      {ok ? <>
        {a.queixa && <small>{a.queixa.length > 90 ? a.queixa.slice(0, 90) + '…' : a.queixa}{a.dor_nivel != null && a.dor_nivel !== '' ? ` · dor ${a.dor_nivel}/10` : ''}</small>}
        {a.condicoes?.length > 0 && <span className="fis-alertas">{a.condicoes.map(c => <span key={c}><AlertTriangle size={12} /> {c}</span>)}</span>}
        <small className="mute">{a.preenchida_pela_cliente_em ? 'Ela preencheu pelo link' : 'Atualizada'} em {dataBR(a.atualizado_em?.slice(0, 10), { day: 'numeric', month: 'short', year: 'numeric' })}</small>
      </> : <small className="mute">Ainda não preenchida. Toque para fazer a avaliação.</small>}
    </span>
  </button>;
}

// Na ficha que a cliente preenche pelo link: sem os campos da avaliação dela e com perguntas na segunda pessoa
const SO_GABI = ['pressao', 'conduta', 'observacoes'];
const PERGUNTA = { queixa: ['O que te trouxe até a fisioterapia?', 'Conte com suas palavras'], historia: ['Como começou?', 'O que já tentou, se tem diagnóstico'], objetivos: ['O que você quer conseguir com o tratamento?', 'Ex.: voltar a caminhar sem dor'], medico: ['Médico que te acompanha', 'Nome e especialidade'], atividade: ['Faz atividade física?', 'Qual e quantas vezes por semana'], fuma: ['Fumo'], agua: ['Bebo água suficiente'] };

export function Anamnese({ inicial, salvar, voltar, publico }) {
  const [v, setV] = useState(() => ({ ...(inicial || {}) }));
  const [env, setEnv] = useState(false);
  const set = (k, x) => setV(s => ({ ...s, [k]: x }));
  const toggle = (k, x) => setV(s => { const l = Array.isArray(s[k]) ? s[k] : []; return { ...s, [k]: l.includes(x) ? l.filter(y => y !== x) : [...l, x] }; });
  const enviar = async e => { e.preventDefault(); setEnv(true); const { atualizado_em, ...dados } = v; try { await salvar(dados); } finally { setEnv(false); } };
  return <form className="form fis-anam" onSubmit={enviar}>
    {SECOES.map(([titulo, cs]) => { const campos = publico ? cs.filter(c => !SO_GABI.includes(c[0])).map(([k, l, t, x]) => PERGUNTA[k] ? [k, PERGUNTA[k][0], t, PERGUNTA[k][1] ?? x] : [k, l, t, x]) : cs; return <fieldset key={titulo}><legend>{publico && titulo === 'Plano' ? 'Objetivo' : titulo}</legend>
      {campos.map(([k, label, tipo, extra]) => <div className="campo" key={k}>
        {tipo !== 'bool' && <label htmlFor={'an_' + k}>{label}</label>}
        {tipo === 'area' ? <textarea id={'an_' + k} value={v[k] ?? ''} placeholder={extra} onChange={e => set(k, e.target.value)} />
          : tipo === 'escala' ? <div className="fis-escala">{Array.from({ length: 11 }, (_, n) => <button type="button" key={n} className={v[k] === n ? 'on' : ''} style={{ '--c': `hsl(${120 - n * 12} 70% 42%)` }} onClick={() => set(k, v[k] === n ? '' : n)} aria-label={`Dor ${n}`}>{n}</button>)}</div>
          : tipo === 'multi' ? <div className="pills">{extra.map(x => <button type="button" key={x} className={'pill' + ((v[k] || []).includes(x) ? ' on' : '')} onClick={() => toggle(k, x)}>{x}</button>)}</div>
          : tipo === 'bool' ? <button type="button" className={'toggle' + (v[k] ? ' on' : '')} onClick={() => set(k, !v[k])}><span className="tg"><Check size={14} /></span>{label}</button>
          : <input id={'an_' + k} type={tipo} value={v[k] ?? ''} placeholder={extra} onChange={e => set(k, e.target.value)} />}
      </div>)}
    </fieldset>; })}
    <div className="acts">{voltar && <button type="button" className="btn leve" onClick={voltar}>Voltar</button>}<button className="btn btn-fis" disabled={env}>{env ? (publico ? 'Enviando…' : 'Salvando…') : publico ? 'Enviar ficha' : 'Salvar anamnese'}</button></div>
  </form>;
}
