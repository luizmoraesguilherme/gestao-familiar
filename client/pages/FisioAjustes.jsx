import { useEffect, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import { useApp } from '../store.jsx';
import { fisio, setCFG, emReais } from './fisio-util.js';
import { chavePix } from './pix.js';

const PLANOS = [['avulso', 'Avulso'], ['pacote4', 'Pacote 4'], ['pacote8', 'Pacote 8']];

// Ajustes do negócio: o que vai nas mensagens, regras da agenda, meta e tabela de preços
export function Ajustes({ fechar, mudou }) {
  const { avisar } = useApp();
  const [v, setV] = useState(null); const [precos, setPrecos] = useState(null); const [servicos, setServicos] = useState([]);
  const orig = useRef({}); const [env, setEnv] = useState(false);
  useEffect(() => {
    Promise.all([fisio('settings'), fisio('prices')]).then(([a, b]) => {
      setV({ ...a.settings, meta: a.settings.meta ? emReais(Number(a.settings.meta)) : '' });
      setServicos(b.services);
      const p = Object.fromEntries(Object.entries(b.prices).map(([k, o]) => [k, Object.fromEntries(PLANOS.map(([pl]) => [pl, o[pl] == null ? '' : emReais(o[pl])]))]));
      orig.current = JSON.parse(JSON.stringify(p)); setPrecos(p);
    }).catch(e => { avisar(e.message); fechar(); });
  }, [avisar, fechar]);
  const set = (k, x) => setV(s => ({ ...s, [k]: x }));
  const salvarPreco = async (service, plan, txt) => {
    if ((orig.current[service]?.[plan] ?? '') === txt) return;
    try { await fisio('prices', { method: 'PUT', body: { service, plan, price: txt } }); orig.current[service] = { ...orig.current[service], [plan]: txt }; }
    catch (err) { avisar(err.message); }
  };
  const salvar = async e => {
    e.preventDefault(); setEnv(true);
    try { const r = await fisio('settings', { method: 'PUT', body: v }); setCFG(r.settings); avisar('Ajustes salvos.'); mudou?.(); fechar(); }
    catch (err) { avisar(err.message); } finally { setEnv(false); }
  };
  if (!v || !precos) return <p className="mute">Carregando…</p>;
  const falta = v.falta_conta !== '0';
  const kp = chavePix(v.pix);
  return <form className="form" onSubmit={salvar}>
    <b className="fis-sec">Nas mensagens de WhatsApp</b>
    <div className="dois-campos">
      <div className="campo"><label htmlFor="aj_nome">Seu nome</label><input id="aj_nome" value={v.nome} placeholder="Gabriela" onChange={e => set('nome', e.target.value)} /></div>
      <div className="campo"><label htmlFor="aj_cref">CREFITO</label><input id="aj_cref" value={v.crefito} placeholder="Ex.: 123456-F" onChange={e => set('crefito', e.target.value)} /></div>
    </div>
    <div className="campo"><label htmlFor="aj_pix">Chave Pix</label><input id="aj_pix" value={v.pix} placeholder="CNPJ, e-mail, celular ou chave aleatória" onChange={e => set('pix', e.target.value)} />
      <small className={v.pix && !kp ? 'sol-t' : 'mute'}>{!v.pix ? 'Vai nas cobranças do WhatsApp, no QR e no Pix copia e cola.'
        : kp ? `Reconheci: ${kp.tipo}. Vai nas cobranças, no QR e no Pix copia e cola.${kp.tipo === 'CPF' ? ' Se for celular, escreva com espaço depois do DDD (11 98765-4321).' : ''}`
        : 'Não reconheci essa chave. Celular: com DDD (11 98765-4321). CNPJ ou CPF: com ou sem pontos. E-mail ou chave aleatória: igual ao banco.'}</small></div>

    <b className="fis-sec">Agenda</b>
    <div className="campo"><label>Intervalo mínimo entre atendimentos (deslocamento)</label>
      <div className="pills">{[0, 15, 30, 45, 60].map(n => <button type="button" key={n} className={'pill' + (Number(v.intervalo) === n ? ' on' : '')} onClick={() => set('intervalo', n)}>{n ? `${n} min` : 'Nenhum'}</button>)}</div>
      <small className="mute">O site deixa de oferecer horários que não respeitam esse intervalo, e o app avisa quando ficar apertado.</small></div>
    <div className="campo"><label>Pedir aviso para remarcar com antecedência de</label>
      <div className="pills">{[0, 12, 24, 48].map(n => <button type="button" key={n} className={'pill' + (Number(v.antecedencia) === n ? ' on' : '')} onClick={() => set('antecedencia', n)}>{n ? `${n} horas` : 'Não pedir'}</button>)}</div>
      <small className="mute">Vai escrito na confirmação do agendamento.</small></div>
    <button type="button" className={'toggle' + (falta ? ' on' : '')} onClick={() => set('falta_conta', falta ? '0' : '1')}><span className="tg"><Check size={14} /></span>Falta sem aviso conta como sessão do pacote</button>

    <b className="fis-sec">Dinheiro</b>
    <div className="campo"><label htmlFor="aj_meta">Meta de faturamento por mês (R$)</label><input id="aj_meta" inputMode="decimal" value={v.meta} placeholder="Ex.: 6.000" onChange={e => set('meta', e.target.value)} /></div>
    <div className="campo"><label>Tabela de preços (R$)</label>
      <div className="fis-precos">
        <div className="fis-preco-r cab"><span /> {PLANOS.map(([pl, t]) => <span key={pl}>{t}</span>)}</div>
        {servicos.map(sv => <div key={sv.id} className="fis-preco-r"><span>{sv.name}{sv.minutes ? <small className="mute"> · {sv.minutes} min</small> : null}</span>
          {PLANOS.map(([pl, t]) => <input key={pl} inputMode="decimal" aria-label={`${sv.name}, ${t}`} value={precos[sv.id]?.[pl] ?? ''} placeholder="—"
            onChange={e => setPrecos(s => ({ ...s, [sv.id]: { ...s[sv.id], [pl]: e.target.value } }))} onBlur={e => salvarPreco(sv.id, pl, e.target.value)} />)}</div>)}
      </div>
      <small className="mute">Pacote é o valor total. O preço da tabela já vem preenchido quando você agenda. Cada preço salva sozinho ao sair do campo.</small></div>
    <div className="acts"><button className="btn btn-fis" disabled={env}>{env ? 'Salvando…' : 'Salvar ajustes'}</button></div>
  </form>;
}
