import { createRoot } from 'react-dom/client';
import { useEffect, useState } from 'react';
import { Home, Wallet, CalendarHeart, ShoppingBasket, LayoutGrid } from 'lucide-react';
import { Provider, useApp } from './store.jsx';
import { Toast } from './ui.jsx';
import Login from './pages/Login.jsx';
import Inicio from './pages/Inicio.jsx';
import Financas from './pages/Financas.jsx';
import Agenda from './pages/Agenda.jsx';
import Compras from './pages/Compras.jsx';
import Lugares from './pages/Lugares.jsx';
import Tarefas from './pages/Tarefas.jsx';
import Perfil from './pages/Perfil.jsx';
import Objetivos from './pages/Objetivos.jsx';
import Mais from './pages/Mais.jsx';
import Carro from './pages/Carro.jsx';
import Fisio from './pages/Fisio.jsx';
import Treino from './pages/Treino.jsx';
import Habitos from './pages/Habitos.jsx';
import Viagens from './pages/Viagens.jsx';
import ViagemPublica from './pages/ViagemPublica.jsx';
import './style.css';

const PAGINAS = { inicio: Inicio, financas: Financas, agenda: Agenda, compras: Compras, lugares: Lugares, tarefas: Tarefas, perfil: Perfil, objetivos: Objetivos, mais: Mais, carro: Carro, fisio: Fisio, treino: Treino, habitos: Habitos, viagens: Viagens };
const NAV = [['inicio', 'Início', Home], ['financas', 'Finanças', Wallet], ['agenda', 'Agenda', CalendarHeart], ['compras', 'Compras', ShoppingBasket], ['mais', 'Mais', LayoutGrid]];
const rota = () => { const h = location.hash.replace(/^#\/?/, '').split('/')[0]; return PAGINAS[h] ? h : 'inicio'; };

function App() {
  const { perfil } = useApp();
  const [pag, setPag] = useState(rota);
  useEffect(() => { const f = () => { setPag(rota()); scrollTo(0, 0); }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  if (perfil === undefined) return <div className="splash"><div className="logo-bolha" /></div>;
  if (!perfil) return <><Login /><Toast /></>;
  const P = PAGINAS[pag];
  return <>
    <main className={'pg pg-' + pag}><P /></main>
    <nav className="nav">{NAV.map(([k, t, I]) => <a key={k} href={'#/' + k} className={pag === k || (k === 'mais' && ['objetivos', 'tarefas', 'lugares', 'perfil', 'carro', 'fisio', 'treino', 'habitos', 'viagens'].includes(pag)) ? 'on' : ''}><I size={24} strokeWidth={pag === k ? 2.4 : 2} /><span>{t}</span></a>)}</nav>
    <Toast />
  </>;
}

// /viagem/<token>: gastos de uma viagem para quem vai junto, sem login nem nada do resto do app
const viagem = location.pathname.match(/^\/viagem\/([A-Za-z0-9_-]{32})\/?$/);
createRoot(document.getElementById('root')).render(viagem ? <ViagemPublica token={viagem[1]} /> : <Provider><App /></Provider>);
if (!viagem && 'serviceWorker' in navigator && location.hostname !== 'localhost') navigator.serviceWorker.register('/sw.js').catch(() => {});
