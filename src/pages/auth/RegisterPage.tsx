import { useState, useEffect } from 'react';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import { Lock, Eye, EyeOff, Dumbbell, User, Mail, Gift } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { PhoneInput } from '../../components/ui/PhoneInput';
import MeshBackground from '../../components/MeshBackground';
import ThemeToggle from '../../components/ThemeToggle';
import api from '../../lib/api';
import { useAuthStore, userFromToken } from '../../store/auth.store';
import type { TokenPair } from '../../types';

export default function RegisterPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [referralCode, setReferralCode] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const { login } = useAuthStore();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const tenantId = searchParams.get('tenantId') ?? undefined;

  useEffect(() => {
    const ref = searchParams.get('ref');
    if (ref) setReferralCode(ref.toUpperCase());
  }, [searchParams]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name) { setError('Le nom est obligatoire.'); return; }
    if (!phone || !password) { setError('Téléphone et mot de passe obligatoires.'); return; }
    if (!/^\d{4}$/.test(password)) { setError('Le code de connexion doit comporter exactement 4 chiffres.'); return; }
    setError('');
    setLoading(true);
    try {
      const { data } = await api.post<TokenPair>('/auth/api/v1/auth/register', {
        firstName: name,
        ...(email ? { email } : {}),
        phone,
        password,
        ...(tenantId ? { tenantId } : {}),
        ...(referralCode ? { referralCode } : {}),
      });
      const user = userFromToken(data.access_token);
      if (!user) throw new Error('Token invalide');
      login(data.access_token, user, data.refresh_token);
      navigate(user.role === 'CLIENT' ? '/home' : '/dashboard');
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } }).response?.data?.message;
      setError(msg ?? "Erreur lors de l'inscription. Réessayez.");
    } finally {
      setLoading(false);
    }
  }

  const stepsDone = [
    !!name,
    !!phone,
    !!password,
  ];

  return (
    <div
      className="min-h-screen flex items-center justify-center px-4 py-12 relative overflow-hidden"
      style={{ background: 'var(--bg)' }}
    >
      <MeshBackground />
      <ThemeToggle />

      <div
        className="w-full max-w-sm relative z-10 glass-card p-8"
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

        <div className="flex items-center justify-center gap-2 mb-7">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="rounded-full transition-all duration-300"
              style={{
                width: stepsDone[i] ? '24px' : '8px',
                height: '8px',
                background: stepsDone[i] ? '#22d3ee' : 'rgba(var(--ink-rgb),0.12)',
              }}
            />
          ))}
        </div>

        <h1 className="text-3xl font-black text-white text-center mb-1">Créer un compte</h1>
        <p className="text-sm text-center mb-7" style={{ color: 'rgba(var(--ink-rgb),0.4)' }}>
          Rejoignez FitTrace dès aujourd'hui
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Nom *"
            type="text"
            placeholder="Votre nom"
            value={name}
            onChange={(e) => setName(e.target.value)}
            leftIcon={<User size={15} />}
            autoComplete="name"
          />
          <PhoneInput
            label="Téléphone *"
            value={phone}
            onChange={setPhone}
            required
            autoComplete="tel"
          />
          <Input
            label="Email"
            type="email"
            placeholder="vous@exemple.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            leftIcon={<Mail size={15} />}
            autoComplete="email"
          />
          <Input
            label="Code de connexion *"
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
            autoComplete="new-password"
          />
          <Input
            label="Code de parrainage (optionnel)"
            type="text"
            placeholder="Ex: AB12CD"
            value={referralCode}
            onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
            leftIcon={<Gift size={15} />}
          />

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
            Créer mon compte
          </Button>
        </form>

        <p className="mt-6 text-sm text-center" style={{ color: 'rgba(var(--ink-rgb),0.4)' }}>
          Déjà inscrit ?{' '}
          <Link
            to="/login"
            className="font-bold transition-opacity hover:opacity-70"
            style={{ color: '#22d3ee' }}
          >
            Se connecter
          </Link>
        </p>
      </div>
    </div>
  );
}
