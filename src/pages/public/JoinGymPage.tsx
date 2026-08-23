import { useState, useEffect, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useParams, useNavigate } from 'react-router-dom';
import { Dumbbell, QrCode, Clock, MapPin, CheckCircle2, XCircle, User, Fingerprint, Phone, Mail } from 'lucide-react';
import MeshBackground from '../../components/MeshBackground';
import { Spinner } from '../../components/ui/Spinner';
import { Input } from '../../components/ui/Input';
import { useAuthStore } from '../../store/auth.store';
import { resolveLogoUrl } from '../../lib/media';
import api from '../../lib/api';
import type { Tenant, Client, CheckInResponse } from '../../types';

interface CheckinResult extends CheckInResponse {
  timestamp: Date;
}

export default function JoinGymPage() {
  const { qrToken } = useParams<{ qrToken: string }>();
  const navigate = useNavigate();
  const { user, refreshSession } = useAuthStore();
  const qc = useQueryClient();
  const [joining, setJoining] = useState(false);
  const [joinError, setJoinError] = useState('');
  const [joined, setJoined] = useState(false);
  const [checkinResult, setCheckinResult] = useState<CheckinResult | null>(null);
  const [checkinError, setCheckinError] = useState('');
  // Pour les utilisateurs connectés sans prénom/nom dans le token
  const [nameForm, setNameForm] = useState({ firstName: '', lastName: '' });

  const { data: tenant, isLoading, isError } = useQuery({
    queryKey: ['tenant-by-qr', qrToken],
    queryFn: () =>
      api.get<Tenant>(`/tenants/api/v1/tenants/by-qr/${qrToken}`).then(r => r.data),
    enabled: !!qrToken,
    retry: false,
  });

  const needsName = !!user && !user.firstName;
  // Le compte a déjà tenantId = cette salle — mais ça ne suffit pas à prouver qu'un profil Client
  // existe vraiment (voir clientProfileMissing ci-dessous) : un précédent passage peut avoir
  // rattaché le compte à la salle sans que la création du profil Client aboutisse.
  const hasTenantId = !!user && user.role === 'CLIENT' && !!tenant && user.tenantId === tenant.id;
  // Déjà rattaché à une AUTRE salle : il doit la quitter avant de pouvoir en rejoindre une nouvelle.
  const belongsToOtherGym = !!user && user.role === 'CLIENT' && !!tenant && !!user.tenantId && !hasTenantId;

  const { data: clientProfile, isError: clientProfileMissing } = useQuery<Client>({
    queryKey: ['my-client-profile', user?.id, tenant?.id],
    queryFn: () =>
      api.get<Client>(`/api/v1/clients/by-user?userId=${user?.id}&tenantId=${tenant?.id}`).then(r => r.data),
    enabled: hasTenantId,
    retry: false,
  });

  // Vraiment déjà membre seulement si le profil Client existe (pas juste tenantId) → on propose de
  // badger plutôt que de rejoindre.
  const isAlreadyMember = hasTenantId && !!clientProfile;
  // tenantId posé mais aucun profil Client trouvé (404) : rattachement resté à moitié fait lors
  // d'un précédent passage (échec réseau, page quittée entre les deux appels...) — on répare en
  // silence plutôt que de coincer l'utilisateur sur un bouton "Badger" qui ne peut pas marcher.
  const needsRepair = hasTenantId && clientProfileMissing;

  const repairAttempted = useRef(false);
  const repairMutation = useMutation({
    mutationFn: async () => {
      if (!user || !tenant) return;
      try {
        await api.post('/api/v1/clients', {
          userId: user.id,
          tenantId: tenant.id,
          firstName: user.firstName ?? '',
          lastName: user.lastName ?? '',
          phone: user.phone,
          email: user.email,
        });
      } catch (err: unknown) {
        const msg = (err as { response?: { data?: { message?: string } } }).response?.data?.message;
        if (!(msg?.toLowerCase().includes('already') || msg?.toLowerCase().includes('déjà'))) throw err;
      }
    },
    onSuccess: async () => {
      await refreshSession();
      setJoined(true);
      setTimeout(() => navigate('/choose-plan'), 1500);
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } }).response?.data?.message;
      setJoinError(msg ?? "Erreur lors de la finalisation de l'inscription.");
    },
  });

  useEffect(() => {
    if (needsRepair && !repairAttempted.current) {
      repairAttempted.current = true;
      repairMutation.mutate();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [needsRepair]);

  const checkinMutation = useMutation({
    mutationFn: () =>
      api.post<CheckInResponse>('/checkins/api/v1/checkins', {
        clientId: clientProfile!.id,
        tenantId: tenant!.id,
      }).then(r => r.data),
    onSuccess: (data) => {
      setCheckinResult({ ...data, timestamp: new Date() });
      setCheckinError('');
      qc.invalidateQueries({ queryKey: ['today-checkins', tenant?.id] });
      qc.invalidateQueries({ queryKey: ['client-checkins', clientProfile?.id, tenant?.id] });
    },
    onError: (err: unknown) => {
      setCheckinResult(null);
      const msg = (err as { response?: { data?: { message?: string } } }).response?.data?.message;
      setCheckinError(msg ?? 'Erreur lors du badge.');
    },
  });

  async function handleJoinAsLoggedIn(firstName?: string, lastName?: string) {
    if (!user || !tenant || belongsToOtherGym) return;
    setJoining(true);
    setJoinError('');
    try {
      await api.patch(`/auth/api/v1/auth/users/${user.id}/tenant`, { tenantId: tenant.id });
      try {
        await api.post('/api/v1/clients', {
          userId: user.id,
          tenantId: tenant.id,
          firstName: firstName ?? user.firstName ?? '',
          lastName: lastName ?? user.lastName ?? '',
          phone: user.phone,
          email: user.email,
        });
      } catch (err: unknown) {
        const msg = (err as { response?: { data?: { message?: string } } }).response?.data?.message;
        // Profil client déjà existant pour cette salle (ex: re-rejoindre après un départ) — pas bloquant,
        // le rattachement (tenantId) ci-dessus a déjà réussi.
        if (!(msg?.toLowerCase().includes('already') || msg?.toLowerCase().includes('déjà'))) throw err;
      }
      await refreshSession();
      setJoined(true);
      setTimeout(() => navigate('/choose-plan'), 1500);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } }).response?.data?.message;
      setJoinError(msg ?? 'Erreur lors de l\'inscription.');
    } finally {
      setJoining(false);
    }
  }

  function handleNameSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!nameForm.firstName.trim()) { setJoinError('Le prénom est requis.'); return; }
    handleJoinAsLoggedIn(nameForm.firstName.trim(), nameForm.lastName.trim());
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4" style={{ background: 'var(--bg)' }}>
      <MeshBackground />

      <div className="w-full max-w-md glass-card p-8 scale-in text-center">
        {isLoading && (
          <div className="flex flex-col items-center gap-4 py-8">
            <Spinner size="lg" className="text-[#22d3ee]" />
            <p className="text-sm text-white/40">Chargement…</p>
          </div>
        )}

        {isError && (
          <div className="flex flex-col items-center gap-4 py-8">
            <div className="w-16 h-16 rounded-2xl flex items-center justify-center"
              style={{ background: 'rgba(248,113,113,0.1)', border: '1px solid rgba(248,113,113,0.2)' }}>
              <QrCode size={28} className="text-[#f87171]" />
            </div>
            <h1 className="text-xl font-bold text-white">QR Code invalide</h1>
            <p className="text-sm text-white/40">Ce code QR ne correspond à aucune salle enregistrée.</p>
            <button
              onClick={() => navigate('/login')}
              className="btn-secondary px-6 py-2.5 text-sm mt-2"
            >
              Retour à l'accueil
            </button>
          </div>
        )}

        {tenant && (
          <>
            {/* Logo / Icône */}
            {tenant.logoUrl ? (
              <img
                src={resolveLogoUrl(tenant.logoUrl)}
                alt={tenant.name}
                className="w-20 h-20 rounded-2xl object-cover mx-auto mb-5"
              />
            ) : (
              <div
                className="w-20 h-20 rounded-2xl flex items-center justify-center mx-auto mb-5"
                style={{ background: 'rgba(34,211,238,0.1)', border: '1px solid rgba(34,211,238,0.2)' }}
              >
                <Dumbbell size={36} className="text-[#22d3ee]" />
              </div>
            )}

            <h1 className="text-2xl font-black text-white mb-1">{tenant.name}</h1>

            {needsRepair ? (
              <p className="text-sm text-white/40 mb-5">Finalisation de votre inscription…</p>
            ) : isAlreadyMember ? (
              <p className="text-sm text-white/40 mb-5">Bon retour ! Confirmez votre entrée ci-dessous.</p>
            ) : tenant.welcomeMessage ? (
              <p className="text-sm text-white/50 mb-5">{tenant.welcomeMessage}</p>
            ) : (
              <p className="text-sm text-white/40 mb-5">Rejoignez notre salle et commencez votre parcours fitness !</p>
            )}

            {/* Infos */}
            <div className="space-y-2 mb-6 text-left">
              {tenant.description && (
                <div className="bg-white/5 rounded-xl px-4 py-3">
                  <p className="text-sm text-white/70">{tenant.description}</p>
                </div>
              )}
              {tenant.openingHours && (
                <div className="flex items-start gap-2.5 bg-white/5 rounded-xl px-4 py-3">
                  <Clock size={15} className="text-[#22d3ee] flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-white/30 mb-0.5">Horaires</p>
                    <p className="text-sm text-white/70">{tenant.openingHours}</p>
                  </div>
                </div>
              )}
              {tenant.address && (
                <div className="flex items-start gap-2.5 bg-white/5 rounded-xl px-4 py-3">
                  <MapPin size={15} className="text-[#22d3ee] flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-white/30 mb-0.5">Adresse</p>
                    <p className="text-sm text-white/70">{tenant.address}</p>
                  </div>
                </div>
              )}
              {tenant.phone && (
                <div className="flex items-start gap-2.5 bg-white/5 rounded-xl px-4 py-3">
                  <Phone size={15} className="text-[#22d3ee] flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-white/30 mb-0.5">Téléphone</p>
                    <p className="text-sm text-white/70">{tenant.phone}</p>
                  </div>
                </div>
              )}
              {tenant.email && (
                <div className="flex items-start gap-2.5 bg-white/5 rounded-xl px-4 py-3">
                  <Mail size={15} className="text-[#22d3ee] flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-white/30 mb-0.5">Email</p>
                    <p className="text-sm text-white/70">{tenant.email}</p>
                  </div>
                </div>
              )}
            </div>

            {/* Actions */}
            {needsRepair ? (
              /* tenantId posé mais profil Client manquant (rattachement resté à moitié fait) →
                 on répare en silence (repairMutation ci-dessus) plutôt que de proposer un badge
                 impossible à valider. */
              <div className="flex flex-col items-center gap-3 py-2">
                {repairMutation.isError ? (
                  <>
                    {joinError && (
                      <p className="text-xs text-center rounded-xl px-4 py-3"
                        style={{ color: '#f87171', background: 'rgba(248,113,113,0.08)', border: '1px solid rgba(248,113,113,0.2)' }}>
                        {joinError}
                      </p>
                    )}
                    <button
                      className="btn-primary w-full py-3 text-sm font-bold"
                      onClick={() => { setJoinError(''); repairMutation.mutate(); }}
                      disabled={repairMutation.isPending}
                    >
                      {repairMutation.isPending ? 'Nouvelle tentative…' : 'Réessayer'}
                    </button>
                  </>
                ) : (
                  <Spinner size="lg" className="text-[#22d3ee]" />
                )}
              </div>
            ) : isAlreadyMember ? (
              /* Déjà client de cette salle → badger directement, pas de ré-inscription */
              <div className="flex flex-col gap-3">
                {checkinResult && (
                  <div className={[
                    'rounded-2xl border p-4 flex items-center gap-3 scale-in text-left',
                    checkinResult.accessGranted
                      ? 'border-[rgba(16,185,129,0.3)] bg-[rgba(16,185,129,0.06)]'
                      : 'border-[rgba(239,68,68,0.3)] bg-[rgba(239,68,68,0.06)]',
                  ].join(' ')}>
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${checkinResult.accessGranted ? 'bg-[rgba(16,185,129,0.15)]' : 'bg-[rgba(239,68,68,0.15)]'}`}>
                      {checkinResult.accessGranted
                        ? <CheckCircle2 size={20} className="text-[#10b981]" />
                        : <XCircle size={20} className="text-[#ef4444]" />}
                    </div>
                    <div>
                      <p className={`text-sm font-bold ${checkinResult.accessGranted ? 'text-[#6ee7b7]' : 'text-[#fca5a5]'}`}>
                        {checkinResult.accessGranted ? 'Entrée enregistrée !' : 'Accès refusé'}
                      </p>
                      {checkinResult.denialReason && (
                        <p className="text-xs text-[#fca5a5] mt-0.5">{checkinResult.denialReason}</p>
                      )}
                    </div>
                  </div>
                )}
                {checkinError && (
                  <p className="text-xs text-center rounded-xl px-4 py-3"
                    style={{ color: '#f87171', background: 'rgba(248,113,113,0.08)', border: '1px solid rgba(248,113,113,0.2)' }}>
                    {checkinError}
                  </p>
                )}
                {!checkinResult?.accessGranted && (
                  <button
                    className="btn-primary w-full py-3 text-sm font-bold flex items-center justify-center gap-2"
                    onClick={() => checkinMutation.mutate()}
                    disabled={checkinMutation.isPending || !clientProfile}
                  >
                    {checkinMutation.isPending
                      ? <Spinner size="sm" />
                      : <><Fingerprint size={16} /> Badger mon entrée</>}
                  </button>
                )}
                <p className="text-xs text-center text-white/30">
                  Connecté en tant que {user?.firstName} {user?.lastName}
                </p>
              </div>
            ) : joined ? (
              <div className="flex flex-col items-center gap-3 py-2">
                <div className="w-12 h-12 rounded-2xl flex items-center justify-center"
                  style={{ background: 'rgba(74,222,128,0.12)', border: '1px solid rgba(74,222,128,0.2)' }}>
                  <CheckCircle2 size={24} className="text-[#4ade80]" />
                </div>
                <p className="text-sm font-semibold text-white">Vous avez rejoint la salle !</p>
                <p className="text-xs text-white/40">Redirection en cours…</p>
              </div>
            ) : belongsToOtherGym ? (
              /* Déjà membre d'une autre salle → doit la quitter avant de rejoindre celle-ci. */
              <div className="rounded-xl overflow-hidden text-left"
                style={{ background: 'rgba(251,191,36,0.08)', border: '1px solid rgba(251,191,36,0.2)' }}>
                <p className="flex items-start gap-2 text-xs px-3 py-2.5" style={{ color: '#fbbf24' }}>
                  Vous êtes déjà membre d'une autre salle. Pour rejoindre {tenant.name}, quittez d'abord votre salle actuelle depuis "Mon abonnement".
                </p>
                <button
                  onClick={() => navigate('/subscriptions/my')}
                  className="w-full text-xs font-semibold px-3 py-2"
                  style={{ background: 'rgba(251,191,36,0.06)', borderTop: '1px solid rgba(251,191,36,0.15)', color: '#fbbf24' }}
                >
                  Aller à Mon abonnement
                </button>
              </div>
            ) : user && !needsName ? (
              /* Connecté ET prénom connu → 1 clic */
              <div className="flex flex-col gap-3">
                {joinError && (
                  <p className="text-xs text-center rounded-xl px-4 py-3"
                    style={{ color: '#f87171', background: 'rgba(248,113,113,0.08)', border: '1px solid rgba(248,113,113,0.2)' }}>
                    {joinError}
                  </p>
                )}
                <button
                  className="btn-primary w-full py-3 text-sm font-bold"
                  onClick={() => handleJoinAsLoggedIn()}
                  disabled={joining}
                >
                  {joining ? 'Inscription…' : `Rejoindre ${tenant.name}`}
                </button>
                <p className="text-xs text-center text-white/30">
                  Connecté en tant que {user.firstName} {user.lastName}
                </p>
              </div>
            ) : user && needsName ? (
              /* Connecté MAIS sans prénom (ancien compte) → juste 2 champs */
              <form onSubmit={handleNameSubmit} className="space-y-3">
                <p className="text-xs text-center text-white/40 mb-1">Entrez votre prénom pour continuer</p>
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    placeholder="Prénom *"
                    value={nameForm.firstName}
                    onChange={e => setNameForm(f => ({ ...f, firstName: e.target.value }))}
                    leftIcon={<User size={13} />}
                  />
                  <Input
                    placeholder="Nom"
                    value={nameForm.lastName}
                    onChange={e => setNameForm(f => ({ ...f, lastName: e.target.value }))}
                    leftIcon={<User size={13} />}
                  />
                </div>
                {joinError && (
                  <p className="text-xs rounded-xl px-3 py-2"
                    style={{ color: '#f87171', background: 'rgba(248,113,113,0.08)', border: '1px solid rgba(248,113,113,0.2)' }}>
                    {joinError}
                  </p>
                )}
                <button type="submit" className="btn-primary w-full py-3 text-sm font-bold" disabled={joining}>
                  {joining ? 'Inscription…' : `Rejoindre ${tenant.name}`}
                </button>
              </form>
            ) : (
              /* Non connecté → S'inscrire ou Se connecter */
              <div className="flex flex-col gap-3">
                <button
                  className="btn-primary w-full py-3 text-sm font-bold"
                  onClick={() => navigate(`/register?tenantId=${tenant.id}`)}
                >
                  S'inscrire
                </button>
                <button
                  className="btn-secondary w-full py-3 text-sm font-bold"
                  onClick={() => navigate(`/login?tenantId=${tenant.id}&returnTo=${encodeURIComponent(`/join/${qrToken}`)}`)}
                >
                  Déjà membre ? Se connecter
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
