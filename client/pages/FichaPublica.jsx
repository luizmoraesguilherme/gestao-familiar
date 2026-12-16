import { useEffect, useState } from 'react';
import { Check, HeartPulse, Lock } from 'lucide-react';
import { Anamnese } from './FisioAnamnese.jsx';

// Ficha de saúde que a cliente da Gabi preenche pelo link do WhatsApp: sem login, uso único, vale 7 dias
export default function FichaPublica({ token }) {
  const [info, setInfo] = useState(null); const [erro, setErro] = useState(''); const [feito, setFeito] = useState(false);
  useEffect(() => {
    document.title = 'Ficha de saúde';
    fetch('/api/publico/anamnese/' + token).then(async r => { const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.erro || 'Não consegui abrir a ficha.'); setInfo(j); })
      .catch(e => setErro(e.message));
  }, [token]);
  const enviar = async dados => {
    const r = await fetch('/api/publico/anamnese/' + token, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ anamnese: dados }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { alert(j.erro || 'Não consegui enviar. Tente de novo.'); if (r.status === 410 || r.status === 404) setErro(j.erro); return; }
    setFeito(true); scrollTo(0, 0);
  };
  const quem = info?.profissional || 'Gabriela';
  return <main className="pg pg-ficha">
    <header className="ficha-top"><span className="fis-ico" style={{ width: 52, height: 52, borderRadius: 18 }}><HeartPulse size={26} /></span>
      <div><h1>Ficha de saúde</h1><small className="mute">Fisioterapia com {quem}</small></div></header>
    {erro ? <div className="card ficha-msg"><b>{erro}</b></div>
      : feito ? <div className="card ficha-msg fis-ok"><span className="fis-ico"><Check size={30} /></span><b className="obj-n" style={{ justifyContent: 'center' }}>Ficha enviada!</b><p className="mute" style={{ margin: 0 }}>Obrigada, {info.nome}. A {quem} já recebeu suas respostas. Pode fechar esta página.</p></div>
      : !info ? <p className="mute">Abrindo a ficha…</p>
      : <>
        <div className="card ficha-msg"><b>Oi, {info.nome}! 😊</b><p style={{ margin: '6px 0 0' }}>Responda o que souber. Nada é obrigatório, e o que ficar em branco vocês conversam no atendimento.</p>
          <small className="mute ficha-priv"><Lock size={13} /> Só a {quem} vê estas respostas. O link funciona uma vez só.</small></div>
        <Anamnese publico salvar={enviar} />
      </>}
  </main>;
}
