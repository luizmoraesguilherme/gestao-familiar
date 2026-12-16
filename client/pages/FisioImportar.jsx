import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Contact, FileUp, Search } from 'lucide-react';
import { useApp } from '../store.jsx';
import { Check2 } from '../ui.jsx';
import { fisio, fone } from './fisio-util.js';
import { lerVCard } from './vcard.js';

const sem = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// Importar clientes da agenda do iPhone: o Safari não lê os Contatos, então ela exporta um .vcf e escolhe aqui
export function ImportarContatos({ fechar, pronto }) {
  const { avisar } = useApp();
  const [lista, setLista] = useState(null); const [marcados, setMarcados] = useState(new Set());
  const [jaSao, setJaSao] = useState(new Set()); const [busca, setBusca] = useState('');
  const [env, setEnv] = useState(false); const [feito, setFeito] = useState(null); const arq = useRef(null);
  useEffect(() => { fisio('clients').then(r => setJaSao(new Set(r.clients.map(c => c.key)))).catch(() => {}); }, []);

  const abrir = async e => {
    const f = e.target.files?.[0]; if (!f) return;
    try {
      const vistos = new Set();
      const l = lerVCard(await f.text()).map(c => {
        const rep = c.phone && vistos.has(c.phone); if (c.phone) vistos.add(c.phone);
        return { ...c, id: Math.random().toString(36).slice(2), motivo: !c.phone ? 'Sem celular com DDD' : rep ? 'Repetido no arquivo' : null };
      }).sort((a, b) => sem(a.name).localeCompare(sem(b.name)));
      if (!l.length) return avisar('Não achei contatos nesse arquivo. Ele precisa ser .vcf.');
      setLista(l); setMarcados(new Set());
    } catch { avisar('Não consegui ler esse arquivo.'); }
  };
  const motivo = c => c.motivo || (jaSao.has(c.phone) ? 'Já é cliente' : null);
  const vis = useMemo(() => { const t = sem(busca.trim()), dg = busca.replace(/\D/g, ''); return (lista || []).filter(c => !t || sem(c.name).includes(t) || (dg.length >= 3 && c.phone.includes(dg))); }, [lista, busca]);
  const livres = vis.filter(c => !motivo(c));
  const todos = livres.length > 0 && livres.every(c => marcados.has(c.id));
  const troca = id => setMarcados(s => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const trocaTodos = () => setMarcados(s => { const n = new Set(s); livres.forEach(c => todos ? n.delete(c.id) : n.add(c.id)); return n; });

  const importar = async () => {
    const sel = lista.filter(c => marcados.has(c.id) && !motivo(c)).map(c => ({ name: c.name, phone: c.phone, address: c.address }));
    if (!sel.length) return avisar('Marque quem você quer importar.');
    setEnv(true);
    try {
      const tot = { added: 0, skipped: 0 };
      for (let i = 0; i < sel.length; i += 50) { const r = await fisio('clients/import', { method: 'POST', body: { contacts: sel.slice(i, i + 50) } }); tot.added += r.added; tot.skipped += r.skipped + r.invalid; }
      setFeito(tot); pronto?.();
    } catch (e) { avisar(e.message); } finally { setEnv(false); }
  };

  if (feito) return <div className="form fis-ok">
    <span className="fis-ico"><Check size={30} /></span>
    <b className="obj-n" style={{ justifyContent: 'center' }}>{feito.added} cliente{feito.added === 1 ? '' : 's'} importada{feito.added === 1 ? '' : 's'}</b>
    <p className="mute" style={{ textAlign: 'center', margin: 0 }}>Já aparecem na aba Clientes e na busca do agendamento.{feito.skipped ? ` ${feito.skipped} já estava${feito.skipped === 1 ? '' : 'm'} cadastrada${feito.skipped === 1 ? '' : 's'}.` : ''}</p>
    <button type="button" className="btn btn-fis grande" onClick={fechar}>Pronto</button>
  </div>;

  if (!lista) return <div className="form">
    <div className="fis-imp-passos">
      <p><b>1.</b> No iPhone, abra <b>Contatos</b>.</p>
      <p><b>2.</b> Para vários de uma vez: toque em <b>Listas</b> (canto de cima), segure a lista e escolha <b>Exportar</b>. Para uma pessoa só: abra o contato e toque em <b>Compartilhar contato</b>.</p>
      <p><b>3.</b> Escolha <b>Salvar em Arquivos</b>.</p>
      <p><b>4.</b> Volte aqui e escolha o arquivo. Você marca quem entra antes de importar.</p>
    </div>
    <button type="button" className="btn btn-fis grande" onClick={() => arq.current?.click()}><FileUp size={20} /> Escolher arquivo de contatos</button>
    <input ref={arq} type="file" onChange={abrir} hidden />
    <small className="mute" style={{ textAlign: 'center' }}>Nada é importado sem você marcar. Telefone repetido não entra duas vezes.</small>
  </div>;

  const n = lista.filter(c => marcados.has(c.id)).length;
  return <div className="form">
    <label className="busca"><Search size={18} /><input type="search" value={busca} onChange={e => setBusca(e.target.value)} placeholder={`Buscar entre ${lista.length} contatos`} aria-label="Buscar contato" /></label>
    <div className="meta-r"><small className="mute">{livres.length} podem entrar{vis.length > livres.length ? ` · ${vis.length - livres.length} ficam de fora` : ''}</small>
      {livres.length > 0 && <button type="button" className="mini" onClick={trocaTodos}>{todos ? 'Desmarcar todos' : 'Marcar todos'}</button>}</div>
    <div className="card fis-imp-lista" style={{ boxShadow: 'none', margin: 0 }}>{vis.map(c => { const m = motivo(c); return <div key={c.id} className={'row' + (m ? ' fis-imp-fora' : '')} onClick={m ? undefined : () => troca(c.id)}>
      {m ? <span className="chk fixo" aria-hidden="true" /> : <Check2 on={marcados.has(c.id)} onClick={e => { e.stopPropagation(); troca(c.id); }} label={(marcados.has(c.id) ? 'Desmarcar ' : 'Marcar ') + c.name} cor="var(--fis)" />}
      <span className="grow"><b className="t">{c.name}</b><small className="mute um">{m ? `${m}${c.phone ? ' · ' + fone(c.phone) : c.original ? ' · ' + c.original : ''}` : [fone(c.phone), c.address].filter(Boolean).join(' · ')}</small></span>
    </div>; })}
      {!vis.length && <p className="mute" style={{ margin: 12 }}>Ninguém com esse nome.</p>}</div>
    <div className="acts"><button type="button" className="btn leve" onClick={() => setLista(null)}><Contact size={18} /> Outro arquivo</button>
      <button type="button" className="btn btn-fis" disabled={env || !n} onClick={importar}>{env ? 'Importando…' : `Importar ${n || ''}`.trim()}</button></div>
  </div>;
}
