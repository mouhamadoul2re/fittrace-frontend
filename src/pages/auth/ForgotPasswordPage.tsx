import { useState, useRef, useEffect } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { Mail, Phone, Lock, Eye, EyeOff, Dumbbell, ArrowLeft, CheckCircle2, RefreshCw } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import MeshBackground from '../../components/MeshBackground';
import ThemeToggle from '../../components/ThemeToggle';
import api from '../../lib/api';

type Step = 'request' | 'otp' | 'password' | 'done';
type Channel = 'EMAIL' | 'SMS';

export default function ForgotPasswordPage() {
  const location = useLocation();
  const [step, setStep] = useState<Step>('request');
  const [identifier, setIdentifier] = useState(() => (location.state as { identifier?: string } | null)?.identifier ?? '');
  const [channel, setChannel] = useState<Channel>('EMAIL');
  const [phone, setPhone] = useState('');
  const [maskedContact, setMaskedContact] = useState('');
  const [sentChannel, setSentChannel] = useState<Channel>('EMAIL');
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [newPassword, setNewPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [error, setError] = useState('');
  const [resendSuccess, setResendSuccess] = useState('');

  const refs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setInterval(() => setCooldown((c) => c - 1), 1000);
    return () => clearInterval(t);
  }, [cooldown]);
  const navigate = useNavigate();

  async function handleRequest(e: React.FormEvent) {
    e.preventDefault();
    if (!identifier) { setError('Entrez votre email ou téléphone.'); return; }
    setError('');
    setLoading(true);
    try {
      const { data } = await api.post<{ message: string; phone: string; channel: Channel; maskedContact: string }>(
        '/auth/api/v1/auth/forgot-password',
        { identifier, channel }
      );
      setPhone(data.phone);
      setMaskedContact(data.maskedContact);
      setSentChannel(data.channel);
      setCooldown(60);
      setStep('otp');
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } }).response?.data?.message;
      setError(msg ?? 'Compte introuvable.');
    } finally {
      setLoading(false);
    }
  }

  // Le backend ne valide le code OTP qu'en même temps que le nouveau mot de passe (un seul
  // endpoint pour les deux) : cette étape ne fait qu'avancer l'UI, la vérification réelle a lieu
  // à la soumission finale dans handleReset.
  function handleOtpContinue(e: React.FormEvent) {
    e.preventDefault();
    if (otp.join('').length < 6) { setError('Entrez le code OTP complet.'); return; }
    setError('');
    setStep('password');
  }

  async function handleReset(e: React.FormEvent) {
    e.preventDefault();
    const code = otp.join('');
    if (code.length < 6) { setError('Entrez le code OTP.'); return; }
    if (!newPassword || newPassword.length < 6) { setError('Mot de passe minimum 6 caractères.'); return; }
    setError('');
    setLoading(true);
    try {
      await api.post('/auth/api/v1/auth/reset-password', { phone, otpCode: code, newPassword });
      setStep('done');
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } }).response?.data?.message;
      setError(msg ?? 'Code invalide ou expiré.');
      // Le code n'a pas encore été vérifié côté serveur avant cette étape (voir handleOtpContinue) —
      // une erreur ici vient très probablement du code lui-même, donc on renvoie l'utilisateur le corriger.
      setStep('otp');
    } finally {
      setLoading(false);
    }
  }

  function handleOtpChange(i: number, val: string) {
    const digit = val.replace(/\D/, '').slice(-1);
    const next = [...otp];
    next[i] = digit;
    setOtp(next);
    if (digit && i < 5) refs.current[i + 1]?.focus();
  }

  function handleOtpKeyDown(i: number, e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Backspace' && !otp[i] && i > 0) refs.current[i - 1]?.focus();
  }

  async function handleResend() {
    setResending(true);
    setError('');
    try {
      const { data } = await api.post<{ message: string; phone: string; channel: Channel; maskedContact: string }>(
        '/auth/api/v1/auth/forgot-password',
        { identifier, channel }
      );
      setPhone(data.phone);
      setMaskedContact(data.maskedContact);
      setSentChannel(data.channel);
      setOtp(['', '', '', '', '', '']);
      refs.current[0]?.focus();
      setResendSuccess('Code renvoyé !');
      setCooldown(60);
      setTimeout(() => setResendSuccess(''), 3000);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } }).response?.data?.message;
      setError(msg ?? 'Impossible de renvoyer le code.');
    } finally {
      setResending(false);
    }
  }

  function handleOtpPaste(e: React.ClipboardEvent) {
    e.preventDefault();
    const text = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (text.length === 6) {
      setOtp(text.split(''));
      refs.current[5]?.focus();
    }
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

        {/* Step: request */}
        {step === 'request' && (
          <>
            <h1 className="text-2xl font-black text-white text-center mb-1">Mot de passe oublié</h1>
            <p className="text-sm text-center mb-7" style={{ color: 'rgba(var(--ink-rgb),0.4)' }}>
              Entrez votre email ou numéro de téléphone
            </p>
            <form onSubmit={handleRequest} className="space-y-4">
              <Input
                label="Email ou téléphone"
                type="text"
                placeholder="email@exemple.com ou +221..."
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                leftIcon={<Mail size={15} />}
              />

              {/* Channel picker */}
              <div>
                <p className="label mb-2">Recevoir le code par</p>
                <div className="grid grid-cols-2 gap-2">
                  {(['EMAIL', 'SMS'] as Channel[]).map((ch) => (
                    <button
                      key={ch}
                      type="button"
                      onClick={() => setChannel(ch)}
                      className="flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-bold transition-all duration-150"
                      style={{
                        background: channel === ch ? 'rgba(34,211,238,0.12)' : 'rgba(var(--ink-rgb),0.04)',
                        border: channel === ch ? '2px solid rgba(34,211,238,0.6)' : '2px solid rgba(var(--ink-rgb),0.08)',
                        color: channel === ch ? '#22d3ee' : 'rgba(var(--ink-rgb),0.5)',
                        cursor: 'pointer',
                      }}
                    >
                      {ch === 'EMAIL' ? <Mail size={14} /> : <Phone size={14} />}
                      {ch === 'EMAIL' ? 'Email' : 'SMS'}
                    </button>
                  ))}
                </div>
              </div>

              {error && (
                <div
                  className="text-xs rounded-xl px-4 py-3"
                  style={{ color: '#f87171', background: 'rgba(248,113,113,0.08)', border: '1px solid rgba(248,113,113,0.2)' }}
                >
                  {error}
                </div>
              )}
              <Button type="submit" className="w-full" size="lg" loading={loading}>
                Envoyer le code
              </Button>
            </form>
          </>
        )}

        {/* Step: otp */}
        {step === 'otp' && (
          <>
            <button
              onClick={() => setStep('request')}
              className="flex items-center gap-1.5 text-sm font-medium mb-5 transition-opacity hover:opacity-70"
              style={{ color: 'rgba(var(--ink-rgb),0.5)', background: 'none', border: 'none', cursor: 'pointer' }}
            >
              <ArrowLeft size={14} /> Retour
            </button>
            <h1 className="text-2xl font-black text-white text-center mb-1">Entrez le code</h1>
            <p className="text-sm text-center mb-7" style={{ color: 'rgba(var(--ink-rgb),0.4)' }}>
              Code envoyé{' '}
              {sentChannel === 'EMAIL' ? 'par email à' : 'par SMS au'}{' '}
              <span className="text-white font-semibold">{maskedContact}</span>
            </p>
            <form onSubmit={handleOtpContinue} className="space-y-4">
              {/* OTP boxes */}
              <div>
                <p className="label mb-2">Code OTP</p>
                <div className="flex justify-center gap-1.5 sm:gap-2" onPaste={handleOtpPaste}>
                  {otp.map((val, i) => (
                    <input
                      key={i}
                      ref={(el) => { refs.current[i] = el; }}
                      type="text"
                      inputMode="numeric"
                      maxLength={1}
                      value={val}
                      onChange={(e) => handleOtpChange(i, e.target.value)}
                      onKeyDown={(e) => handleOtpKeyDown(i, e)}
                      className="flex-1 min-w-0 aspect-[4/5] text-center text-lg sm:text-xl font-black rounded-xl outline-none transition-all duration-150"
                      style={{
                        maxWidth: '44px',
                        background: val ? 'rgba(34,211,238,0.12)' : 'rgba(var(--ink-rgb),0.04)',
                        border: val ? '2px solid rgba(34,211,238,0.6)' : '2px solid rgba(var(--ink-rgb),0.08)',
                        color: 'var(--text)',
                      }}
                    />
                  ))}
                </div>
              </div>
              {error && (
                <div
                  className="text-xs rounded-xl px-4 py-3"
                  style={{ color: '#f87171', background: 'rgba(248,113,113,0.08)', border: '1px solid rgba(248,113,113,0.2)' }}
                >
                  {error}
                </div>
              )}
              {resendSuccess && (
                <div
                  className="text-xs rounded-xl px-4 py-3"
                  style={{ color: '#4ade80', background: 'rgba(74,222,128,0.08)', border: '1px solid rgba(74,222,128,0.2)' }}
                >
                  {resendSuccess}
                </div>
              )}
              <Button type="submit" className="w-full" size="lg">
                Continuer
              </Button>
            </form>

            <div className="mt-5 text-center">
              <button
                onClick={handleResend}
                disabled={cooldown > 0 || resending}
                className="flex items-center gap-1.5 mx-auto text-sm font-semibold disabled:opacity-40 disabled:cursor-not-allowed transition-opacity hover:opacity-70"
                style={{ color: '#22d3ee', background: 'none', border: 'none', cursor: 'pointer' }}
              >
                <RefreshCw size={13} className={resending ? 'animate-spin' : ''} />
                {cooldown > 0 ? `Renvoyer dans ${cooldown}s` : 'Renvoyer le code'}
              </button>
            </div>
          </>
        )}

        {/* Step: password */}
        {step === 'password' && (
          <>
            <button
              onClick={() => setStep('otp')}
              className="flex items-center gap-1.5 text-sm font-medium mb-5 transition-opacity hover:opacity-70"
              style={{ color: 'rgba(var(--ink-rgb),0.5)', background: 'none', border: 'none', cursor: 'pointer' }}
            >
              <ArrowLeft size={14} /> Retour
            </button>
            <h1 className="text-2xl font-black text-white text-center mb-1">Nouveau mot de passe</h1>
            <p className="text-sm text-center mb-7" style={{ color: 'rgba(var(--ink-rgb),0.4)' }}>
              Choisissez votre nouveau mot de passe
            </p>
            <form onSubmit={handleReset} className="space-y-4">
              <Input
                label="Nouveau mot de passe"
                type={showPwd ? 'text' : 'password'}
                placeholder="Minimum 6 caractères"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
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
                autoFocus
              />
              {error && (
                <div
                  className="text-xs rounded-xl px-4 py-3"
                  style={{ color: '#f87171', background: 'rgba(248,113,113,0.08)', border: '1px solid rgba(248,113,113,0.2)' }}
                >
                  {error}
                </div>
              )}
              <Button type="submit" className="w-full" size="lg" loading={loading}>
                Réinitialiser
              </Button>
            </form>
          </>
        )}

        {/* Step: done */}
        {step === 'done' && (
          <div className="text-center">
            <div
              className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-5"
              style={{ background: 'rgba(74,222,128,0.12)', border: '1px solid rgba(74,222,128,0.2)' }}
            >
              <CheckCircle2 size={30} style={{ color: '#4ade80' }} />
            </div>
            <h1 className="text-2xl font-black text-white mb-2">Mot de passe modifié !</h1>
            <p className="text-sm mb-7" style={{ color: 'rgba(var(--ink-rgb),0.4)' }}>
              Votre mot de passe a été réinitialisé avec succès.
            </p>
            <Button className="w-full" size="lg" onClick={() => navigate('/login')}>
              Se connecter
            </Button>
          </div>
        )}

        {step !== 'done' && (
          <p className="mt-6 text-sm text-center" style={{ color: 'rgba(var(--ink-rgb),0.4)' }}>
            <Link
              to="/login"
              className="font-bold transition-opacity hover:opacity-70"
              style={{ color: '#22d3ee' }}
            >
              Retour à la connexion
            </Link>
          </p>
        )}
      </div>
    </div>
  );
}
