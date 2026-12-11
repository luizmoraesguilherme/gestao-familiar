import { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, Copy, MessageCircle, QrCode, Repeat, Trash2, Wallet } from 'lucide-react';
import { encode } from 'uqr';
import { useApp } from '../store.jsx';
import { Barra } from '../ui.jsx';
import { brl, dataBR, hoje } from '../util.js';
import { fisio, wa, MSG, METODOS, nomeMetodo, valor, emReais, oquePacote, oqueAvulso, CFG, cobrancaDoDia } from './fisio-util.js';
import { chavePix, pixCopiaECola } from './pix.js';

const r2 = n => Math.round(n * 100) / 100;

// Escala de dor 0 a 10 (verde até vermelho)
export function Dor({ v, set, rotulo }) {
  return <div className="campo"><label>{rotulo}</label>
    <div className="fis-escala">{Array.from({ length: 11 }, (_, n) => <button type="button" key={n} className={v === n ? 'on' : ''} style={{ '--c': `hsl(${120 - n * 12} 70% 42%)` }} onClick={() => set(v === n ? '' : n)} aria-label={`${rotulo}: ${n}`}>{n}</button>)}</div></div>;
}

function Qr({ texto }) {
  const { size, caminho } = useMemo(() => {
    const q = encode(texto, { ecc: 'M', border: 3 }); let c = '';
    q.data.forEach((linha, y) => linha.forEach((on, x) => { if (on) c += `M${x} ${y}h1v1h-1z`; }));
    return { size: q.size, caminho: c };
  }, [texto]);
  return <svg className="fis-qr" viewBox={`0 0 ${size} ${size}`} shapeRendering="crispEdges" role="img" aria-label="QR code do Pix"><rect width={size} height={size} fill="#fff" /><path d={caminho} fill="#111" /></svg>;
}

const copiar = async t => {
  try { await navigator.clipboard.writeText(t); return true; } catch {
    const a = document.createElement('textarea'); a.value = t; a.setAttribute('readonly', ''); a.style.cssText = 'position:fixed;opacity:0';
    document.body.appendChild(a); a.select(); let ok = false; try { ok = document.execCommand('copy'); } catch { ok = false; } a.remove(); return ok;
  }
};

// Pix com o valor certo, gerado com a chave dos Ajustes: QR para pagar na hora e copia e cola para mandar no WhatsApp
export function PixBloco({ v, phone, txid, descricao }) {
  const { avisar } = useApp();
  const [qr, setQr] = useState(false);
  const k = chavePix(CFG.pix);
  if (!CFG.pix) return <p className="mute fis-pix-dica">Coloque a chave Pix na engrenagem, lá em cima, para aparecer o QR e o Pix copia e cola com o valor certo.</p>;
  if (!k) return <p className="sol-t fis-pix-dica">Não reconheci a chave Pix dos Ajustes. Confira na engrenagem, lá em cima.</p>;
  if (!(v > 0)) return null;
  const codigo = pixCopiaECola({ chave: CFG.pix, nome: CFG.nome, valor: v, txid, descricao });
  return <div className="fis-pix">
    <div className="fis-pix-t"><b>Pix de {brl(v)}</b><small className="mute">chave {k.tipo}</small></div>
    {qr && <><Qr texto={codigo} /><small className="mute fis-pix-dica">A cliente abre o app do banco, escolhe pagar com Pix e lê o QR. O valor já vem preenchido.</small></>}
    <div className="acts">
      <button type="button" className="btn leve" onClick={() => setQr(x => !x)}><QrCode size={18} /> {qr ? 'Esconder QR' : 'Mostrar QR'}</button>
      <button type="button" className="btn leve" onClick={async () => avisar(await copiar(codigo) ? 'Pix copia e cola copiado.' : 'Não consegui copiar.')}><Copy size={18} /> Copiar</button>
    </div>
    {phone && <a className="btn leve grande" href={wa(phone, codigo)} target="_blank" rel="noopener"><MessageCircle size={18} /> Mandar Pix copia e cola</a>}
  </div>;
}
const ddmm = slot => slot ? `${slot.slice(8, 10)}/${slot.slice(5, 7)}` : '';
const pixDe = alvo => ({ txid: (alvo.tipo === 'pacote' ? 'PAC' : 'AT') + alvo.id, descricao: alvo.tipo === 'pacote' ? `Pacote ${alvo.sessions || ''} sessoes` : `Atendimento ${ddmm(alvo.slot)}` });

