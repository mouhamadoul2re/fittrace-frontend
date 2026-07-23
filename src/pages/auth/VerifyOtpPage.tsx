import { useState, useRef, useEffect } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { Mail, MessageSquare, RefreshCw, Dumbbell } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { useAuthStore } from '../../store/auth.store';
import { userFromToken } from '../../store/auth.store';
import MeshBackground from '../../components/MeshBackground';
import ThemeToggle from '../../components/ThemeToggle';
import api from '../../lib/api';
import type { TokenPair } from '../../types';

interface LocationState {
  phone?: string;
  email?: string;
  referralCode?: string;
}

function homeFor(role?: string) {
  if (role === 'SUPER_ADMIN') return '/admin';
  if (role === 'CLIENT') return '/subscriptions/my';
  return '/dashboard';
}

export default function VerifyOtpPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const state = (location.state as LocationState) ?? {};
  const { phone = '', email, referralCode } = state;

  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [cooldown, setCooldown] = useState(0);

  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const { login } = useAuthStore();

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setInterval(() => setCooldown((c) => c - 1), 1000);
    return () => clearInterval(t);
  }, [cooldown]);

  function handleChange(i: number, val: string) {
    const digit = val.replace(/\D/, '').slice(-1);
    const next = [...otp];
    next[i] = digit;
    setOtp(next);
    if (digit && i < 5) refs.current[i + 1]?.focus();
  }

  function handleKeyDown(i: number, e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Backspace' && !otp[i] && i > 0) refs.current[i - 1]?.focus();
  }

  function handlePaste(e: React.ClipboardEvent) {
    e.preventDefault();
    const text = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (text.length === 6) {
      setOtp(text.split(''));
      refs.current[5]?.focus();
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const code = otp.join('');
    if (code.length < 6) { setError('Entrez le code à 6 chiffres.'); return; }
    setError('');
    setLoading(true);
    try {
      const { data } = await api.post<TokenPair>('/auth/api/v1/auth/verify-otp', {
        phone, code,
        ...(referralCode ? { referralCode } : {}),
      });
      const user = userFromToken(data.access_token);
      if (!user) throw new Error('Token invalide');
      login(data.access_token, user, data.refresh_token);
      // Le profil client (nom/tenant/téléphone déjà connus côté serveur depuis /register) est
      // créé automatiquement par le backend pendant verify-otp — pas de second appel nécessaire ici.
      navigate(homeFor(user.role));
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } }).response?.data?.message;
      setError(msg ?? 'Code incorrect ou expiré.');
    } finally {
      setLoading(false);
    }
  }

  async function handleResend() {
    setResending(true);
    try {
      await api.post('/auth/api/v1/auth/resend-otp', { phone });
      setSuccess('Code renvoyé !');
      setCooldown(60);
      setTimeout(() => setSuccess(''), 3000);
    } catch {
      setError('Impossible de renvoyer le code.');
    } finally {
      setResending(false);
    }
  }

  const filled = otp.filter(Boolean).length;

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

        {/* Icon with pulse animation */}
        <div className="flex justify-center mb-6">
          <div className="relative">
            <div
              className="w-16 h-16 rounded-2xl flex items-center justify-center animate-pulse-glow"
              style={{ background: 'rgba(34,211,238,0.12)', border: '1px solid rgba(34,211,238,0.2)' }}
            >
              {email ? <Mail size={28} style={{ color: '#22d3ee' }} /> : <MessageSquare size={28} style={{ color: '#22d3ee' }} />}
            </div>
            {/* Ping rings */}
            <div
              className="absolute inset-0 rounded-2xl"
              style={{ border: '1px solid rgba(34,211,238,0.15)', animation: 'ping-slow 2s cubic-bezier(0,0,0.2,1) infinite' }}
            />
          </div>
        </div>

        <h1 className="text-2xl font-black text-white text-center mb-1">Vérification OTP</h1>
        <p className="text-sm text-center mb-7" style={{ color: 'rgba(var(--ink-rgb),0.4)' }}>
          {email
            ? <>Code envoyé par email à <span className="text-white font-semibold">{email}</span></>
            : <>Code envoyé au <span className="text-white font-semibold">{phone}</span></>}
        </p>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* 6-digit boxes */}
          <div className="flex justify-center gap-1.5 sm:gap-2.5" onPaste={handlePaste}>
            {otp.map((val, i) => (
              <input
                key={i}
                ref={(el) => { refs.current[i] = el; }}
                type="text"
                inputMode="numeric"
                maxLength={1}
                value={val}
                onChange={(e) => handleChange(i, e.target.value)}
                onKeyDown={(e) => handleKeyDown(i, e)}
                className="flex-1 min-w-0 aspect-[4/5] text-center text-lg sm:text-2xl font-black rounded-2xl outline-none transition-all duration-150"
                style={{
                  maxWidth: '48px',
                  background: val ? 'rgba(34,211,238,0.12)' : 'rgba(var(--ink-rgb),0.04)',
                  border: val
                    ? '2px solid rgba(34,211,238,0.6)'
                    : '2px solid rgba(var(--ink-rgb),0.08)',
                  color: 'var(--text)',
                  boxShadow: val ? '0 0 0 4px rgba(34,211,238,0.08)' : 'none',
                }}
                onFocus={(e) => {
                  e.currentTarget.style.borderColor = 'rgba(34,211,238,0.6)';
                  e.currentTarget.style.boxShadow = '0 0 0 4px rgba(34,211,238,0.1)';
                }}
                onBlur={(e) => {
                  if (!val) {
                    e.currentTarget.style.borderColor = 'rgba(var(--ink-rgb),0.08)';
                    e.currentTarget.style.boxShadow = 'none';
                  }
                }}
              />
            ))}
          </div>

          {/* Progress indicator */}
          <div className="flex gap-1">
            {[0,1,2,3,4,5].map(i => (
              <div
                key={i}
                className="flex-1 h-0.5 rounded-full transition-all duration-200"
                style={{ background: i < filled ? '#22d3ee' : 'rgba(var(--ink-rgb),0.08)' }}
              />
            ))}
          </div>

          {error && (
            <div
              className="text-xs rounded-xl px-4 py-3"
              style={{ color: '#f87171', background: 'rgba(248,113,113,0.08)', border: '1px solid rgba(248,113,113,0.2)' }}
            >
              {error}
            </div>
          )}
          {success && (
            <div
              className="text-xs rounded-xl px-4 py-3"
              style={{ color: '#4ade80', background: 'rgba(74,222,128,0.08)', border: '1px solid rgba(74,222,128,0.2)' }}
            >
              {success}
            </div>
          )}

          <Button type="submit" className="w-full" size="lg" loading={loading}>
            Vérifier
          </Button>
        </form>

        <div className="mt-5 flex items-center justify-between text-sm">
          <button
            onClick={handleResend}
            disabled={cooldown > 0 || resending}
            className="flex items-center gap-1.5 font-semibold disabled:opacity-40 disabled:cursor-not-allowed transition-opacity hover:opacity-70"
            style={{ color: '#22d3ee', background: 'none', border: 'none', cursor: 'pointer' }}
          >
            <RefreshCw size={13} className={resending ? 'animate-spin' : ''} />
            {cooldown > 0 ? `Renvoyer dans ${cooldown}s` : 'Renvoyer le code'}
          </button>
          <Link
            to="/login"
            className="text-sm font-medium transition-opacity hover:opacity-70"
            style={{ color: 'rgba(var(--ink-rgb),0.4)' }}
          >
            Retour
          </Link>
        </div>
      </div>
    </div>
  );
}
