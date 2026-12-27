import { useCallback, useEffect, useRef, useState } from 'react';
import { Luggage, Plus } from 'lucide-react';
import { api, Ctx } from '../store.jsx';
import { Avatar, Toast } from '../ui.jsx';
import { DetalheViagem } from './Viagens.jsx';
import { corConvidado } from './viagem-util.js';

// O que este celular guarda: quem é a pessoa nesta viagem e um código que prova que o gasto foi lançado daqui
const ler = k => { try { return localStorage.getItem(k); } catch { return null; } };
const gravar = (k, v) => { try { localStorage.setItem(k, v); } catch { /* navegação privada: vale só enquanto a página está aberta */ } };
const novoCodigo = () => Array.from(crypto.getRandomValues(new Uint8Array(24)), b => b.toString(16).padStart(2, '0')).join('');

// Página aberta pelo link: usa a mesma tela de gastos do app, mas os dados vêm só desta viagem
export default function ViagemPublica({ token }) {
  const [dados, setDados] = useState(null), [erro, setErro] = useState(''), [toast, setToast] = useState(null);
  const [eu, setEu] = useState(() => ler('viagem:' + token));
  const aparelho = useRef(null), tt = useRef();
  if (!aparelho.current) { aparelho.current = ler('aparelho') || novoCodigo(); gravar('aparelho', aparelho.current); }

  const pedir = useCallback((rota = '', method = 'GET', body) => api('/publico/viagem/' + token + rota, { method, body, headers: { 'content-type': 'application/json', 'x-aparelho': aparelho.current } }), [token]);
  const avisar = useCallback((msg, desfazer) => { setToast({ msg, desfazer }); clearTimeout(tt.current); tt.current = setTimeout(() => setToast(null), 4500); }, []);
  const carregar = useCallback(async () => { try { setDados(await pedir()); setErro(''); } catch (e) { if (e.status === 404) { setDados(null); setErro(e.message); } else setDados(d => { if (!d) setErro(e.message); return d; }); } }, [pedir]);
  useEffect(() => {
    carregar();
    const f = () => document.visibilityState === 'visible' && carregar(), id = setInterval(f, 20000);
    document.addEventListener('visibilitychange', f);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', f); };
  }, [carregar]);
  useEffect(() => { if (dados) document.title = 'Gastos: ' + dados.viagem.nome; }, [dados?.viagem.nome]);

  const tentar = async f => { try { const r = await f(); await carregar(); return r ?? true; } catch (e) { avisar(e.message); } };
  const escolher = k => { gravar('viagem:' + token, k); setEu(k); scrollTo(0, 0); };

  if (!dados) return <main className="pg"><div className="card via-msg">{erro ? <><Luggage size={34} className="mute" /><b>{erro}</b></> : <span className="mute">Abrindo a viagem…</span>}</div></main>;
  const { viagem, familia, convidados, gastos } = dados, sou = convidados.find(c => 'c' + c.id === eu);
  if (!sou) return <><QuemSou viagem={viagem} familia={familia} convidados={convidados} escolher={escolher}
    entrar={async nome => { const p = await tentar(() => pedir('/pessoas', 'POST', { nome })); if (p?.id) escolher('c' + p.id); }} />
    <Ctx.Provider value={{ toast, setToast }}><Toast /></Ctx.Provider></>;

  const valor = {
    perfil: { membros: familia, user: { id: null } }, toast, setToast, avisar, carregar,
    t: { viagem_gastos: gastos, viagem_pessoas: convidados.map(c => ({ ...c, viagem_id: viagem.id })), lancamentos: [] },
    criar: (r, d) => tentar(() => pedir('/gastos', 'POST', d)),
    editar: (r, id, d) => tentar(() => pedir('/gastos/' + id, 'PATCH', d)),
    remover: (r, g) => tentar(() => pedir('/gastos/' + g.id, 'DELETE'))
  };
  return <Ctx.Provider value={valor}><main className="pg"><DetalheViagem v={viagem} convidado={eu} trocar={() => setEu(null)} /></main><Toast /></Ctx.Provider>;
}

function QuemSou({ viagem, familia, convidados, escolher, entrar }) {
  const [nome, setNome] = useState('');
  return <main className="pg"><header className="topo"><div><span className="mute">Gastos da viagem</span><h1>{viagem.nome}</h1></div>
    <span className="membros">{familia.map(m => <Avatar key={m.id} m={m} size={34} />)}</span></header>
    <h2>Quem é você?</h2>
    {convidados.length > 0 && <div className="card">{convidados.map(c => <button key={c.id} className="row" onClick={() => escolher('c' + c.id)}><Avatar m={{ nome: c.nome, cor: corConvidado(c.id) }} size={34} /><b className="grow t">{c.nome}</b></button>)}</div>}
    <div className="card"><b>{convidados.length ? 'Não está na lista?' : 'Escreva seu nome para entrar'}</b>
      <form className="add-l" style={{ marginTop: 10 }} onSubmit={e => { e.preventDefault(); if (nome.trim()) entrar(nome.trim()); }}>
        <input value={nome} onChange={e => setNome(e.target.value)} maxLength={40} placeholder="Seu nome" aria-label="Seu nome" enterKeyHint="done" /><button className="btn fab-via" aria-label="Entrar"><Plus /></button></form></div>
    <p className="mute centro">Não precisa de conta. Quem tem o link vê os gastos desta viagem e nada mais.</p></main>;
}