function Recebido({ alvo, feito, fechar }) {
  const oque = alvo.tipo === 'pacote' ? oquePacote(alvo) : oqueAvulso(alvo);
  return <div className="form fis-ok">
    <span className="fis-ico"><Check size={30} /></span>
    <b className="obj-n" style={{ justifyContent: 'center' }}>Recebido {brl(feito.v)}</b>
    <p className="mute" style={{ margin: 0 }}>{nomeMetodo(feito.metodo)} · {feito.falta ? `ainda falta ${brl(feito.falta)}` : 'está tudo pago'}</p>
    <a className="btn grande btn-fis" href={wa(alvo.phone, MSG.recibo(alvo.name, brl(feito.v), feito.metodo, oque, feito.falta ? brl(feito.falta) : ''))} target="_blank" rel="noopener" onClick={fechar}><MessageCircle size={20} /> Enviar recibo no WhatsApp</a>
    <button type="button" className="btn leve grande" onClick={fechar}>Fechar</button>
  </div>;
}

// Receber de um pacote ou atendimento avulso: parcial ou tudo, com a forma de pagamento.
// alvo = { tipo: 'pacote' | 'avulso', id, name, phone, price, sessions?, slot? }
export function Pagamento({ alvo, fechar, pronto }) {
  const { avisar } = useApp();
  const [lista, setLista] = useState(null);
  const [preco, setPreco] = useState(alvo.price != null ? emReais(alvo.price) : '');
  const [quanto, setQuanto] = useState(''); const [metodo, setMetodo] = useState('pix');
  const [dia, setDia] = useState(hoje()); const [nota, setNota] = useState('');
  const [env, setEnv] = useState(false); const [feito, setFeito] = useState(null); const [apagar, setApagar] = useState(null);
  const carregar = useCallback(() => fisio(`payments?${alvo.tipo === 'pacote' ? 'package' : 'booking'}=${alvo.id}`).then(r => { setLista(r.payments); return r.payments; }).catch(() => { setLista([]); return []; }), [alvo.tipo, alvo.id]);
  useEffect(() => { carregar().then(l => { const pago = l.reduce((t, x) => t + x.amount, 0); if (alvo.price != null && alvo.price - pago > 0.005) setQuanto(emReais(r2(alvo.price - pago))); }); }, [carregar, alvo.price]);
  const total = valor(preco);
  const pago = r2((lista || []).reduce((t, x) => t + x.amount, 0));
  const falta = total != null ? Math.max(0, r2(total - pago)) : null;
  const oque = alvo.tipo === 'pacote' ? oquePacote(alvo) : oqueAvulso(alvo);

  const salvar = async e => {
    e.preventDefault();
    const v = valor(quanto);
    if (!v) return avisar('Quanto você recebeu?');
    setEnv(true);
    try {
      await fisio('payments', { method: 'POST', body: { [alvo.tipo === 'pacote' ? 'packageId' : 'bookingId']: alvo.id, amount: quanto, method: metodo, day: dia, note: nota, price: preco !== '' && total !== alvo.price ? preco : undefined } });
      setFeito({ v, metodo, falta: total != null ? Math.max(0, r2(total - pago - v)) : null });
      pronto?.();
    } catch (err) { avisar(err.message); } finally { setEnv(false); }
  };
  const del = async x => { try { await fisio('payments/' + x.id, { method: 'DELETE' }); avisar('Pagamento apagado.'); setApagar(null); carregar(); pronto?.(); } catch (e) { avisar(e.message); } };
  if (feito) return <Recebido alvo={alvo} feito={feito} fechar={fechar} />;

  return <form className="form" onSubmit={salvar}>
    <div className="fis-pay-res">
      <span><small>Valor total</small><b>{total != null ? brl(total) : '—'}</b></span>
      <span><small>Recebido</small><b className="ok-t">{brl(pago)}</b></span>
      <span><small>Falta</small><b className={falta ? 'sol-t' : ''}>{falta == null ? '—' : brl(falta)}</b></span>
    </div>
    {total > 0 && <Barra p={Math.min(100, pago / total * 100)} cor="var(--ok)" />}
    <div className="campo"><label htmlFor="pg_total">Valor total {alvo.tipo === 'pacote' ? `do pacote (${alvo.sessions} sessões)` : 'do atendimento'} (R$)</label>
      <input id="pg_total" inputMode="decimal" value={preco} placeholder="Ex.: 640" onChange={e => setPreco(e.target.value)} /></div>
    {falta === 0 && lista?.length ? <p className="fis-tudo-pago"><Check size={18} /> Está tudo pago.</p> : <>
      <div className="campo"><label htmlFor="pg_v">Quanto recebeu agora (R$)</label>
        <input id="pg_v" inputMode="decimal" value={quanto} required placeholder="Ex.: 150" onChange={e => setQuanto(e.target.value)} />
        {falta > 0 && <div className="pills" style={{ marginTop: 8 }}>
          <button type="button" className={'pill' + (valor(quanto) === falta ? ' on' : '')} onClick={() => setQuanto(emReais(falta))}>Tudo ({brl(falta)})</button>
          <button type="button" className={'pill' + (valor(quanto) === r2(falta / 2) ? ' on' : '')} onClick={() => setQuanto(emReais(r2(falta / 2)))}>Metade</button></div>}</div>
      <div className="campo"><label>Como pagou</label><div className="pills">{METODOS.map(([k, t]) => <button type="button" key={k} className={'pill' + (metodo === k ? ' on' : '')} onClick={() => setMetodo(k)}>{t}</button>)}</div></div>
      {metodo === 'pix' && <PixBloco v={valor(quanto)} phone={alvo.phone} {...pixDe(alvo)} />}
      <div className="dois-campos">
        <div className="campo"><label htmlFor="pg_dia">Dia</label><input id="pg_dia" type="date" value={dia} max={hoje()} onChange={e => setDia(e.target.value)} /></div>
        <div className="campo"><label htmlFor="pg_nota">Observação</label><input id="pg_nota" value={nota} placeholder="Ex.: 1ª parcela" onChange={e => setNota(e.target.value)} /></div>
      </div>
      <div className="acts"><button className="btn btn-fis" disabled={env}>{env ? 'Salvando…' : 'Registrar pagamento'}</button></div>
    </>}
    {falta > 0 && <a className="btn leve grande" href={wa(alvo.phone, MSG.cobranca(alvo.name, oque, brl(falta), { pago: pago > 0 ? brl(pago) : null, total: total != null ? brl(total) : null }))} target="_blank" rel="noopener"><MessageCircle size={18} /> Cobrar {brl(falta)} pelo WhatsApp</a>}
    {lista?.length > 0 && <><b>Pagamentos registrados</b><div>{lista.map(x => <div key={x.id} className="row"><Wallet size={18} color="var(--ok)" />
      <span className="grow"><b className="t">{brl(x.amount)}</b><small className="mute">{dataBR(x.day)} · {nomeMetodo(x.method)}{x.note ? ` · ${x.note}` : ''}</small></span>
      <button type="button" className={apagar === x.id ? 'mini del-t' : 'ico'} onClick={() => apagar === x.id ? del(x) : setApagar(x.id)} aria-label="Apagar pagamento">{apagar === x.id ? 'Apagar?' : <Trash2 size={18} />}</button></div>)}</div></>}
  </form>;
}

