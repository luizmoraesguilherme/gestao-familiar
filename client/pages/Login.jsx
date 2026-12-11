import { useState } from 'react';
import { api, useApp } from '../store.jsx';
import { Abas } from '../ui.jsx';

export default function Login() {
  const { entrou } = useApp();
  const [modo, setModo] = useState('entrar');
  const [convite, setConvite] = useState(false);
  const [v, setV] = useState({ nome: '', email: '', senha: '', codigo: '', reset: '' });
  const [erro, setErro] = useState(''); const [env, setEnv] = useState(false);
  const set = k => e => setV(s => ({ ...s, [k]: e.target.value }));
  const enviar = async e => {
    e.preventDefault(); setErro(''); setEnv(true);
    try { entrou(modo === 'redefinir' ? await api('/auth/redefinir', { method: 'POST', body: { email: v.email, codigo: v.reset, senha: v.senha } }) : await api(modo === 'entrar' ? '/auth/entrar' : '/auth/cadastro', { method: 'POST', body: { ...v, codigo: convite ? v.codigo : '' } })); }
    catch (x) { setErro(x.message); } finally { setEnv(false); }
  };
  return <div className="login">
    <div className="login-arte" aria-hidden="true">
      <span className="b b1" /><span className="b b2" /><span className="b b3" /><span className="b b4" />
      <svg viewBox="0 0 200 160" className="casinha"><path d="M100 18 22 80v62a8 8 0 0 0 8 8h140a8 8 0 0 0 8-8V80z" fill="#fff" /><path d="M100 132s-30-19-30-40a16 16 0 0 1 30-8 16 16 0 0 1 30 8c0 21-30 40-30 40z" fill="#ff6b4a" /><circle cx="160" cy="30" r="13" fill="#ffd34d" /></svg>
    </div>
    <div className="login-box">
      <h1>Família Moraes</h1>
      <p className="sub">Contas, lista do mercado, agenda e rolês dos dois, tudo num lugar só.</p>
      {modo === 'redefinir' ? <p className="mute">Peça para a outra pessoa da família abrir o Perfil e tocar em "Esqueceu a senha?" ao lado do seu nome. Ela vai receber um código.</p>
        : <Abas itens={[['entrar', 'Entrar'], ['criar', 'Criar conta']]} valor={modo} mudar={m => { setModo(m); setErro(''); }} />}
      <form onSubmit={enviar} className="form">
        {modo === 'criar' && <div className="campo"><label htmlFor="l_nome">Seu nome</label><input id="l_nome" required value={v.nome} onChange={set('nome')} autoComplete="given-name" /></div>}
        <div className="campo"><label htmlFor="l_email">E-mail</label><input id="l_email" type="email" required value={v.email} onChange={set('email')} autoComplete="email" /></div>
        {modo === 'redefinir' && <div className="campo"><label htmlFor="l_reset">Código</label><input id="l_reset" required value={v.reset} onChange={set('reset')} placeholder="Ex.: 4F9A2C" style={{ textTransform: 'uppercase' }} /></div>}
        <div className="campo"><label htmlFor="l_senha">{modo === 'redefinir' ? 'Nova senha' : 'Senha'}</label><input id="l_senha" type="password" required minLength={6} value={v.senha} onChange={set('senha')} autoComplete={modo === 'entrar' ? 'current-password' : 'new-password'} /></div>
        {modo === 'criar' && <>
          <button type="button" className={'toggle' + (convite ? ' on' : '')} onClick={() => setConvite(!convite)}><span className="tg">✓</span>Tenho um código de convite</button>
          {convite && <div className="campo"><label htmlFor="l_cod">Código que a outra pessoa te mandou</label><input id="l_cod" value={v.codigo} onChange={set('codigo')} placeholder="Ex.: 7F3A9C" style={{ textTransform: 'uppercase' }} /></div>}
          {!convite && <p className="mute">Vamos criar a família de vocês. Depois é só mandar o código de convite para o seu amor.</p>}
        </>}
        {erro && <p className="erro" role="alert">{erro}</p>}
        <button className="btn grande" disabled={env}>{env ? 'Um segundo…' : modo === 'entrar' ? 'Entrar' : modo === 'redefinir' ? 'Salvar nova senha' : 'Criar conta'}</button>
        {modo === 'entrar' && <button type="button" className="link-btn" onClick={() => { setModo('redefinir'); setErro(''); }}>Esqueci a senha</button>}
        {modo === 'redefinir' && <button type="button" className="link-btn" onClick={() => { setModo('entrar'); setErro(''); }}>Voltar para o login</button>}
      </form>
    </div>
  </div>;
}
