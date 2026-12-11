import { useState } from 'react';
import { ArrowLeft, Copy, LogOut, Share2, KeyRound } from 'lucide-react';
import { api, useApp } from '../store.jsx';
import { Avatar, Formulario } from '../ui.jsx';

const CORES = ['#ff6b4a', '#4a7dff', '#22b07d', '#f5a623', '#a35cff', '#ff4fa3'];
export default function Perfil() {
  const { perfil, setPerfil, sair, avisar } = useApp();
  const [k, setK] = useState(0);
  const [codSenha, setCodSenha] = useState(null);
  const gerarCod = async m => { try { const r = await api(`/membros/${m.id}/codigo-senha`, { method: 'POST' }); setCodSenha({ nome: m.nome, ...r }); } catch (e) { avisar(e.message); } };
  const cod = perfil.familia.codigo;
  const msg = `Bora organizar a casa juntos? Baixa o app ${location.origin} e cria sua conta com o código ${cod}`;
  const copiar = async () => { try { await navigator.clipboard.writeText(msg); avisar('Convite copiado!'); } catch { avisar('Não deu para copiar. Código: ' + cod); } };
  const compartilhar = async () => { try { await navigator.share({ text: msg }); } catch { copiar(); } };
  const salvarFam = async d => { try { setPerfil(await api('/familia', { method: 'PATCH', body: d })); avisar('Salvo'); } catch (e) { avisar(e.message); } };
  const salvarEu = async d => { try { setPerfil(await api('/eu', { method: 'PATCH', body: d })); avisar('Salvo'); setK(k + 1); } catch (e) { avisar(e.message); } };
  return <>
    <header className="topo"><div><a href="#/mais" className="voltar"><ArrowLeft size={18} /> Mais</a><h1>{perfil.familia.nome}</h1></div></header>
    <div className="card convite">
      <span>Código de convite</span><b className="codigo">{cod}</b>
      <p className="mute">Quem criar conta com esse código entra na família e vê tudo junto com vocês.</p>
      <div className="acts">{navigator.share && <button className="btn" onClick={compartilhar}><Share2 size={18} /> Enviar convite</button>}<button className="btn leve" onClick={copiar}><Copy size={18} /> Copiar</button></div>
    </div>
    <h2>Quem está aqui</h2>
    <div className="card">{perfil.membros.map(m => <div key={m.id} className="row"><Avatar m={m} size={36} /><b className="grow">{m.nome}{m.id === perfil.user.id && <span className="mute"> (você)</span>}</b>
      {m.id !== perfil.user.id && <button className="mini" onClick={() => gerarCod(m)}><KeyRound size={14} /> Esqueceu a senha?</button>}</div>)}
      {codSenha && <div className="cod-senha"><span>Código para {codSenha.nome} redefinir a senha:</span><b className="codigo">{codSenha.codigo}</b><small className="mute">Vale por {codSenha.validoMin} minutos. Na tela de login, toque em "Esqueci a senha".</small></div>}
      {perfil.membros.length < 2 && <p className="mute" style={{ margin: '8px 0 0' }}>Mande o código acima para o seu amor entrar.</p>}</div>
    <h2>Sua cor</h2>
    <div className="card cores">{CORES.map(c => <button key={c} aria-label={'Cor ' + c} className={perfil.user.cor === c ? 'on' : ''} style={{ background: c }} onClick={() => salvarEu({ cor: c })} />)}</div>
    <h2>Nomes</h2>
    <div className="card"><Formulario key={'f' + k} campos={[{ k: 'nome', label: 'Nome da família', req: true }]} inicial={{ id: 1, nome: perfil.familia.nome }} salvar={salvarFam} />
      <Formulario key={'u' + k} campos={[{ k: 'nome', label: 'Seu nome', req: true }]} inicial={{ id: 1, nome: perfil.user.nome }} salvar={salvarEu} /></div>
    <button className="btn grande sair" onClick={sair}><LogOut size={18} /> Sair</button>
    <p className="mute centro">Dica: no iPhone, abra no Safari, toque em Compartilhar e depois em “Adicionar à Tela de Início”.</p>
  </>;
}
