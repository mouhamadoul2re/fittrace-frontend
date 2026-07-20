import { useState, useEffect, useRef } from 'react';
import { Search, Building2, MapPin, Clock3, X, CheckCircle2, ArrowRight, Dumbbell, User, CreditCard, AlertTriangle } from 'lucide-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '../store/auth.store';
import { useNavigate } from 'react-router-dom';
import api from '../lib/api';

interface GymInfo {
  id: string;
  name: string;
  slug: string;
  address?: string;
  openingHours?: string;
  welcomeMessage?: string;
  primaryColor?: string;
}

interface Props {
  onClose: () => void;
}

export default function SearchGymModal({ onClose }: Props) {
  const { user, refreshSession } = useAuthStore();
  const qc       = useQueryClient();
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);

  const [query,     setQuery]     = useState('');
  const [selected,  setSelected]  = useState<GymInfo | null>(null);
  const [joined,    setJoined]    = useState(false);
  const [joinError, setJoinError] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName,  setLastName]  = useState('');

  useEffect(() => { inputRef.current?.focus(); }, []);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [onClose]);

  const { data: allGyms = [], isLoading } = useQuery<GymInfo[]>({
    queryKey: ['public-gyms'],
    queryFn:  () => api.get<GymInfo[]>('/tenants/api/v1/tenants/public').then(r => r.data),
  });

  const filtered = allGyms.filter(g =>
    query.trim().length === 0 ||
    g.name.toLowerCase().includes(query.toLowerCase()) ||
    g.slug.toLowerCase().includes(query.toLowerCase())
  );

  const isAlreadyMember = (gym: GymInfo) => !!user?.tenantId && gym.id === user.tenantId;
  const currentGym = allGyms.find(g => g.id === user?.tenantId);

  const joinMutation = useMutation({
    mutationFn: (gym: GymInfo) =>
      api.patch(`/auth/api/v1/auth/users/${user!.id}/tenant`, { tenantId: gym.id }),
    onSuccess: async (_, gym) => {
      if (firstName.trim()) {
        try {
          await api.post('/clients/api/v1/clients', {
            userId: user!.id, tenantId: gym.id,
            firstName: firstName.trim(), lastName: lastName.trim(),
            phone: user!.phone, email: user!.email,
          });
        } catch (err: any) {
          setJoinError(err.response?.data?.message ?? 'Erreur lors de la création du profil client.');
          return;
        }
      }
      setJoined(true);
      setJoinError('');
      await refreshSession();
      qc.invalidateQueries({ queryKey: ['client-sub'] });
      qc.invalidateQueries({ queryKey: ['tenant'] });
      qc.invalidateQueries({ queryKey: ['my-client-profile'] });
    },
    onError: (err: any) => setJoinError(err.response?.data?.message ?? 'Erreur de rattachement.'),
  });

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(12px)' }}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        className="glass-card dropdown-panel w-full scale-in flex flex-col"
        style={{ maxWidth: '520px', maxHeight: '80vh' }}
      >
        {/* Header */}
        <div className="flex items-center gap-3 px-5 pt-5 pb-4 flex-shrink-0"
          style={{ borderBottom: '1px solid rgba(var(--ink-rgb),0.07)' }}>
          <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
            style={{ background: 'rgba(34,211,238,0.12)' }}>
            <Search size={16} style={{ color: '#22d3ee' }} />
          </div>
          <div className="flex-1">
            <h2 className="text-sm font-bold text-white">Rejoindre une salle</h2>
            <p className="text-xs mt-0.5" style={{ color: 'rgba(var(--ink-rgb),0.4)' }}>
              Recherchez par nom ou identifiant
            </p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-xl flex items-center justify-center transition-colors flex-shrink-0"
            style={{ color: 'rgba(var(--ink-rgb),0.35)', background: 'transparent' }}
            onMouseEnter={e => (e.currentTarget.style.background = 'rgba(var(--ink-rgb),0.06)')}
            onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
          >
            <X size={15} />
          </button>
        </div>

        {/* Succès */}
        {joined && selected && (
          <div className="m-5 rounded-2xl overflow-hidden"
            style={{ border: '1px solid rgba(251,146,60,0.2)' }}>
            <div className="p-5 text-center"
              style={{ background: 'rgba(251,146,60,0.08)' }}>
              <Clock3 size={40} className="mx-auto mb-3" style={{ color: '#fb923c' }} />
              <p className="font-bold text-white">Demande envoyée à</p>
              <p className="text-lg font-black mt-0.5" style={{ color: '#fb923c' }}>
                {selected.name}
              </p>
            </div>
            <div className="px-5 py-4 space-y-2"
              style={{ borderTop: '1px solid rgba(251,146,60,0.15)', background: 'rgba(251,146,60,0.04)' }}>
              {selected.openingHours && (
                <div className="flex items-center gap-2 text-xs" style={{ color: 'rgba(var(--ink-rgb),0.6)' }}>
                  <Clock3 size={12} /> Horaires : {selected.openingHours}
                </div>
              )}
              {selected.address && (
                <div className="flex items-center gap-2 text-xs" style={{ color: 'rgba(var(--ink-rgb),0.6)' }}>
                  <MapPin size={12} /> {selected.address}
                </div>
              )}
              {selected.welcomeMessage && (
                <p className="text-xs italic mt-1" style={{ color: 'rgba(var(--ink-rgb),0.45)' }}>
                  "{selected.welcomeMessage}"
                </p>
              )}
              <p className="text-xs pt-1" style={{ color: 'rgba(var(--ink-rgb),0.4)' }}>
                Votre demande est en attente de validation par la salle. Vous serez averti dès qu'elle sera traitée.
              </p>
            </div>
            <div className="flex gap-2 p-4" style={{ borderTop: '1px solid rgba(251,146,60,0.12)' }}>
              <button onClick={onClose} className="btn-secondary flex-1 py-2.5 text-sm">
                Fermer
              </button>
              <button
                onClick={() => { onClose(); navigate('/subscriptions/my'); }}
                className="btn-primary flex-1 py-2.5 text-sm"
              >
                Voir mon statut
              </button>
            </div>
          </div>
        )}

        {!joined && (
          <>
            {/* Barre de recherche */}
            <div className="px-4 py-3 flex-shrink-0">
              <div className="relative">
                <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2"
                  style={{ color: 'rgba(var(--ink-rgb),0.3)', pointerEvents: 'none' }} />
                <input
                  ref={inputRef}
                  className="input-field pl-12 h-10 text-sm"
                  placeholder="Nom de la salle, identifiant…"
                  value={query}
                  onChange={e => { setQuery(e.target.value); setSelected(null); setJoinError(''); }}
                />
                {query && (
                  <button
                    onClick={() => setQuery('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2"
                    style={{ color: 'rgba(var(--ink-rgb),0.3)' }}
                  >
                    <X size={13} />
                  </button>
                )}
              </div>
            </div>

            {/* Vue détail salle sélectionnée */}
            {selected ? (
              <div className="flex-1 overflow-y-auto px-4 pb-4">
                <button
                  onClick={() => { setSelected(null); setJoinError(''); }}
                  className="flex items-center gap-1.5 text-xs mb-4 transition-colors"
                  style={{ color: 'rgba(var(--ink-rgb),0.4)' }}
                >
                  ← Retour aux résultats
                </button>

                {/* Déjà membre */}
                {isAlreadyMember(selected) ? (
                  <div className="rounded-2xl overflow-hidden"
                    style={{ border: '1px solid rgba(74,222,128,0.25)', borderTop: '3px solid #4ade80' }}>
                    <div className="p-5 flex items-center gap-3"
                      style={{ background: 'rgba(74,222,128,0.06)' }}>
                      <div className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0"
                        style={{ background: '#4ade80' }}>
                        <Dumbbell size={18} className="text-white" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="font-bold text-white">{selected.name}</h3>
                        {selected.address && (
                          <p className="text-xs mt-0.5 flex items-center gap-1" style={{ color: 'rgba(var(--ink-rgb),0.4)' }}>
                            <MapPin size={10} />{selected.address}
                          </p>
                        )}
                      </div>
                      <CheckCircle2 size={20} style={{ color: '#4ade80', flexShrink: 0 }} />
                    </div>
                    <div className="px-5 pb-5 pt-3">
                      <p className="text-xs mb-3" style={{ color: 'rgba(var(--ink-rgb),0.4)' }}>
                        Vous êtes déjà membre de cette salle.
                      </p>
                      <button
                        onClick={() => { onClose(); navigate('/subscriptions/my'); }}
                        className="btn-primary w-full py-2.5 text-sm flex items-center justify-center gap-2"
                      >
                        <CreditCard size={14} /> Voir mon abonnement
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-2xl overflow-hidden"
                    style={{ border: `1px solid rgba(var(--ink-rgb),0.1)`, borderTop: `3px solid ${selected.primaryColor ?? '#22d3ee'}` }}>
                    <div className="p-5">
                      <div className="flex items-start gap-3 mb-4">
                        <div className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0"
                          style={{ background: selected.primaryColor ?? '#22d3ee' }}>
                          <Dumbbell size={18} className="text-white" />
                        </div>
                        <div>
                          <h3 className="font-bold text-white">{selected.name}</h3>
                          <p className="text-xs font-mono mt-0.5" style={{ color: 'rgba(var(--ink-rgb),0.3)' }}>{selected.slug}</p>
                        </div>
                      </div>

                      <div className="space-y-2 mb-4">
                        {selected.address && (
                          <div className="flex items-center gap-2 text-xs" style={{ color: 'rgba(var(--ink-rgb),0.55)' }}>
                            <MapPin size={12} />{selected.address}
                          </div>
                        )}
                        {selected.openingHours && (
                          <div className="flex items-center gap-2 text-xs" style={{ color: 'rgba(var(--ink-rgb),0.55)' }}>
                            <Clock3 size={12} />{selected.openingHours}
                          </div>
                        )}
                        {selected.welcomeMessage && (
                          <p className="text-xs italic px-3 py-2 rounded-xl"
                            style={{ background: 'rgba(var(--ink-rgb),0.04)', color: 'rgba(var(--ink-rgb),0.5)' }}>
                            "{selected.welcomeMessage}"
                          </p>
                        )}
                      </div>

                      {/* Champs identité pour création du profil client */}
                      {user && (
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="text-[10px] font-semibold uppercase tracking-wider block mb-1"
                              style={{ color: 'rgba(var(--ink-rgb),0.35)' }}>
                              Prénom *
                            </label>
                            <div className="relative">
                              <User size={12} className="absolute left-3 top-1/2 -translate-y-1/2"
                                style={{ color: 'rgba(var(--ink-rgb),0.25)', pointerEvents: 'none' }} />
                              <input
                                className="input-field pl-10 h-9 text-sm"
                                placeholder="Prénom"
                                value={firstName}
                                onChange={e => setFirstName(e.target.value)}
                              />
                            </div>
                          </div>
                          <div>
                            <label className="text-[10px] font-semibold uppercase tracking-wider block mb-1"
                              style={{ color: 'rgba(var(--ink-rgb),0.35)' }}>
                              Nom
                            </label>
                            <input
                              className="input-field h-9 text-sm"
                              placeholder="Optionnel"
                              value={lastName}
                              onChange={e => setLastName(e.target.value)}
                            />
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="px-5 pb-5 pt-2" style={{ borderTop: '1px solid rgba(var(--ink-rgb),0.06)' }}>
                      {user?.tenantId && (
                        <div className="rounded-xl mb-3 overflow-hidden"
                          style={{ background: 'rgba(251,191,36,0.08)', border: '1px solid rgba(251,191,36,0.2)' }}>
                          <div className="flex items-start gap-2 text-xs px-3 py-2.5" style={{ color: '#fbbf24' }}>
                            <AlertTriangle size={14} className="flex-shrink-0 mt-0.5" />
                            <span>
                              Vous êtes déjà abonné à <strong>{currentGym?.name ?? 'une autre salle'}</strong>.
                              Pour rejoindre {selected.name}, quittez d'abord votre salle actuelle depuis "Mon abonnement".
                            </span>
                          </div>
                          <button
                            onClick={() => { onClose(); navigate('/subscriptions/my'); }}
                            className="w-full flex items-center justify-center gap-2 text-xs font-semibold px-3 py-2"
                            style={{ background: 'rgba(251,191,36,0.06)', borderTop: '1px solid rgba(251,191,36,0.15)', color: '#fbbf24' }}
                          >
                            <CreditCard size={12} /> Aller à Mon abonnement
                          </button>
                        </div>
                      )}
                      {joinError && (
                        <p className="text-xs mb-3 px-3 py-2 rounded-lg"
                          style={{ background: 'rgba(248,113,113,0.1)', color: '#f87171', border: '1px solid rgba(248,113,113,0.2)' }}>
                          {joinError}
                        </p>
                      )}
                      {user ? (
                        <button
                          onClick={() => joinMutation.mutate(selected)}
                          disabled={joinMutation.isPending || !firstName.trim() || !!user?.tenantId}
                          className="btn-primary w-full py-2.5 text-sm flex items-center justify-center gap-2"
                        >
                          {joinMutation.isPending
                            ? <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                            : <><Building2 size={14} /> Rejoindre cette salle</>
                          }
                        </button>
                      ) : (
                        <div className="grid grid-cols-2 gap-2">
                          <button onClick={() => { onClose(); navigate(`/register?tenantId=${selected.id}`); }}
                            className="btn-primary py-2.5 text-sm">S'inscrire</button>
                          <button onClick={() => { onClose(); navigate(`/login?tenantId=${selected.id}`); }}
                            className="btn-secondary py-2.5 text-sm">Se connecter</button>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              /* Liste des salles */
              <div className="flex-1 overflow-y-auto px-2 pb-3">
                {isLoading ? (
                  <div className="flex items-center justify-center py-10">
                    <div className="w-6 h-6 border-2 border-[#22d3ee] border-t-transparent rounded-full animate-spin" />
                  </div>
                ) : filtered.length === 0 ? (
                  <div className="text-center py-10">
                    <Building2 size={28} className="mx-auto mb-2" style={{ color: 'rgba(var(--ink-rgb),0.15)' }} />
                    <p className="text-sm font-medium" style={{ color: 'rgba(var(--ink-rgb),0.4)' }}>
                      {query.trim() ? 'Aucune salle trouvée' : 'Aucune salle disponible'}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-1">
                    {filtered.map(gym => {
                      const member = isAlreadyMember(gym);
                      return (
                        <button
                          key={gym.id}
                          onClick={() => setSelected(gym)}
                          className="w-full flex items-center gap-3 px-3 py-3 rounded-xl text-left transition-all"
                          style={{ background: 'transparent' }}
                          onMouseEnter={e => (e.currentTarget.style.background = 'rgba(var(--ink-rgb),0.04)')}
                          onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                        >
                          <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
                            style={{ background: member ? '#4ade80' : (gym.primaryColor ?? '#22d3ee') }}>
                            <Dumbbell size={15} className="text-white" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-semibold text-white truncate">{gym.name}</p>
                            <p className="text-xs mt-0.5 truncate" style={{ color: 'rgba(var(--ink-rgb),0.35)' }}>
                              {gym.address ?? gym.slug}
                            </p>
                          </div>
                          {member ? (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full flex-shrink-0"
                              style={{ background: 'rgba(74,222,128,0.15)', color: '#4ade80', border: '1px solid rgba(74,222,128,0.3)' }}>
                              Membre
                            </span>
                          ) : (
                            <ArrowRight size={14} style={{ color: 'rgba(var(--ink-rgb),0.25)', flexShrink: 0 }} />
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
