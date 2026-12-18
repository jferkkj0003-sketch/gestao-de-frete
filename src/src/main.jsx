import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { supabase, getCloudAppRole } from './lib/cloud';
import SharedDashboard from './SharedDashboard.jsx';
import InviteSignup from './InviteSignup.jsx';
import './theme.css';
import './modelo.css';
import './solid-dashboard.css';
import './glass.css';
import './consultation-glass.css';
import './app-glass.css';
import './hover-kpi.css';
import './consultation-solid.css';
import './admin-solid.css';

const sharedToken = new URLSearchParams(window.location.search).get('painel');
const inviteToken = new URLSearchParams(window.location.search).get('convite');


const centralMode = new URLSearchParams(window.location.search).get('central');
const centralProvider = 'custom:rc-central';
const centralRedirect = window.location.origin + '/?central=retorno';
const centralLinkKey = 'dde-central-link-uid';
function CentralEntry() {
  const [message, setMessage] = React.useState('Verificando a conta…');
  const [isError, setIsError] = React.useState(false);
  const [busy, setBusy] = React.useState(true);
  const [canLink, setCanLink] = React.useState(false);
  const [canEnter, setCanEnter] = React.useState(false);
  const executed = React.useRef(false);
  const notify = (text, error = false) => { setMessage(text); setIsError(error); setBusy(false); };
  async function current() {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) return null;
    const role = await getCloudAppRole();
    return role ? { user: data.user, role } : null;
  }
  async function signInCentral() {
    setBusy(true); setMessage('Redirecionando para a Central…');
    try {
      sessionStorage.removeItem(centralLinkKey);
      const { error } = await supabase.auth.signInWithOAuth({ provider: centralProvider, options: { redirectTo: centralRedirect, scopes: 'openid email profile' } });
      if (error) throw error;
    } catch { notify('Não foi possível iniciar o login central. Use seu acesso atual.', true); }
  }
  async function linkCentral() {
    setBusy(true); setMessage('Redirecionando para vincular a conta…');
    try {
      const account = await current();
      if (!account || account.role !== 'admin') throw new Error('Conta não autorizada');
      sessionStorage.setItem(centralLinkKey, account.user.id);
      const { data, error } = await supabase.auth.linkIdentity({ provider: centralProvider, options: { redirectTo: centralRedirect, scopes: 'openid email profile' } });
      if (error) throw error;
      if (data?.url) window.location.assign(data.url);
    } catch { sessionStorage.removeItem(centralLinkKey); notify('Não foi possível vincular. Confira seu acesso de administrador.', true); }
  }
  async function finish() {
    const query = new URLSearchParams(window.location.search);
    const expected = sessionStorage.getItem(centralLinkKey);
    sessionStorage.removeItem(centralLinkKey);
    history.replaceState(null, '', '/?central=retorno');
    try {
      if (query.has('error') || !query.get('code')) throw new Error('Retorno inválido');
      const { data, error } = await supabase.auth.exchangeCodeForSession(query.get('code'));
      if (error || !data.session) throw error || new Error('Sessão ausente');
      const account = await current();
      if (!account || (expected && account.user.id !== expected) || !account.user.identities?.some(i => i.provider === centralProvider)) throw new Error('Acesso não confirmado');
      window.location.replace('/');
    } catch { notify('Não foi possível confirmar o acesso central. Use o login anterior e verifique o vínculo.', true); }
  }
  React.useEffect(() => {
    if (executed.current) return;
    executed.current = true;
    if (!supabase) { notify('A conexão não está configurada. Use o login normal.', true); return; }
    if (centralMode === 'retorno') { void finish(); return; }
    current().then(account => {
      const linked = account?.user.identities?.some(i => i.provider === centralProvider);
      if (account?.role === 'admin' && !linked) {
        setCanLink(true); notify('Conta de administrador conectada. Vincule a Central para manter o mesmo usuário e histórico.');
      } else if (centralMode === 'entrar') {
        setCanEnter(true); void signInCentral();
      } else {
        setCanEnter(Boolean(linked)); notify(linked ? 'Conta vinculada. Você pode entrar pela Central.' : 'Entre pela conta atual e volte a esta página para vincular.');
      }
    }).catch(() => notify('Não foi possível verificar a conta. Use o login atual.', true));
  }, []);
  return <main className="login-stage"><section className="login-card"><h2>Gestão de Frete</h2><p className="login-copy">Central de Acesso — Ração Confiança</p><p className={isError ? 'auth-error' : 'login-copy'} role="status">{message}</p>{canLink && <button className="button primary full" disabled={busy} onClick={linkCentral}>Vincular minha conta à Central</button>}{canEnter && <button className="button primary full" disabled={busy} onClick={signInCentral}>Entrar com a Central</button>}<a className="button secondary full" href="/">Usar login deste sistema</a></section></main>;
}

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    {sharedToken ? <SharedDashboard token={sharedToken} /> : inviteToken ? <InviteSignup token={inviteToken} /> : ['entrar','vincular','retorno'].includes(centralMode) ? <CentralEntry /> : <App />}
  </React.StrictMode>,
);
