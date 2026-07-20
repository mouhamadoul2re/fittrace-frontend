import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Search, Building2, MapPin, Clock3, Dumbbell, CheckCircle2, CreditCard } from 'lucide-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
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
  const { user, refreshSession } = useAuthStore();
  const navigate  = useNavigate();
  const qc = useQueryClient();

  const [query, setQuery]   = useState('');
  const [gym, setGym]       = useState<GymInfo | null>(null);
  const [joined, setJoined] = useState(false);
  const [joinError, setJoinError] = useState('');

  const { data: allGyms = [], isLoading, isError } = useQuery<GymInfo[]>({
    queryKey: ['public-gyms'],
    queryFn:  () => api.get<GymInfo[]>('/tenants/api/v1/tenants/public').then(r => r.data),
  });

  const q = query.trim().toLowerCase();
  const results = q.length === 0 ? [] : allGyms.filter(g =>
    g.name.toLowerCase().includes(q) || g.slug.toLowerCase().includes(q)
  );

  function selectGym(g: GymInfo) {
    setGym(g);
    setJoined(false);
    setJoinError('');
  }

  const joinMutation = useMutation({
    mutationFn: async () => {
      if (!user) return Promise.reject('Non connecté');
      // Lier l'utilisateur au tenant, puis créer la fiche client (sans ça, aucune adhésion à valider).
      await api.patch(`/auth/api/v1/auth/users/${user.id}/tenant`, { tenantId: gym!.id });
      await api.post('/clients/api/v1/clients', {
        userId: user.id,
        tenantId: gym!.id,
        firstName: user.firstName ?? '',
        lastName: user.lastName ?? '',
        phone: user.phone,
        email: user.email,
      });
    },
    onSuccess: async () => {
      setJoined(true);
      await refreshSession();
      qc.invalidateQueries({ queryKey: ['client-sub'] });
      qc.invalidateQueries({ queryKey: ['tenant'] });
      qc.invalidateQueries({ queryKey: ['my-client-profile'] });
    },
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

        {/* Search input */}
        {!gym && (
          <div className="relative mb-4">
            <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2" style={{ color: 'rgba(var(--ink-rgb),0.3)' }} />
            <input
              className="input-field pl-12 h-12 text-base"
              placeholder="Tapez le nom de votre salle…"
              value={query}
              onChange={e => setQuery(e.target.value)}
              autoFocus
            />
          </div>
        )}

        {/* Erreur réseau/serveur */}
        {isError && (
          <div className="p-4 rounded-2xl text-center scale-in mb-4"
            style={{ background: 'rgba(251,146,60,0.08)', border: '1px solid rgba(251,146,60,0.2)' }}>
            <p className="text-sm font-semibold" style={{ color: '#fb923c' }}>Erreur de connexion. Réessayez.</p>
          </div>
        )}

        {/* Résultats de recherche */}
        {!gym && q.length > 0 && (
          <div className="space-y-1 mb-6">
            {isLoading ? (
              <div className="flex items-center justify-center py-8">
                <div className="w-6 h-6 border-2 border-[#22d3ee] border-t-transparent rounded-full animate-spin" />
              </div>
            ) : results.length === 0 ? (
              <div className="p-4 rounded-2xl text-center scale-in"
                style={{ background: 'rgba(248,113,113,0.08)', border: '1px solid rgba(248,113,113,0.2)' }}>
                <p className="text-sm font-semibold" style={{ color: '#f87171' }}>Aucune salle trouvée</p>
                <p className="text-xs mt-1" style={{ color: 'rgba(var(--ink-rgb),0.4)' }}>
                  Vérifiez l'orthographe ou demandez le QR code à votre salle.
                </p>
              </div>
            ) : (
              results.map(g => (
                <button
                  key={g.id}
                  onClick={() => selectGym(g)}
                  className="w-full flex items-center gap-3 px-3 py-3 rounded-xl text-left transition-all"
                  style={{ background: 'rgba(var(--ink-rgb),0.03)', border: '1px solid rgba(var(--ink-rgb),0.06)' }}
                >
                  <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
                    style={{ background: g.primaryColor ?? '#22d3ee' }}>
                    <Dumbbell size={15} className="text-white" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-white truncate">{g.name}</p>
                    <p className="text-xs mt-0.5 truncate" style={{ color: 'rgba(var(--ink-rgb),0.35)' }}>
                      {g.address ?? g.slug}
                    </p>
                  </div>
                </button>
              ))
            )}
          </div>
        )}

        {/* Gym found — déjà membre */}
        {gym && alreadyMember && !joined && (
          <>
          <button
            onClick={() => setGym(null)}
            className="flex items-center gap-1.5 text-xs mb-4 transition-colors"
            style={{ color: 'rgba(var(--ink-rgb),0.4)' }}
          >
            ← Retour aux résultats
          </button>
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
          </>
        )}

        {/* Gym found — pas encore membre */}
        {gym && !alreadyMember && !joined && (
          <>
          <button
            onClick={() => setGym(null)}
            className="flex items-center gap-1.5 text-xs mb-4 transition-colors"
            style={{ color: 'rgba(var(--ink-rgb),0.4)' }}
          >
            ← Retour aux résultats
          </button>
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
          </>
        )}

        {/* Success */}
        {joined && (
          <div className="p-6 rounded-2xl text-center scale-in"
            style={{ background: 'rgba(251,146,60,0.08)', border: '1px solid rgba(251,146,60,0.2)' }}>
            <Clock3 size={36} className="mx-auto mb-3" style={{ color: '#fb923c' }} />
            <p className="font-bold text-white mb-1">Demande envoyée à {gym?.name}</p>
            <p className="text-xs mb-4" style={{ color: 'rgba(var(--ink-rgb),0.45)' }}>
              Votre adhésion est en attente de validation par la salle.
            </p>
            <button onClick={() => navigate('/subscriptions/my')} className="btn-primary px-6 py-2.5 text-sm">
              Voir mon statut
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
