import { useEffect, useRef, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Phone, Mail, Dumbbell } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { PhoneInput } from '../../components/ui/PhoneInput';
import { Avatar } from '../../components/ui/Avatar';
import MeshBackground from '../../components/MeshBackground';
import ThemeToggle from '../../components/ThemeToggle';
import { useAuthStore, userFromToken } from '../../store/auth.store';
import { getDeviceId, clearDeviceId } from '../../lib/device';
import api from '../../lib/api';
import type { TokenPair } from '../../types';

interface DeviceIdentity {
  firstName: string | null;
  avatarInitial: string;
}

function homeFor(role?: string) {
  if (role === 'SUPER_ADMIN') return '/admin';
  if (role === 'CLIENT') return '/home';
  return '/dashboard';
}

/**
 * Point d'entrée client, sans mot de passe. Routeur à deux visages :
 *  - appareil déjà lié à un code PIN (device_id reconnu) → connexion rapide 4 chiffres
 *  - sinon → téléphone/email puis OTP (VerifyLoginOtpPage) puis création du PIN (SetupPinPage)
 * Le staff/propriétaire/admin garde /login/password (mot de passe classique).
 */
export default function LoginPage() {
  const [step, setStep] = useState<'loading' | 'entry' | 'quickpin'>('loading');
  const [identity, setIdentity] = useState<DeviceIdentity | null>(null);

  const [tab, setTab] = useState<'phone' | 'email'>('phone');
  const [identifier, setIdentifier] = useState('');
  const [entryLoading, setEntryLoading] = useState(false);
  const [entryError, setEntryError] = useState('');

  const [pin, setPin] = useState(['', '', '', '']);
  const [pinLoading, setPinLoading] = useState(false);
  const [pinError, setPinError] = useState('');
  const pinRefs = useRef<(HTMLInputElement | null)[]>([]);

  const navigate = useNavigate();
  const { login } = useAuthStore();

  useEffect(() => {
    const deviceId = getDeviceId();
    if (!deviceId) { setStep('entry'); return; }
    api.get<DeviceIdentity>(`/auth/api/v1/auth/pin/device/${deviceId}`)
      .then(({ data }) => { setIdentity(data); setStep('quickpin'); })
      .catch(() => setStep('entry'));
  }, []);

  async function handleEntrySubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!identifier) { setEntryError('Renseignez votre numéro ou votre email.'); return; }
    setEntryError('');
    setEntryLoading(true);
    try {
      await api.post('/auth/api/v1/auth/login/otp-request', { identifier });
      navigate('/login/otp', { state: { identifier } });
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } }).response?.data?.message;
      setEntryError(msg ?? "Impossible d'envoyer le code. Vérifiez l'identifiant saisi.");
    } finally {
      setEntryLoading(false);
    }
  }

  function handlePinChange(i: number, val: string) {
    const digit = val.replace(/\D/, '').slice(-1);
    const next = [...pin];
    next[i] = digit;
    setPin(next);
    if (digit && i < 3) pinRefs.current[i + 1]?.focus();
    if (digit && i === 3) submitPin(next.join(''));
  }

  function handlePinKeyDown(i: number, e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Backspace' && !pin[i] && i > 0) pinRefs.current[i - 1]?.focus();
  }

  async function submitPin(code: string) {
    const deviceId = getDeviceId();
    if (!deviceId || code.length < 4) return;
    setPinError('');
    setPinLoading(true);
    try {
      const { data } = await api.post<TokenPair>('/auth/api/v1/auth/pin/login', { deviceId, pin: code });
      const user = userFromToken(data.access_token);
      if (!user) throw new Error('Token invalide');
      login(data.access_token, user, data.refresh_token);
      navigate(homeFor(user.role));
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } }).response?.data?.message;
      setPinError(msg ?? 'Code incorrect.');
      setPin(['', '', '', '']);
      pinRefs.current[0]?.focus();
    } finally {
      setPinLoading(false);
    }
  }

  function forgotPin() {
    clearDeviceId();
    setPin(['', '', '', '']);
    setPinError('');
    setStep('entry');
  }

  if (step === 'loading') {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: 'var(--bg)' }}>
        <MeshBackground />
      </div>
    );
  }

  return (
    <div
      className="min-h-screen flex items-center justify-center px-4 py-12 relative overflow-hidden"
      style={{ background: 'var(--bg)' }}
    >
      <MeshBackground />
      <ThemeToggle />

      <div
        className="w-full max-w-sm relative z-10 glass-card p-6 sm:p-8"
        style={{ boxShadow: '0 24px 80px rgba(0,0,0,0.6)' }}
      >
        <Link to="/" className="flex items-center justify-center gap-2.5 mb-8 transition-opacity hover:opacity-80">
          <div
            className="w-10 h-10 rounded-2xl flex items-center justify-center"
            style={{ background: 'linear-gradient(135deg,#22d3ee,#0ea5e9)', boxShadow: '0 0 20px rgba(34,211,238,0.35)' }}
          >
            <Dumbbell size={18} style={{ color: '#030407' }} />
          </div>
          <span className="font-black text-xl text-white tracking-tight">FitTrace</span>
        </Link>

        {step === 'entry' && (
          <>
            <h1 className="text-2xl font-black text-white text-center mb-1">Bienvenue</h1>
            <p className="text-sm text-center mb-7" style={{ color: 'rgba(var(--ink-rgb),0.4)' }}>
              Continue avec ton numéro ou ton email
            </p>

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

            <form onSubmit={handleEntrySubmit} className="space-y-4">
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

              {entryError && (
                <div
                  className="text-xs rounded-xl px-4 py-3"
                  style={{ color: '#f87171', background: 'rgba(248,113,113,0.08)', border: '1px solid rgba(248,113,113,0.2)' }}
                >
                  {entryError}
                </div>
              )}

              <Button type="submit" className="w-full" size="lg" loading={entryLoading}>
                Continuer
              </Button>
            </form>

            <p className="mt-6 text-sm text-center" style={{ color: 'rgba(var(--ink-rgb),0.4)' }}>
              <Link to="/login/password" className="font-semibold transition-opacity hover:opacity-70" style={{ color: '#22d3ee' }}>
                Connexion par mot de passe (staff)
              </Link>
            </p>
            <p className="mt-3 text-sm text-center" style={{ color: 'rgba(var(--ink-rgb),0.4)' }}>
              Pas de compte ?{' '}
              <Link to="/register" className="font-bold transition-opacity hover:opacity-70" style={{ color: '#22d3ee' }}>
                S'inscrire
              </Link>
            </p>
          </>
        )}

        {step === 'quickpin' && (
          <>
            <div className="flex justify-center mb-4">
              <Avatar name={identity?.firstName || identity?.avatarInitial || '?'} size="lg" />
            </div>
            <h1 className="text-xl font-black text-white text-center mb-1">
              Bon retour{identity?.firstName ? ` ${identity.firstName}` : ''} 👋
            </h1>
            <p className="text-sm text-center mb-7" style={{ color: 'rgba(var(--ink-rgb),0.4)' }}>
              Entre ton code
            </p>

            <div className="flex justify-center gap-3 mb-6" onPaste={(e) => {
              e.preventDefault();
              const text = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 4);
              if (text.length === 4) { setPin(text.split('')); submitPin(text); }
            }}>
              {pin.map((val, i) => (
                <input
                  key={i}
                  ref={(el) => { pinRefs.current[i] = el; }}
                  type="password"
                  inputMode="numeric"
                  maxLength={1}
                  value={val}
                  onChange={(e) => handlePinChange(i, e.target.value)}
                  onKeyDown={(e) => handlePinKeyDown(i, e)}
                  disabled={pinLoading}
                  className="w-14 h-16 text-center text-2xl font-black rounded-2xl outline-none transition-all duration-150"
                  style={{
                    background: val ? 'rgba(34,211,238,0.12)' : 'rgba(var(--ink-rgb),0.04)',
                    border: val ? '2px solid rgba(34,211,238,0.6)' : '2px solid rgba(var(--ink-rgb),0.08)',
                    color: 'var(--text)',
                  }}
                />
              ))}
            </div>

            {pinError && (
              <div
                className="text-xs rounded-xl px-4 py-3 mb-4 text-center"
                style={{ color: '#f87171', background: 'rgba(248,113,113,0.08)', border: '1px solid rgba(248,113,113,0.2)' }}
              >
                {pinError}
              </div>
            )}

            <div className="flex items-center justify-between text-sm">
              <button
                onClick={forgotPin}
                className="font-semibold transition-opacity hover:opacity-70"
                style={{ color: '#22d3ee', background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
              >
                Code oublié ?
              </button>
              <button
                onClick={forgotPin}
                className="font-medium transition-opacity hover:opacity-70"
                style={{ color: 'rgba(var(--ink-rgb),0.4)', background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
              >
                Pas toi ?
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
