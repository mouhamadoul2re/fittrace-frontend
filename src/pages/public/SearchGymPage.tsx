import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Search, Building2, MapPin, Clock3, Dumbbell, CheckCircle2, CreditCard } from 'lucide-react';
import { useMutation } from '@tanstack/react-query';
import { useAuthStore } from '../../store/auth.store';
import MeshBackground from '../../components/MeshBackground';
import api from '../../lib/api';

interface GymInfo {
  id: string;
  name: string;
  slug: string;
  address?: string;
  openingHours?: string;
  welcomeMessage?: string;
  primaryColor?: string;
  logoUrl?: string;
}

export default function SearchGymPage() {
  const { user } = useAuthStore();
  const navigate  = useNavigate();

  const [query, setQuery]   = useState('');
  const [gym, setGym]       = useState<GymInfo | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [searching, setSearching] = useState(false);
  const [joined, setJoined] = useState(false);
  const [joinError, setJoinError] = useState('');
  const [searchError, setSearchError] = useState('');

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    if (!query.trim()) return;
    setSearching(true);
    setGym(null);
    setNotFound(false);
    setSearchError('');
    setJoined(false);
    setJoinError('');
    try {
      // Essaie par QR token d'abord, puis par slug
      const res = await api.get<GymInfo>(`/tenants/api/v1/tenants/by-qr/${query.trim()}`).catch(() =>
        api.get<GymInfo>(`/tenants/api/v1/tenants/by-slug/${query.trim()}`)
      );
      setGym(res.data);
    } catch (err: any) {
      if (err.response?.status === 404) {
        setNotFound(true);
      } else {
        setSearchError('Erreur de connexion. Réessayez.');
      }
    } finally {
      setSearching(false);
    }
  }

  const joinMutation = useMutation({
    mutationFn: () => {
      if (!user) return Promise.reject('Non connecté');
      // Lier l'utilisateur au tenant
      return api.patch(`/auth/api/v1/auth/users/${user.id}/tenant`, { tenantId: gym!.id });
    },
    onSuccess: () => setJoined(true),
    onError:   (err: any) => setJoinError(err.response?.data?.message ?? 'Erreur lors du rattachement.'),
  });

  const accent = gym?.primaryColor ?? '#22d3ee';
  const alreadyMember = !!gym && !!user?.tenantId && gym.id === user.tenantId;

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 relative" style={{ background: 'var(--bg)' }}>
      <MeshBackground />

      <div className="w-full max-w-md relative z-10 animate-in">

        {/* Header */}
        <div className="text-center mb-8">
          <div className="w-14 h-14 rounded-2xl flex items-center justify-center mx-auto mb-4"
            style={{ background: 'linear-gradient(135deg,#22d3ee,#0ea5e9)', boxShadow: '0 8px 28px rgba(34,211,238,0.35)' }}>
            <Search size={22} style={{ color: '#030407' }} />
          </div>
          <h1 className="text-2xl font-black text-white">Rejoindre une salle</h1>
          <p className="text-sm mt-2" style={{ color: 'rgba(var(--ink-rgb),0.45)' }}>
            Entrez le nom ou l'identifiant de la salle
          </p>
        </div>

        {/* Search form */}
        <form onSubmit={handleSearch} className="flex gap-2 mb-6">
          <div className="relative flex-1">
            <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2" style={{ color: 'rgba(var(--ink-rgb),0.3)' }} />
            <input
              className="input-field pl-12 h-12 text-base"
              placeholder="Ex : fitzone-dakar"
              value={query}
              onChange={e => { setQuery(e.target.value); setGym(null); setNotFound(false); }}
              autoFocus
            />
          </div>
          <button
            type="submit"
            disabled={!query.trim() || searching}
            className="btn-primary h-12 px-5 flex items-center gap-2 text-sm font-bold flex-shrink-0"
          >
            {searching
              ? <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
              : <Search size={15} />}
          </button>
        </form>

        {/* Not found */}
        {notFound && (
          <div className="p-4 rounded-2xl text-center scale-in"
            style={{ background: 'rgba(248,113,113,0.08)', border: '1px solid rgba(248,113,113,0.2)' }}>
            <p className="text-sm font-semibold" style={{ color: '#f87171' }}>Salle introuvable</p>
            <p className="text-xs mt-1" style={{ color: 'rgba(var(--ink-rgb),0.4)' }}>
              Vérifiez l'identifiant ou demandez le QR code à votre salle.
            </p>
          </div>
        )}

        {/* Erreur réseau/serveur — distincte du "introuvable" */}
        {searchError && (
          <div className="p-4 rounded-2xl text-center scale-in"
            style={{ background: 'rgba(251,146,60,0.08)', border: '1px solid rgba(251,146,60,0.2)' }}>
            <p className="text-sm font-semibold" style={{ color: '#fb923c' }}>{searchError}</p>
          </div>
        )}

        {/* Gym found — déjà membre */}
        {gym && alreadyMember && !joined && (
          <div className="rounded-2xl overflow-hidden scale-in"
            style={{ border: `1px solid rgba(74,222,128,0.2)`, borderTop: `3px solid #4ade80` }}>
            <div className="p-5 flex items-center gap-4">
              <div className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0"
                style={{ background: '#4ade80' }}>
                <Dumbbell size={18} className="text-white" />
              </div>
              <div className="flex-1 min-w-0">
                <h2 className="font-bold text-white truncate">{gym.name}</h2>
                {gym.address && (
                  <p className="text-xs mt-0.5 flex items-center gap-1" style={{ color: 'rgba(var(--ink-rgb),0.4)' }}>
                    <MapPin size={10} />{gym.address}
                  </p>
                )}
              </div>
              <CheckCircle2 size={20} style={{ color: '#4ade80', flexShrink: 0 }} />
            </div>
            <div className="px-5 pb-5 pt-0">
              <p className="text-xs mb-3" style={{ color: 'rgba(var(--ink-rgb),0.4)' }}>
                Vous êtes déjà membre de cette salle.
              </p>
              <button
                onClick={() => navigate('/subscriptions/my')}
                className="btn-primary w-full py-2.5 text-sm flex items-center justify-center gap-2"
              >
                <CreditCard size={14} /> Voir mon abonnement
              </button>
            </div>
          </div>
        )}

        {/* Gym found — pas encore membre */}
        {gym && !alreadyMember && !joined && (
          <div className="rounded-2xl overflow-hidden scale-in"
            style={{ border: `1px solid rgba(var(--ink-rgb),0.1)`, borderTop: `3px solid ${accent}` }}>
            <div className="p-5 flex items-start gap-4">
              <div className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0"
                style={{ background: accent }}>
                <Dumbbell size={18} className="text-white" />
              </div>
              <div className="flex-1 min-w-0">
                <h2 className="font-bold text-white">{gym.name}</h2>
                <div className="mt-2 space-y-1">
                  {gym.address && (
                    <p className="text-xs flex items-center gap-1.5" style={{ color: 'rgba(var(--ink-rgb),0.5)' }}>
                      <MapPin size={11} />{gym.address}
                    </p>
                  )}
                  {gym.openingHours && (
                    <p className="text-xs flex items-center gap-1.5" style={{ color: 'rgba(var(--ink-rgb),0.5)' }}>
                      <Clock3 size={11} />{gym.openingHours}
                    </p>
                  )}
                </div>
              </div>
            </div>

            <div className="px-5 pb-5">
              {joinError && (
                <p className="text-xs mb-3 px-3 py-2 rounded-lg"
                  style={{ background: 'rgba(248,113,113,0.1)', color: '#f87171', border: '1px solid rgba(248,113,113,0.2)' }}>
                  {joinError}
                </p>
              )}

              {user ? (
                <button
                  onClick={() => joinMutation.mutate()}
                  disabled={joinMutation.isPending}
                  className="btn-primary w-full py-3 flex items-center justify-center gap-2 text-sm font-bold"
                >
                  {joinMutation.isPending
                    ? <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                    : <><Building2 size={15} /> Rejoindre</>}
                </button>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <Link to={`/register?tenantId=${gym.id}`} className="btn-primary py-3 text-center text-sm font-bold">
                    S'inscrire
                  </Link>
                  <Link to={`/login?tenantId=${gym.id}`} className="btn-secondary py-3 text-center text-sm font-semibold">
                    Se connecter
                  </Link>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Success */}
        {joined && (
          <div className="p-6 rounded-2xl text-center scale-in"
            style={{ background: 'rgba(74,222,128,0.08)', border: '1px solid rgba(74,222,128,0.2)' }}>
            <CheckCircle2 size={36} className="mx-auto mb-3" style={{ color: '#4ade80' }} />
            <p className="font-bold text-white mb-1">Vous avez rejoint {gym?.name}</p>
            <p className="text-xs mb-4" style={{ color: 'rgba(var(--ink-rgb),0.45)' }}>
              Consultez vos plans et abonnements disponibles.
            </p>
            <button onClick={() => navigate('/subscriptions/my')} className="btn-primary px-6 py-2.5 text-sm">
              Voir mon abonnement
            </button>
          </div>
        )}

        {/* Back */}
        <div className="mt-6 text-center">
          <button onClick={() => navigate(-1)} className="text-xs" style={{ color: 'rgba(var(--ink-rgb),0.3)' }}>
            ← Retour
          </button>
        </div>
      </div>
    </div>
  );
}
