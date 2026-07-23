import { useRef, useState } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { Dumbbell } from 'lucide-react';
import { useAuthStore } from '../../store/auth.store';
import MeshBackground from '../../components/MeshBackground';
import ThemeToggle from '../../components/ThemeToggle';
import { getOrCreateDeviceId } from '../../lib/device';
import api from '../../lib/api';

function homeFor(role?: string) {
  if (role === 'SUPER_ADMIN') return '/admin';
  if (role === 'CLIENT') return '/home';
  return '/dashboard';
}

/**
 * Création du code PIN local à cet appareil (écrans 3-4 de la maquette, combinés en un seul
 * composant à deux phases). Authentifié — appelé juste après la connexion OTP (?from absent,
 * retour vers l'accueil) ou depuis le profil pour changer son code (?from=profile, retour au profil).
 */
export default function SetupPinPage() {
  const [phase, setPhase] = useState<'create' | 'confirm'>('create');
  const [firstPin, setFirstPin] = useState('');
  const [pin, setPin] = useState(['', '', '', '']);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const refs = useRef<(HTMLInputElement | null)[]>([]);

  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const from = searchParams.get('from');
  const { user } = useAuthStore();

  function resetInputs() {
    setPin(['', '', '', '']);
    setTimeout(() => refs.current[0]?.focus(), 0);
  }

  function handleChange(i: number, val: string) {
    const digit = val.replace(/\D/, '').slice(-1);
    const next = [...pin];
    next[i] = digit;
    setPin(next);
    if (digit && i < 3) refs.current[i + 1]?.focus();
    if (digit && i === 3) handleComplete(next.join(''));
  }

  function handleKeyDown(i: number, e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Backspace' && !pin[i] && i > 0) refs.current[i - 1]?.focus();
  }

  async function handleComplete(code: string) {
    if (code.length < 4) return;

    if (phase === 'create') {
      setFirstPin(code);
      setPhase('confirm');
      resetInputs();
      return;
    }

    if (code !== firstPin) {
      setError('Les deux codes ne correspondent pas. Recommence.');
      setFirstPin('');
      setPhase('create');
      resetInputs();
      return;
    }

    setError('');
    setLoading(true);
    try {
      const deviceId = getOrCreateDeviceId();
      await api.post('/auth/api/v1/auth/pin/setup', { deviceId, pin: code });
      navigate(from === 'profile' ? '/profile' : homeFor(user?.role));
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } }).response?.data?.message;
      setError(msg ?? 'Impossible de configurer le code. Réessaie.');
      setFirstPin('');
      setPhase('create');
      resetInputs();
    } finally {
      setLoading(false);
    }
  }

  const filled = pin.filter(Boolean).length;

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

        <h1 className="text-2xl font-black text-white text-center mb-1">
          {phase === 'create' ? 'Crée ton code' : 'Confirme ton code'}
        </h1>
        <p className="text-sm text-center mb-7" style={{ color: 'rgba(var(--ink-rgb),0.4)' }}>
          {phase === 'create' ? '4 chiffres, propres à cet appareil' : 'Retape les mêmes 4 chiffres'}
        </p>

        <div className="flex justify-center gap-3 mb-6">
          {pin.map((val, i) => (
            <input
              key={i}
              ref={(el) => { refs.current[i] = el; }}
              type="password"
              inputMode="numeric"
              maxLength={1}
              value={val}
              onChange={(e) => handleChange(i, e.target.value)}
              onKeyDown={(e) => handleKeyDown(i, e)}
              disabled={loading}
              className="w-14 h-16 text-center text-2xl font-black rounded-2xl outline-none transition-all duration-150"
              style={{
                background: val ? 'rgba(34,211,238,0.12)' : 'rgba(var(--ink-rgb),0.04)',
                border: val ? '2px solid rgba(34,211,238,0.6)' : '2px solid rgba(var(--ink-rgb),0.08)',
                color: 'var(--text)',
              }}
            />
          ))}
        </div>

        <div className="flex gap-1 mb-6">
          {[0, 1, 2, 3].map(i => (
            <div
              key={i}
              className="flex-1 h-0.5 rounded-full transition-all duration-200"
              style={{ background: i < filled ? '#22d3ee' : 'rgba(var(--ink-rgb),0.08)' }}
            />
          ))}
        </div>

        {error && (
          <div
            className="text-xs rounded-xl px-4 py-3 text-center"
            style={{ color: '#f87171', background: 'rgba(248,113,113,0.08)', border: '1px solid rgba(248,113,113,0.2)' }}
          >
            {error}
          </div>
        )}
      </div>
    </div>
  );
}