// Concluir o atendimento: evolução da sessão, dor antes/depois e, se for avulso, já receber
export function Concluir({ b, svc, editar, fechar, pronto }) {
  const { avisar } = useApp();
  const [evo, setEvo] = useState(b.evolution || '');
  const [antes, setAntes] = useState(b.pain_before ?? ''); const [depois, setDepois] = useState(b.pain_after ?? '');
  const [preco, setPreco] = useState(b.price != null ? emReais(b.price) : '');
  const [metodo, setMetodo] = useState(null);
  const [env, setEnv] = useState(false); const [feito, setFeito] = useState(null);
  const avulso = !b.package_id;
  const cobPacote = b.pkg ? cobrancaDoDia(b, svc) : null;
  const total = valor(preco);
  const falta = avulso && total != null ? Math.max(0, r2(total - (b.paidAmount || 0))) : 0;
  const salvar = async e => {
    e.preventDefault(); setEnv(true);
    try {
      const corpo = { evolution: evo, painBefore: antes === '' ? null : antes, painAfter: depois === '' ? null : depois };
      if (!editar) corpo.status = 'concluido';
      if (avulso && preco !== '' && total !== b.price) corpo.price = preco;
      await fisio('bookings/' + b.id, { method: 'PATCH', body: corpo });
      let pago = null;
      if (!editar && avulso && metodo && falta > 0) { await fisio('payments', { method: 'POST', body: { bookingId: b.id, amount: emReais(falta), method: metodo } }); pago = { v: falta, metodo, falta: 0 }; }
      pronto?.();
      if (pago) setFeito(pago); else { avisar(editar ? 'Evolução salva.' : 'Atendimento feito ✔'); fechar(); }
    } catch (err) { avisar(err.message); } finally { setEnv(false); }
  };
  if (feito) return <Recebido alvo={{ tipo: 'avulso', id: b.id, name: b.name, phone: b.phone, slot: b.slot }} feito={feito} fechar={fechar} />;
  return <form className="form" onSubmit={salvar}>
    {!editar && <p className="mute" style={{ margin: 0 }}>{svc}{b.pkg ? ` · sessão ${b.pkg.n || ''} de ${b.pkg.sessions} do pacote` : ''}. Tudo aqui é opcional: dá para só tocar em Concluir.</p>}
    <div className="campo"><label htmlFor="c_evo">Como foi a sessão (evolução)</label>
      <textarea id="c_evo" value={evo} rows={4} placeholder="O que foi feito, como a cliente respondeu, orientações para casa…" onChange={e => setEvo(e.target.value)} /></div>
    <Dor v={antes} set={setAntes} rotulo="Dor antes (0 a 10)" />
    <Dor v={depois} set={setDepois} rotulo="Dor depois (0 a 10)" />
    {!editar && avulso && <>
      <div className="campo"><label htmlFor="c_val">Valor do atendimento (R$)</label><input id="c_val" inputMode="decimal" value={preco} placeholder="Ex.: 150" onChange={e => setPreco(e.target.value)} /></div>
      {falta > 0 && <div className="campo"><label>Já recebeu {brl(falta)}?</label><div className="pills">
        {[[null, 'Depois'], ...METODOS.filter(m => m[0] !== 'outro')].map(([k, t]) => <button type="button" key={String(k)} className={'pill' + (metodo === k ? ' on' : '')} onClick={() => setMetodo(k)}>{t}</button>)}</div></div>}
      {falta > 0 && metodo === 'pix' && <PixBloco v={falta} phone={b.phone} {...pixDe({ tipo: 'avulso', id: b.id, slot: b.slot })} />}
      {falta > 0 && metodo === null && <a className="btn leve grande" href={wa(b.phone, MSG.cobranca(b.name, oqueAvulso(b), brl(falta)))} target="_blank" rel="noopener"><MessageCircle size={18} /> Mandar o Pix de {brl(falta)} no WhatsApp</a>}
      {b.paidAmount > 0 && !falta && <p className="fis-tudo-pago"><Check size={18} /> Já está pago.</p>}
    </>}
    {!editar && b.pkg && <p className="mute" style={{ margin: 0 }}>{b.pkg.paid ? 'O pacote já está pago.' : b.pkg.balance ? `Falta receber ${brl(b.pkg.balance)} do pacote. Dá para registrar na aba Pacotes.` : ''}</p>}
    {!editar && cobPacote && <a className="btn leve grande" href={wa(b.phone, cobPacote.msg)} target="_blank" rel="noopener">{cobPacote.rot === 'Pix' ? <><Wallet size={18} /> Mandar o Pix do pacote no WhatsApp</> : <><Repeat size={18} /> Oferecer a renovação no WhatsApp</>}</a>}
    <div className="acts"><button className="btn btn-fis" disabled={env}><Check size={18} /> {env ? 'Salvando…' : editar ? 'Salvar evolução' : 'Concluir atendimento'}</button></div>
  </form>;
}
