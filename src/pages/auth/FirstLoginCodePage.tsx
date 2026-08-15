import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { useAuthStore } from '../../store/auth.store';
import api from '../../lib/api';

export default function FirstLoginCodePage() {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { refreshSession } = useAuthStore();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!/^\d{4}$/.test(code)) { setError('Choisissez exactement 4 chiffres.'); return; }
    setLoading(true); setError('');
    try {
      await api.post('/auth/api/v1/auth/first-login-code', { newPassword: code });
      await refreshSession();
      navigate('/home', { replace: true });
    } catch (err: unknown) {
      setError((err as { response?: { data?: { message?: string } } }).response?.data?.message ?? 'Impossible d’enregistrer le code.');
    } finally { setLoading(false); }
  }

  return <div className="min-h-screen flex items-center justify-center px-4" style={{ background: 'var(--bg)' }}>
    <form onSubmit={submit} className="w-full max-w-sm glass-card p-8 space-y-5">
      <div><h1 className="text-2xl font-black text-white">Personnalisez votre code</h1><p className="text-sm mt-2" style={{ color: 'rgba(var(--ink-rgb),.5)' }}>Pour votre sécurité, remplacez le code temporaire reçu par email.</p></div>
      <Input label="Nouveau code à 4 chiffres" type="password" inputMode="numeric" maxLength={4} placeholder="0000" value={code} onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, 4))} leftIcon={<Lock size={15} />} autoFocus />
      {error && <p className="text-xs text-[#f87171]">{error}</p>}
      <Button type="submit" className="w-full" size="lg" loading={loading}>Enregistrer mon code</Button>
    </form>
  </div>;
}
