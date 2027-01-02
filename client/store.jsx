import { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';

export const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);
const VAZIO = { contas: [], lancamentos: [], orcamentos: [], metas: [], eventos: [], lembretes: [], compras: [], despensa: [], lugares: [], tarefas: [], pendencias: [], etapas: [], veiculos: [], manutencoes: [], abastecimentos: [], receitas: [], refeicoes: [], fichas: [], treinos: [], treino_metas: [], habitos: [], habito_marcas: [], viagens: [], viagem_gastos: [], viagem_pessoas: [] };

export async function api(url, opts = {}) {
  const r = await fetch('/api' + url, { credentials: 'same-origin', headers: { 'content-type': 'application/json' }, ...opts, body: opts.body ? JSON.stringify(opts.body) : undefined });
  let j = null; try { j = await r.json(); } catch {}
  if (!r.ok) { const e = new Error(j?.erro || 'Sem conexão. Tente de novo.'); e.status = r.status; e.dados = j; throw e; }
  return j;
}

export function Provider({ children }) {
  const [perfil, setPerfil] = useState(undefined); // undefined = carregando, null = deslogado
  const [t, setT] = useState(VAZIO);
  const [toast, setToast] = useState(null);
  const tt = useRef();
  const fila = useRef(Promise.resolve()), mexeu = useRef(0), enviando = useRef(0);

  const avisar = useCallback((msg, desfazer) => { setToast({ msg, desfazer }); clearTimeout(tt.current); tt.current = setTimeout(() => setToast(null), 4500); }, []);
  const carregar = useCallback(async () => { const n = mexeu.current; try { const d = await api('/tudo'); if (enviando.current || n !== mexeu.current) return; setT({ ...VAZIO, ...d }); } catch (e) { if (e.status === 401) setPerfil(null); } }, []);

  useEffect(() => { api('/eu').then(p => { setPerfil(p); carregar(); }).catch(() => setPerfil(null)); }, [carregar]);
  useEffect(() => {
    if (!perfil) return;
    const id = setInterval(() => document.visibilityState === 'visible' && carregar(), 20000);
    const vis = () => document.visibilityState === 'visible' && carregar();
    document.addEventListener('visibilitychange', vis);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', vis); };
  }, [perfil, carregar]);

  const criar = useCallback(async (r, dados) => {
    const temp = { ...dados, id: 'tmp' + Math.random() };
    setT(s => ({ ...s, [r]: [...s[r], temp] }));
    try { const novo = await api('/' + r, { method: 'POST', body: dados }); setT(s => ({ ...s, [r]: s[r].map(x => x.id === temp.id ? novo : x) })); return novo; }
    catch (e) { setT(s => ({ ...s, [r]: s[r].filter(x => x.id !== temp.id) })); avisar(e.message); }
  }, [avisar]);
  const editar = useCallback(async (r, id, dados) => {
    let antes; setT(s => { antes = s[r].find(x => x.id === id); return { ...s, [r]: s[r].map(x => x.id === id ? { ...x, ...dados } : x) }; });
    try { const n = await api(`/${r}/${id}`, { method: 'PATCH', body: dados }); setT(s => ({ ...s, [r]: s[r].map(x => x.id === id ? n : x) })); return n; }
    catch (e) { if (antes) setT(s => ({ ...s, [r]: s[r].map(x => x.id === id ? antes : x) })); avisar(e.message); }
  }, [avisar]);
  const remover = useCallback(async (r, item, silencioso) => {
    setT(s => ({ ...s, [r]: s[r].filter(x => x.id !== item.id) }));
    try { await api(`/${r}/${item.id}`, { method: 'DELETE' });
      if (!silencioso) { const { id, household_id, created_at, updated_at, ...resto } = item; avisar('Apagado', () => criar(r, resto)); } }
    catch (e) { setT(s => ({ ...s, [r]: [...s[r], item] })); avisar(e.message); }
  }, [avisar, criar]);

  // Check-in de hábito: muda na tela na hora e envia em ordem, para toques rápidos no + não se perderem
  const marcarHabito = useCallback((habito_id, user_id, data, qtd) => {
    mexeu.current++; enviando.current++;
    setT(s => ({ ...s, habito_marcas: [...s.habito_marcas.filter(x => !(x.habito_id === habito_id && x.user_id === user_id && x.data === data)),
      ...(qtd == null ? [] : [{ id: 'm' + Math.random(), habito_id, user_id, data, qtd }])] }));
    fila.current = fila.current.then(() => api(`/habitos/${habito_id}/marca`, { method: 'POST', body: { data, qtd } })).then(() => { enviando.current--; },
      e => { enviando.current--; avisar(e.message); return carregar(); });
    return fila.current;
  }, [avisar, carregar]);

  const sair = async () => { await api('/auth/sair', { method: 'POST' }).catch(() => {}); setPerfil(null); setT(VAZIO); };
  const entrou = p => { setPerfil(p); carregar(); };
  const membro = id => perfil?.membros.find(m => m.id === Number(id));

  return <Ctx.Provider value={{ perfil, setPerfil, t, criar, editar, remover, marcarHabito, avisar, toast, setToast, sair, entrou, membro, carregar }}>{children}</Ctx.Provider>;
}
