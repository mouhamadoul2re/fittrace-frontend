import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Flame, Calendar, Fingerprint, ChevronRight, Dumbbell, Clock3 } from 'lucide-react';
import { useAuthStore } from '../../store/auth.store';
import { Card } from '../../components/ui/Card';
import { Spinner } from '../../components/ui/Spinner';
import api from '../../lib/api';
import type { Client, Tenant, Subscription, Payment, StreakStats, ClassOccurrence, ClassBooking } from '../../types';

function toLocalDate(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * Accueil client (écran 6) — coup d'œil quotidien : série, prochain cours, check-in. Le détail
 * d'abonnement (écran 9, contenu inchangé de MySubscriptionPage) passe derrière une puce
 * cliquable, au lieu d'être affiché en entier sur cette page comme c'était le cas auparavant.
 */
export default function HomePage() {
  const { user } = useAuthStore();
  const tenantId = user?.tenantId ?? '';
  const navigate = useNavigate();

  const { data: clientProfile, isLoading: loadingProfile } = useQuery<Client>({
    queryKey: ['my-client-profile', user?.id, tenantId],
    queryFn: () =>
      api.get<Client>(`/clients/api/v1/clients/by-user?userId=${user?.id}&tenantId=${tenantId}`).then(r => r.data),
    enabled: !!user?.id && !!tenantId,
    retry: false,
  });
  const clientId = clientProfile?.id ?? '';

  const { data: gym } = useQuery<Tenant>({
    queryKey: ['tenant', tenantId],
    queryFn: () => api.get<Tenant>(`/tenants/api/v1/tenants/${tenantId}`).then(r => r.data),
    enabled: !!tenantId,
  });

  const { data: sub } = useQuery<Subscription>({
    queryKey: ['client-sub', clientId, tenantId],
    queryFn: () => api.get<Subscription>(`/subscriptions/api/v1/clients/${clientId}/subscriptions/active?tenantId=${tenantId}`).then(r => r.data),
    enabled: !!clientId && !!tenantId,
    retry: false,
  });

  // Historique + paiements en cours : nécessaires pour distinguer "n'a jamais choisi de forfait"
  // (→ carrousel de choix de plan) de "a payé, en attente de validation par la salle" (→ bannière
  // d'attente) — dans les deux cas `sub` est absent (pas encore d'abonnement actif), donc l'un ou
  // l'autre est nécessaire pour ne pas les confondre avec un simple check-in.
  const { data: subHistory } = useQuery<Subscription[]>({
    queryKey: ['sub-history', clientId, tenantId],
    queryFn: () => api.get<Subscription[]>(`/subscriptions/api/v1/clients/${clientId}/subscriptions?tenantId=${tenantId}`).then(r => r.data),
    enabled: !sub && !!clientId && !!tenantId,
    retry: false,
  });

  const { data: myPayments } = useQuery<Payment[]>({
    queryKey: ['my-payments', clientId],
    queryFn: () => api.get<Payment[]>(`/payments/api/v1/payments/client/${clientId}`).then(r => r.data),
    enabled: !sub && !!clientId,
    retry: false,
  });

  const hasPendingValidation = (subHistory ?? []).some(s => s.status === 'PENDING_VALIDATION');
  const hasPendingPayment = (myPayments ?? []).some(p => p.status === 'PENDING');
  const hasNoPlan = !sub && !hasPendingValidation && !hasPendingPayment;

  const { data: streak } = useQuery<StreakStats>({
    queryKey: ['client-streak', clientId, tenantId],
    queryFn: () => api.get<StreakStats>(`/checkins/api/v1/checkins/clients/${clientId}/streak?tenantId=${tenantId}`).then(r => r.data),
    enabled: !!clientId && !!tenantId,
    retry: false,
  });

  const today = new Date();
  const from = toLocalDate(today);
  const to = toLocalDate(new Date(today.getTime() + 13 * 86_400_000));

  const { data: occurrences } = useQuery<ClassOccurrence[]>({
    queryKey: ['class-occurrences', tenantId, from, to],
    queryFn: () => api.get<ClassOccurrence[]>(`/schedule/api/v1/tenants/${tenantId}/classes/occurrences?from=${from}&to=${to}`).then(r => r.data),
    enabled: !!tenantId,
  });

  const { data: myBookings } = useQuery<ClassBooking[]>({
    queryKey: ['my-bookings', clientId],
    queryFn: () => api.get<ClassBooking[]>(`/schedule/api/v1/bookings/my?clientId=${clientId}`).then(r => r.data),
    enabled: !!clientId,
  });

  const nextClass = (occurrences ?? [])
    .filter(o => (myBookings ?? []).some(b => b.classId === o.classId && b.sessionDate === o.sessionDate && b.status === 'BOOKED'))
    .sort((a, b) => (a.sessionDate + a.startTime).localeCompare(b.sessionDate + b.startTime))[0];

  const firstName = clientProfile?.firstName || user?.firstName || '';

  if (loadingProfile) {
    return (
      <div className="flex items-center justify-center py-16">
        <Spinner size="lg" className="text-[#22d3ee]" />
      </div>
    );
  }

  return (
    <div className="animate-in max-w-lg mx-auto space-y-3">
      <div className="mb-1">
        <p className="text-xl font-black" style={{ color: 'var(--text)' }}>
          Salut {firstName || 'là'} 👋
        </p>
        {gym && (
          <p className="text-xs mt-0.5 flex items-center gap-1.5" style={{ color: 'var(--text-3)' }}>
            <Dumbbell size={11} /> {gym.name}
          </p>
        )}
      </div>

      {streak && streak.currentStreak > 0 && (
        <div
          className="flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-bold"
          style={{ background: 'rgba(251,146,60,0.1)', color: '#fb923c', border: '1px solid rgba(251,146,60,0.2)' }}
        >
          <Flame size={16} /> {streak.currentStreak} jour{streak.currentStreak > 1 ? 's' : ''} de suite
        </div>
      )}

      {nextClass && (
        <Card className="p-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
              style={{ background: 'rgba(34,211,238,0.12)', color: '#22d3ee' }}
            >
              <Calendar size={16} />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold truncate" style={{ color: 'var(--text)' }}>{nextClass.name}</p>
              <p className="text-xs truncate" style={{ color: 'var(--text-3)' }}>
                {nextClass.coachName ? `${nextClass.coachName} · ` : ''}
                {new Date(nextClass.sessionDate + 'T00:00:00').toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })}
              </p>
            </div>
          </div>
          <span className="flex-shrink-0 text-sm font-bold" style={{ color: '#4ade80' }}>
            {nextClass.startTime.slice(0, 5)}
          </span>
        </Card>
      )}

      {hasPendingValidation || hasPendingPayment ? (
        /* Un forfait a été choisi/payé mais la salle n'a pas encore confirmé la réception du
           paiement — pas d'accès tant que ce n'est pas validé. */
        <div
          className="w-full flex items-center gap-3 rounded-2xl px-4 py-4"
          style={{ background: 'rgba(251,191,36,0.08)', border: '1px solid rgba(251,191,36,0.2)' }}
        >
          <div
            className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0"
            style={{ background: 'rgba(251,191,36,0.15)', color: '#fbbf24' }}
          >
            <Clock3 size={18} />
          </div>
          <div>
            <p className="text-sm font-bold" style={{ color: '#fbbf24' }}>Abonnement en attente de validation</p>
            <p className="text-xs" style={{ color: 'var(--text-3)' }}>La salle doit confirmer la réception de votre paiement avant l'accès.</p>
          </div>
        </div>
      ) : hasNoPlan ? (
        /* Aucun abonnement, aucune demande en cours → propose de choisir un forfait, le check-in
           n'a pas de sens tant que l'accès n'est pas payé/actif. */
        <button
          onClick={() => navigate('/choose-plan')}
          className="w-full flex flex-col items-center justify-center gap-2 rounded-2xl py-8 transition-all duration-150"
          style={{ background: 'rgba(34,211,238,0.08)', border: '1px solid rgba(34,211,238,0.2)' }}
        >
          <div
            className="w-12 h-12 rounded-full flex items-center justify-center"
            style={{ background: 'rgba(34,211,238,0.15)', color: '#22d3ee' }}
          >
            <Dumbbell size={22} />
          </div>
          <div className="text-center">
            <p className="text-sm font-bold" style={{ color: 'var(--text)' }}>Choisir un forfait</p>
            <p className="text-xs" style={{ color: 'var(--text-3)' }}>active ton accès pour commencer</p>
          </div>
        </button>
      ) : (
        <button
          onClick={() => navigate('/client/qr')}
          className="w-full flex flex-col items-center justify-center gap-2 rounded-2xl py-8 transition-all duration-150"
          style={{ background: 'rgba(34,211,238,0.08)', border: '1px solid rgba(34,211,238,0.2)' }}
        >
          <div
            className="w-12 h-12 rounded-full flex items-center justify-center"
            style={{ background: 'rgba(34,211,238,0.15)', color: '#22d3ee' }}
          >
            <Fingerprint size={22} />
          </div>
          <div className="text-center">
            <p className="text-sm font-bold" style={{ color: 'var(--text)' }}>Check-in</p>
            <p className="text-xs" style={{ color: 'var(--text-3)' }}>appuie pour entrer</p>
          </div>
        </button>
      )}

      {sub && (
        <button
          onClick={() => navigate('/subscriptions/my')}
          className="w-full flex items-center justify-between gap-3 rounded-xl px-4 py-3 transition-all duration-150"
          style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}
        >
          <span className="text-sm font-semibold truncate" style={{ color: 'var(--text-2)' }}>
            {sub.planName ?? 'Mon plan'} · {sub.remainingDays}j restants
          </span>
          <ChevronRight size={16} style={{ color: 'var(--text-3)' }} className="flex-shrink-0" />
        </button>
      )}
    </div>
  );
}
