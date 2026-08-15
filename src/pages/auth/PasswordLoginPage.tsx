import { useState } from 'react';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import { Phone, Mail, Lock, Eye, EyeOff, Dumbbell } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { PhoneInput } from '../../components/ui/PhoneInput';
import { useAuthStore } from '../../store/auth.store';
import { userFromToken } from '../../store/auth.store';
import MeshBackground from '../../components/MeshBackground';
import ThemeToggle from '../../components/ThemeToggle';
import api from '../../lib/api';
import type { TokenPair } from '../../types';

const floatingBadges = [
  { text: '247 entrées aujourd\'hui', emoji: '✓', style: { top: '12%', left: '5%' }, delay: '0s' },
  { text: '124 membres actifs', emoji: '💪', style: { top: '20%', right: '6%' }, delay: '1.5s' },
  { text: '450K FCFA ce mois', emoji: '💰', style: { bottom: '18%', right: '8%' }, delay: '0.8s' },
];

/**
 * Connexion par mot de passe — point d'entrée du back-office (propriétaire/staff/super admin).
 * Les clients passent par le flux sans mot de passe (LoginPage.tsx → /login), ce formulaire reste
 * disponible en secours via le lien "Connexion par mot de passe" sur cet écran.
 */
export default function PasswordLoginPage() {
  const [tab, setTab] = useState<'phone' | 'email'>('phone');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const { login, refreshSession } = useAuthStore();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const tenantId = searchParams.get('tenantId');
  const returnTo = searchParams.get('returnTo');
  // Sécurité : n'honore qu'un chemin relatif interne (ex: revenir sur l'écran de badge après
  // reconnexion depuis un QR code) — jamais une URL externe fournie via le paramètre.
  const safeReturnTo = returnTo && returnTo.startsWith('/') && !returnTo.startsWith('//') ? returnTo : null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!identifier || !password) { setError('Veuillez remplir tous les champs.'); return; }
    if (!/^\d{4}$/.test(password)) { setError('Le code de connexion doit comporter exactement 4 chiffres.'); return; }
    setError('');
    setLoading(true);
    try {
      const { data } = await api.post<TokenPair>('/auth/api/v1/auth/login', {
        identifier,
        password,
      });
      const user = userFromToken(data.access_token);
      if (!user) throw new Error('Token invalide');
      login(data.access_token, user, data.refresh_token);
      if (user.mustChangePassword) {
        navigate('/first-login-code', { replace: true });
        return;
      }
      if (tenantId && user.role === 'CLIENT' && user.tenantId !== tenantId) {
        if (user.tenantId) {
          // Déjà membre d'une autre salle : on ne bascule pas silencieusement, il doit la quitter d'abord.
          setError('Vous êtes déjà membre d\'une autre salle. Quittez-la depuis "Mon abonnement" avant de rejoindre celle-ci.');
          navigate('/subscriptions/my');
          return;
        }
        try {
          await api.patch(`/auth/api/v1/auth/users/${user.id}/tenant`, { tenantId });
          await api.post('/clients/api/v1/clients', {
            userId: user.id,
            tenantId,
            firstName: user.firstName ?? '',
            lastName: user.lastName ?? '',
            phone: user.phone,
            email: user.email,
          }).catch(() => {}); // tolère "déjà inscrit" (ex: rejoindre après un départ)
          await refreshSession();
        } catch {
          // Le rattachement à la nouvelle salle a échoué : l'utilisateur reste connecté normalement.
        }
      }
      navigate(safeReturnTo ?? (user.role === 'CLIENT' ? '/home' : '/dashboard'));
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } }).response?.data?.message;
      setError(msg ?? 'Identifiants incorrects. Réessayez.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="min-h-screen flex items-center justify-center px-4 py-12 relative overflow-hidden"
      style={{ background: 'var(--bg)' }}
    >
      <MeshBackground />
      <ThemeToggle />

      {/* Floating stat badges */}
      {floatingBadges.map((badge, i) => (
        <div
          key={i}
          className="hidden lg:flex items-center gap-2 glass-card px-4 py-2.5 animate-float"
          style={{
            position: 'fixed',
            ...badge.style,
            animationDelay: badge.delay,
            fontSize: '12px',
            fontWeight: 600,
            color: 'rgba(var(--ink-rgb),0.75)',
            zIndex: 0,
          }}
        >
          <span>{badge.emoji}</span>
          <span>{badge.text}</span>
        </div>
      ))}

      {/* Main card */}
      <div
        className="w-full max-w-sm relative z-10 glass-card p-8"
        style={{ boxShadow: '0 24px 80px rgba(0,0,0,0.6)' }}
      >
        {/* Brand */}
        <Link to="/" className="flex items-center justify-center gap-2.5 mb-8 transition-opacity hover:opacity-80">
          <div
            className="w-10 h-10 rounded-2xl flex items-center justify-center"
            style={{ background: 'linear-gradient(135deg,#22d3ee,#0ea5e9)', boxShadow: '0 0 20px rgba(34,211,238,0.35)' }}
          >
            <Dumbbell size={18} style={{ color: '#030407' }} />
          </div>
          <span className="font-black text-xl text-white tracking-tight">FitTrace</span>
        </Link>

        <h1 className="text-3xl font-black text-white text-center mb-1">Bon retour 👋</h1>
        <p className="text-sm text-center mb-7" style={{ color: 'rgba(var(--ink-rgb),0.4)' }}>
          Connectez-vous à votre espace
        </p>

        {/* Tab switcher */}
        <div
          className="flex rounded-full p-1 mb-6 gap-1"
          style={{ background: 'rgba(var(--ink-rgb),0.05)', border: '1px solid rgba(var(--ink-rgb),0.07)' }}
        >
          {(['phone', 'email'] as const).map((t) => (
            <button
              key={t}
              onClick={() => { setTab(t); setIdentifier(''); }}
              className="flex-1 flex items-center justify-center gap-1.5 h-9 rounded-full text-xs font-bold transition-all duration-150"
              style={
                tab === t
                  ? { background: 'rgba(34,211,238,0.15)', color: '#22d3ee', border: '1px solid rgba(34,211,238,0.25)' }
                  : { color: 'rgba(var(--ink-rgb),0.4)' }
              }
            >
              {t === 'phone' ? <Phone size={13} /> : <Mail size={13} />}
              {t === 'phone' ? 'Téléphone' : 'Email'}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {tab === 'phone' ? (
            <PhoneInput label="Téléphone" value={identifier} onChange={setIdentifier} autoComplete="tel" />
          ) : (
            <Input
              label="Email"
              type="email"
              placeholder="vous@exemple.com"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              leftIcon={<Mail size={15} />}
              autoComplete="email"
            />
          )}
          <div>
            <Input
              label="Code de connexion"
              type={showPwd ? 'text' : 'password'}
              placeholder="0000"
              value={password}
              onChange={(e) => setPassword(e.target.value.replace(/\D/g, '').slice(0, 4))}
              inputMode="numeric"
              maxLength={4}
              pattern="[0-9]{4}"
              leftIcon={<Lock size={15} />}
              rightIcon={
                <button
                  type="button"
                  onClick={() => setShowPwd((v) => !v)}
                  style={{ color: 'rgba(var(--ink-rgb),0.35)', background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
                >
                  {showPwd ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              }
              autoComplete="current-password"
            />
            <div className="flex justify-end mt-2">
              <Link
                to="/forgot-password"
                state={identifier ? { identifier } : undefined}
                className="text-xs font-semibold transition-opacity hover:opacity-70"
                style={{ color: '#22d3ee' }}
              >
                Mot de passe oublié ?
              </Link>
            </div>
          </div>

          {error && (
            <div
              className="text-xs rounded-xl px-4 py-3"
              style={{
                color: '#f87171',
                background: 'rgba(248,113,113,0.08)',
                border: '1px solid rgba(248,113,113,0.2)',
              }}
            >
              {error}
            </div>
          )}

          <Button type="submit" className="w-full" size="lg" loading={loading}>
            Se connecter
          </Button>
        </form>

        <p className="mt-4 text-sm text-center" style={{ color: 'rgba(var(--ink-rgb),0.4)' }}>
          Pas de compte ?{' '}
          <Link
            to="/register"
            className="font-bold transition-opacity hover:opacity-70"
            style={{ color: '#22d3ee' }}
          >
            S'inscrire
          </Link>
        </p>
      </div>
    </div>
  );
}
