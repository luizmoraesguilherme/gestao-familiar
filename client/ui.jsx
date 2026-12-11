import { useEffect, useState } from 'react';
import { X, Star, Check, Heart } from 'lucide-react';
import { useApp } from './store.jsx';
import { num } from './util.js';

export function Sheet({ aberto, fechar, titulo, children }) {
  useEffect(() => { if (!aberto) return; const k = e => e.key === 'Escape' && fechar(); addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, [aberto, fechar]);
  if (!aberto) return null;
  return <div className="sheet" onClick={e => e.target === e.currentTarget && fechar()}>
    <div className="panel" role="dialog" aria-modal="true" aria-label={titulo}>
      <div className="panel-top"><h3>{titulo}</h3><button className="ico" onClick={fechar} aria-label="Fechar"><X size={22} /></button></div>
      {children}
    </div></div>;
}

// Nas listas só aparece a bolinha quando é de alguém; o que é "dos dois" fica sem marca
export const AvatarSe = ({ m, size }) => m ? <Avatar m={m} size={size} /> : null;

export function Avatar({ m, size = 28 }) {
  if (!m) return <span className="av" title="Os dois" style={{ width: size, height: size, background: 'linear-gradient(135deg,#ff6b4a,#ff4fa3)' }}><Heart size={size * .5} fill="#fff" strokeWidth={0} /></span>;
  return <span className="av" title={m.nome} style={{ width: size, height: size, background: m.cor, fontSize: size * .45 }}>{m.nome[0]?.toUpperCase()}</span>;
}

// Formulário genérico: campos = [{k,label,tipo,opts,ph,req,show}]
export function Formulario({ campos, inicial = {}, salvar, apagar, textoSalvar = 'Salvar' }) {
  const { perfil } = useApp();
  const [v, setV] = useState(() => {
    const o = { ...inicial };
    for (const c of campos) if (c.tipo === 'money' && o[c.k] != null) o[c.k] = String(o[c.k]).replace('.', ',');
    return o;
  });
  const [conf, setConf] = useState(false);
  const set = (k, x) => setV(s => ({ ...s, [k]: x }));
  const enviar = e => {
    e.preventDefault();
    const o = { ...v };
    for (const c of campos) { if (c.tipo === 'money') o[c.k] = num(o[c.k]); if (c.tipo === 'number') o[c.k] = Number(o[c.k]) || 0; }
    salvar(o);
  };
  return <form onSubmit={enviar} className="form">
    {campos.filter(c => !c.show || c.show(v)).map((c, i) => <div key={c.k} className="campo">
      {c.tipo !== 'bool' && <label htmlFor={'f_' + c.k}>{c.label}</label>}
      {c.tipo === 'select' ? <div className="pills">{c.opts.map(o => { const [val, txt] = Array.isArray(o) ? o : [o, o];
          return <button type="button" key={val} className={'pill' + (v[c.k] === val ? ' on' : '')} onClick={() => set(c.k, val)}>{txt}</button>; })}</div>
      : c.tipo === 'membro' ? <div className="pills">{[...perfil.membros.map(m => [m.id, m.nome]), [null, 'Os dois']].map(([id, n]) =>
          <button type="button" key={String(id)} className={'pill' + ((v[c.k] ?? null) === id ? ' on' : '')} onClick={() => set(c.k, id)}>{n}</button>)}</div>
      : c.tipo === 'multi' ? <div className="pills">{c.opts.map(([val, txt]) => { const sel = String(v[c.k] ?? '').split(',').filter(Boolean), on = sel.includes(val);
          return <button type="button" key={val} className={'pill' + (on ? ' on' : '')} aria-pressed={on} onClick={() => set(c.k, (on ? sel.filter(x => x !== val) : [...sel, val]).join(','))}>{txt}</button>; })}</div>
      : c.tipo === 'bool' ? <button type="button" className={'toggle' + (v[c.k] ? ' on' : '')} onClick={() => set(c.k, !v[c.k])}><span className="tg"><Check size={14} /></span>{c.label}</button>
      : c.tipo === 'stars' ? <div className="stars">{[1, 2, 3, 4, 5].map(n => <button type="button" key={n} aria-label={n + ' estrelas'} onClick={() => set(c.k, v[c.k] === n ? 0 : n)}><Star size={28} fill={n <= (v[c.k] || 0) ? '#ffb020' : 'none'} color="#ffb020" /></button>)}</div>
      : c.tipo === 'textarea' ? <textarea id={'f_' + c.k} value={v[c.k] ?? ''} placeholder={c.ph} onChange={e => set(c.k, e.target.value)} />
      : <input id={'f_' + c.k} autoFocus={i === 0 && !inicial.id} required={c.req} value={v[c.k] ?? ''} placeholder={c.ph}
          type={c.tipo === 'money' ? 'text' : c.tipo || 'text'} inputMode={c.tipo === 'money' ? 'decimal' : c.tipo === 'number' ? 'numeric' : undefined}
          onChange={e => set(c.k, e.target.value)} />}
    </div>)}
    <div className="acts">
      {apagar && <button type="button" className="btn del" onClick={() => conf ? apagar() : setConf(true)}>{conf ? 'Confirmar' : 'Apagar'}</button>}
      <button className="btn">{textoSalvar}</button>
    </div>
  </form>;
}

export function Toast() {
  const { toast, setToast } = useApp();
  if (!toast) return null;
  return <div className="toast" role="status"><span>{toast.msg}</span>{toast.desfazer && <button onClick={() => { toast.desfazer(); setToast(null); }}>Desfazer</button>}</div>;
}

export const Vazio = ({ icone: I, titulo, texto }) => <div className="vazio">{I && <I size={34} />}<b>{titulo}</b><span>{texto}</span></div>;
export const Barra = ({ p, cor }) => <div className="barra"><i style={{ width: Math.max(0, Math.min(100, p)) + '%', background: cor }} /></div>;
export const Abas = ({ itens, valor, mudar }) => <div className="abas" role="tablist">{itens.map(([k, t]) =>
  <button key={k} role="tab" aria-selected={valor === k} className={valor === k ? 'on' : ''} onClick={() => mudar(k)}>{t}</button>)}</div>;
export const Check2 = ({ on, onClick, label, cor }) => <button type="button" className={'chk' + (on ? ' on' : '')} style={on && cor ? { background: cor, borderColor: cor } : null} onClick={onClick} aria-label={label} aria-pressed={on}>{on && <Check size={16} strokeWidth={3.5} />}</button>;

export function Rosca({ dados, total, centro, sub }) {
  const R = 54, C = 2 * Math.PI * R; let acc = 0;
  return <div className="rosca"><svg viewBox="0 0 140 140" aria-hidden="true">
    <circle cx="70" cy="70" r={R} fill="none" stroke="var(--linha)" strokeWidth="18" />
    {total > 0 && dados.map(([k, v, cor]) => { const f = v / total, el = <circle key={k} cx="70" cy="70" r={R} fill="none" stroke={cor} strokeWidth="18"
      strokeDasharray={`${f * C} ${C}`} strokeDashoffset={-acc * C} transform="rotate(-90 70 70)" />; acc += f; return el; })}
  </svg><div className="rosca-c"><b>{centro}</b><span>{sub}</span></div></div>;
}

// Faixa de números lado a lado (2 ou 3). Com onClick vira filtro: o escolhido fica marcado
export const Kpis = ({ itens, cor }) => <div className="kpis" style={cor ? { '--k': cor } : null}>{itens.filter(Boolean).map((x, i) => {
  const T = x.onClick ? 'button' : 'div';
  return <T key={i} className={'kpi' + (x.on ? ' on' : '')} onClick={x.onClick} aria-pressed={x.onClick ? !!x.on : undefined}>
    <small>{x.t}</small><b className={x.cls || undefined}>{x.v}</b>{x.s && <span>{x.s}</span>}</T>; })}</div>;
