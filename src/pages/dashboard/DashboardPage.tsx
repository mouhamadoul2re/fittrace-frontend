import { useQuery } from '@tanstack/react-query';
import {
  Users, CreditCard, QrCode, TrendingUp,
  CheckCircle2, XCircle, UserPlus, Scan, BarChart3, DollarSign,
  AlertTriangle, Clock, Flame, CalendarCheck,
} from 'lucide-react';
import { useAuthStore } from '../../store/auth.store';
import { Badge, statusVariant } from '../../components/ui/Badge';
import { Avatar } from '../../components/ui/Avatar';
import { resolveLogoUrl } from '../../lib/media';
import { EmptyState } from '../../components/ui/EmptyState';
import { Button } from '../../components/ui/Button';
import { useNavigate } from 'react-router-dom';
import api from '../../lib/api';
import type { Client, Subscription, CheckIn, MonthlyRevenue, PlanPopularity, ChurnStats, Payment } from '../../types';

// 7-day bar chart with real data
function ActivityChart({ data }: { data: { date: string; count: number }[] }) {
  const counts = data.map(d => d.count);
  const max = Math.max(...counts, 1);
  return (
    <div className="flex items-end gap-2 h-28">
      {data.map((d, i) => {
        const heightPct = (d.count / max) * 100;
        const isToday = i === data.length - 1;
        const dow = new Date(d.date + 'T00:00:00').getDay();
        return (
          <div key={i} className="flex-1 flex flex-col items-center gap-1.5">
            <span className="text-[9px] font-bold" style={{ color: '#22d3ee', opacity: isToday ? 1 : 0, marginBottom: 2 }}>
              {d.count}
            </span>
            <div className="w-full flex flex-col justify-end" style={{ height: '80px' }}>
              <div
                className="w-full rounded-t-md transition-all duration-500"
                style={{
                  height: `${Math.max(heightPct, 4)}%`,
                  background: isToday
                    ? 'linear-gradient(180deg, #22d3ee, #0ea5e9)'
                    : 'rgba(34,211,238,0.25)',
                  boxShadow: isToday ? '0 0 12px rgba(34,211,238,0.3)' : 'none',
                }}
              />
            </div>
            <span className="text-[10px] font-bold" style={{ color: 'var(--text-3)' }}>
              {['D','L','M','M','J','V','S'][dow]}
            </span>
          </div>
        );
      })}
    </div>
  );
}

// Peak hours bar chart
function PeakHoursChart({ data }: { data: { hour: number; count: number }[] }) {
  const max = Math.max(...data.map(d => d.count), 1);
  const peakHour = data.reduce((a, b) => b.count > a.count ? b : a, data[0]);
  return (
    <div>
      <div className="flex items-end gap-0.5 h-16">
        {data.map((d) => {
          const heightPct = (d.count / max) * 100;
          const isPeak = d.hour === peakHour?.hour && d.count > 0;
          return (
            <div key={d.hour} className="flex-1 flex flex-col justify-end" style={{ height: '64px' }}>
              <div
                className="w-full rounded-t-sm"
                style={{
                  height: `${Math.max(heightPct, 3)}%`,
                  background: isPeak ? '#a78bfa' : 'rgba(167,139,250,0.25)',
                }}
              />
            </div>
          );
        })}
      </div>
      <div className="flex justify-between mt-1">
        {[0, 6, 12, 18, 23].map(h => (
          <span key={h} className="text-[9px]" style={{ color: 'var(--text-3)' }}>{h}h</span>
        ))}
      </div>
      {peakHour && peakHour.count > 0 && (
        <p className="text-xs mt-2" style={{ color: 'var(--text-2)' }}>
          Pic : <span className="text-white font-bold">{peakHour.hour}h–{peakHour.hour + 1}h</span>
          <span className="ml-1 text-[#a78bfa]">({peakHour.count} entrées)</span>
        </p>
      )}
    </div>
  );
}

// Tendance de revenu mensuel
function RevenueChart({ data }: { data: MonthlyRevenue[] }) {
  const max = Math.max(...data.map(d => d.totalFcfa), 1);
  return (
    <div className="flex items-end gap-2 h-28">
      {data.map((d, i) => {
        const heightPct = (d.totalFcfa / max) * 100;
        const isLast = i === data.length - 1;
        const [year, month] = d.month.split('-');
        const label = new Date(Number(year), Number(month) - 1, 1).toLocaleDateString('fr-FR', { month: 'short' });
        return (
          <div key={d.month} className="flex-1 flex flex-col items-center gap-1.5">
            <span className="text-[9px] font-bold" style={{ color: '#fb923c', opacity: isLast ? 1 : 0, marginBottom: 2 }}>
              {d.totalFcfa.toLocaleString('fr-FR')}
            </span>
            <div className="w-full flex flex-col justify-end" style={{ height: '80px' }}>
              <div
                className="w-full rounded-t-md transition-all duration-500"
                style={{
                  height: `${Math.max(heightPct, 4)}%`,
                  background: isLast
                    ? 'linear-gradient(180deg, #fb923c, #ea580c)'
                    : 'rgba(251,146,60,0.25)',
                  boxShadow: isLast ? '0 0 12px rgba(251,146,60,0.3)' : 'none',
                }}
              />
            </div>
            <span className="text-[10px] font-bold capitalize" style={{ color: 'var(--text-3)' }}>{label}</span>
          </div>
        );
      })}
    </div>
  );
}

// Calcule la série de jours consécutifs (en remontant depuis aujourd'hui, ou hier si pas encore visité aujourd'hui)
function calcStreak(checkIns: CheckIn[]): number {
  const grantedDays = new Set(
    checkIns.filter(c => c.accessGranted).map(c => c.checkedInAt.slice(0, 10))
  );
  const day = new Date();
  if (!grantedDays.has(day.toISOString().slice(0, 10))) {
    day.setDate(day.getDate() - 1);
  }
  let streak = 0;
  while (grantedDays.has(day.toISOString().slice(0, 10))) {
    streak++;
    day.setDate(day.getDate() - 1);
  }
  return streak;
}

export default function DashboardPage() {
  const { user } = useAuthStore();
  const navigate = useNavigate();
  const tenantId = user?.tenantId ?? '';
  const isOwner = user?.role === 'GYM_OWNER' || user?.role === 'STAFF';
  const isClient = user?.role === 'CLIENT';
  // Chiffres financiers globaux de la salle : réservés au propriétaire, pas au staff.
  const isGymOwnerOnly = user?.role === 'GYM_OWNER';
  const now = new Date();

  const { data: clientsData, isLoading: loadingClients } = useQuery({
    queryKey: ['clients-count', tenantId],
    queryFn: () => api.get<{ activeClients: number }>(`/clients/api/v1/tenants/${tenantId}/clients/count`).then(r => r.data),
    enabled: isOwner && !!tenantId,
  });

  const { data: activeSubs, isLoading: loadingSubs } = useQuery({
    queryKey: ['active-subs', tenantId],
    queryFn: () => api.get<Subscription[]>(`/subscriptions/api/v1/tenants/${tenantId}/subscriptions/active`).then(r => r.data),
    enabled: isOwner && !!tenantId,
  });

  const { data: todayCheckins, isLoading: loadingCheckins } = useQuery({
    queryKey: ['today-checkins', tenantId],
    queryFn: () => api.get<CheckIn[]>(`/checkins/api/v1/checkins/tenants/${tenantId}/today`).then(r => r.data),
    enabled: isOwner && !!tenantId,
  });

  const { data: payments, isLoading: loadingPayments } = useQuery({
    queryKey: ['payments-tenant', tenantId],
    queryFn: () => api.get<{ amountFcfa: number; status: string; createdAt: string }[]>(`/payments/api/v1/payments/tenant/${tenantId}`).then(r => r.data),
    enabled: isGymOwnerOnly && !!tenantId,
  });

  const { data: weekActivity } = useQuery({
    queryKey: ['week-activity', tenantId],
    queryFn: () => api.get<{ date: string; count: number }[]>(`/checkins/api/v1/checkins/tenants/${tenantId}/week`).then(r => r.data),
    enabled: isOwner && !!tenantId,
  });

  const { data: peakHours } = useQuery({
    queryKey: ['peak-hours', tenantId],
    queryFn: () => api.get<{ hour: number; count: number }[]>(`/checkins/api/v1/checkins/tenants/${tenantId}/peak-hours`).then(r => r.data),
    enabled: isOwner && !!tenantId,
  });

  const { data: expiringSoon } = useQuery({
    queryKey: ['expiring-soon', tenantId],
    queryFn: () => api.get<Subscription[]>(`/subscriptions/api/v1/subscriptions/expiring-soon?days=5&tenantId=${tenantId}`).then(r => r.data),
    enabled: isOwner && !!tenantId,
  });

  const { data: pendingClaims } = useQuery({
    queryKey: ['pending-claims', tenantId],
    queryFn: () => api.get<Subscription[]>(`/subscriptions/api/v1/subscriptions/pending-claims?tenantId=${tenantId}`).then(r => r.data),
    enabled: isOwner && !!tenantId,
  });

  const { data: clientProfile } = useQuery({
    queryKey: ['my-client-profile', user?.id, tenantId],
    queryFn: () => api.get<Client>(`/clients/api/v1/clients/by-user?userId=${user?.id}&tenantId=${tenantId}`).then(r => r.data),
    enabled: isClient && !!user?.id && !!tenantId,
    retry: false,
  });

  const { data: clientSub } = useQuery({
    queryKey: ['client-sub', clientProfile?.id, tenantId],
    queryFn: () => api.get<Subscription>(`/subscriptions/api/v1/clients/${clientProfile?.id}/subscriptions/active?tenantId=${tenantId}`).then(r => r.data),
    enabled: isClient && !!clientProfile?.id && !!tenantId,
    // staleTime court : sessionsUsed change à chaque badge, on veut une donnée fraîche
    // dès que le client revient sur son dashboard plutôt que le cache global de 30s.
    staleTime: 0,
  });

  const { data: myCheckIns } = useQuery({
    queryKey: ['my-checkins', clientProfile?.id, tenantId],
    queryFn: () => api.get<CheckIn[]>(`/checkins/api/v1/checkins/clients/${clientProfile?.id}?tenantId=${tenantId}`).then(r => r.data),
    enabled: isClient && !!clientProfile?.id && !!tenantId,
    staleTime: 0,
  });

  /* Même clés que MyPaymentsPage/MySubscriptionPage : partage le cache, pas de requête réseau
     supplémentaire si ces pages ont déjà été visitées dans la session. */
  const { data: myPayments } = useQuery({
    queryKey: ['my-payments', clientProfile?.id],
    queryFn: () => api.get<Payment[]>(`/payments/api/v1/payments/client/${clientProfile?.id}`).then(r => r.data),
    enabled: isClient && !!clientProfile?.id,
  });

  const { data: mySubHistory } = useQuery({
    queryKey: ['sub-history', clientProfile?.id, tenantId],
    queryFn: () => api.get<Subscription[]>(`/subscriptions/api/v1/clients/${clientProfile?.id}/subscriptions?tenantId=${tenantId}`).then(r => r.data),
    enabled: isClient && !!clientProfile?.id && !!tenantId,
  });

  const pendingPayment = (myPayments ?? []).find(p => p.status === 'PENDING');
  const pendingClaim = (mySubHistory ?? []).find(s => s.status === 'PENDING_VALIDATION');

  const { data: clientsList } = useQuery({
    queryKey: ['clients', tenantId],
    queryFn: () => api.get<Client[]>(`/clients/api/v1/tenants/${tenantId}/clients`).then(r => r.data),
    enabled: isOwner && !!tenantId,
  });

  const { data: revenueTrend } = useQuery({
    queryKey: ['revenue-trend', tenantId],
    queryFn: () => api.get<MonthlyRevenue[]>(`/payments/api/v1/payments/tenant/${tenantId}/monthly-revenue?months=6`).then(r => r.data),
    enabled: isGymOwnerOnly && !!tenantId,
  });

  const { data: planPopularity } = useQuery({
    queryKey: ['plan-popularity', tenantId],
    queryFn: () => api.get<PlanPopularity[]>(`/subscriptions/api/v1/tenants/${tenantId}/plans/popularity`).then(r => r.data),
    enabled: isOwner && !!tenantId,
  });

  const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const { data: churnStats } = useQuery({
    queryKey: ['churn-stats', tenantId, currentMonth],
    queryFn: () => api.get<ChurnStats>(`/subscriptions/api/v1/tenants/${tenantId}/churn?month=${currentMonth}`).then(r => r.data),
    enabled: isOwner && !!tenantId,
  });

  const monthlyRevenue = (payments ?? [])
    .filter(p => {
      const d = new Date(p.createdAt);
      return p.status === 'COMPLETED' && d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    })
    .reduce((sum, p) => sum + p.amountFcfa, 0);

  const dateLabel = now.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  const dateCapitalized = dateLabel.charAt(0).toUpperCase() + dateLabel.slice(1);

  // ─── Client view ──────────────────────────────────────────────────────────
  if (isClient) {
    const visitsThisMonth = (myCheckIns ?? []).filter(c => {
      const d = new Date(c.checkedInAt);
      return c.accessGranted && d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    }).length;
    const streak = calcStreak(myCheckIns ?? []);
    const memberSince = clientProfile?.createdAt
      ? new Date(clientProfile.createdAt).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })
      : null;

    return (
      <div className="animate-in space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-white">Mon espace</h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--text-2)' }}>{dateCapitalized}</p>
        </div>

        {/* Résumé paiement en attente : sans ça, un client qui vient de payer n'a aucune indication
            visible que sa demande est en cours de traitement — juste "aucun abonnement actif". */}
        {(pendingPayment || pendingClaim) && (
          <div
            className="flex items-center gap-3 px-4 py-3 rounded-xl cursor-pointer"
            style={{ background: 'rgba(251,191,36,0.08)', border: '1px solid rgba(251,191,36,0.25)' }}
            onClick={() => navigate('/payments/history')}
          >
            <Clock size={16} style={{ color: '#fbbf24', flexShrink: 0 }} />
            <p className="text-sm flex-1" style={{ color: '#fbbf24' }}>
              {pendingPayment ? (
                <>Paiement de <span className="font-bold">{pendingPayment.amountFcfa.toLocaleString('fr-FR')} FCFA</span>
                  {pendingPayment.planName ? <> pour <span className="font-bold">{pendingPayment.planName}</span></> : ''} en attente de confirmation par la salle</>
              ) : pendingClaim ? (
                <>Demande d'abonnement <span className="font-bold">{pendingClaim.planName}</span>
                  {(pendingClaim.declaredAmountFcfa ?? pendingClaim.effectivePriceFcfa) ? <> ({(pendingClaim.declaredAmountFcfa ?? pendingClaim.effectivePriceFcfa)!.toLocaleString('fr-FR')} FCFA)</> : ''} en attente de validation par la salle</>
              ) : null}
            </p>
            <span className="text-xs font-bold" style={{ color: '#fbbf24' }}>Voir →</span>
          </div>
        )}

        {clientProfile && (
          <div className="glass-card p-5">
            <div className="grid grid-cols-3 gap-4 text-center">
              <div>
                <div className="flex items-center justify-center gap-1.5">
                  <Flame size={16} style={{ color: streak > 0 ? '#fb923c' : 'var(--text-3)' }} />
                  <p className="kpi-num" style={{ fontSize: '24px' }}>{streak}</p>
                </div>
                <span className="label mt-1 block">Jour{streak > 1 ? 's' : ''} de suite</span>
              </div>
              <div>
                <div className="flex items-center justify-center gap-1.5">
                  <CalendarCheck size={16} style={{ color: '#4ade80' }} />
                  <p className="kpi-num" style={{ fontSize: '24px' }}>{visitsThisMonth}</p>
                </div>
                <span className="label mt-1 block">Visites ce mois</span>
              </div>
              <div>
                <p className="font-bold text-white capitalize" style={{ fontSize: '15px', marginTop: '5px' }}>{memberSince ?? '—'}</p>
                <span className="label mt-1 block">Membre depuis</span>
              </div>
            </div>
          </div>
        )}
        {clientSub ? (
          <div className="glass-card p-6" style={{
            borderColor: clientSub.remainingDays !== -1 && clientSub.remainingDays <= 3 ? 'rgba(248,113,113,0.3)' : undefined,
            borderWidth: clientSub.remainingDays !== -1 && clientSub.remainingDays <= 3 ? '2px' : undefined,
          }}>
            <div className="flex items-start justify-between mb-4">
              <div>
                <p className="text-lg font-bold text-white">{clientSub.planName}</p>
                <p className="text-sm mt-0.5" style={{ color: 'var(--text-2)' }}>Abonnement actuel</p>
              </div>
              <Badge variant={statusVariant(clientSub.status)}>{clientSub.status}</Badge>
            </div>
            {clientSub.remainingDays !== -1 && clientSub.remainingDays <= 3 && (
              <div className="mb-4 px-3 py-2 rounded-lg flex items-center gap-2" style={{ background: 'rgba(248,113,113,0.1)', border: '1px solid rgba(248,113,113,0.3)' }}>
                <AlertTriangle size={14} style={{ color: '#f87171', flexShrink: 0 }} />
                <span className="text-xs" style={{ color: '#f87171', fontWeight: 500 }}>
                  Expire dans {clientSub.remainingDays} jour{clientSub.remainingDays > 1 ? 's' : ''} !
                </span>
              </div>
            )}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <span className="label">Jours restants</span>
                <p className="kpi-num mt-1" style={{ fontSize: '40px', color: clientSub.remainingDays !== -1 && clientSub.remainingDays <= 3 ? '#f87171' : '#4ade80' }}>
                  {clientSub.remainingDays === -1 ? '∞' : clientSub.remainingDays}
                </p>
              </div>
              <div>
                <span className="label">Séances</span>
                <p className="kpi-num mt-1" style={{ fontSize: '40px' }}>
                  {clientSub.sessionsUsed}
                  {clientSub.sessionsLimit ? <span className="text-xl font-normal text-white/40"> /{clientSub.sessionsLimit}</span> : ''}
                </p>
              </div>
            </div>
            {clientSub.sessionsLimit && (
              <div className="mt-4">
                <div className="flex justify-between mb-2">
                  <span className="text-xs font-semibold" style={{ color: 'var(--text-2)' }}>Progression</span>
                  <span className="text-xs" style={{ color: 'var(--text-3)' }}>{Math.round((clientSub.sessionsUsed / clientSub.sessionsLimit) * 100)}%</span>
                </div>
                <div className="w-full h-2 rounded-full" style={{ background: 'rgba(var(--ink-rgb),0.1)' }}>
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${Math.min((clientSub.sessionsUsed / clientSub.sessionsLimit) * 100, 100)}%`,
                      background: clientSub.sessionsUsed >= clientSub.sessionsLimit ? '#f87171' : '#4ade80',
                    }}
                  />
                </div>
              </div>
            )}
            {clientSub.endDate && (
              <p className="mt-4 text-xs" style={{ color: 'var(--text-2)' }}>
                Expire le {new Date(clientSub.endDate).toLocaleDateString('fr-FR')}
              </p>
            )}
          </div>
        ) : (
          <EmptyState
            icon={<CreditCard size={24} />}
            title="Aucun abonnement actif"
            description="Contactez votre salle pour souscrire à un abonnement."
          />
        )}
      </div>
    );
  }

  // ─── KPIs ─────────────────────────────────────────────────────────────────
  const kpis = [
    { icon: <Users size={20} />, label: 'Clients actifs', value: loadingClients ? '...' : (clientsData?.activeClients ?? 0), iconBg: 'rgba(34,211,238,0.12)', iconColor: '#22d3ee', loading: loadingClients },
    { icon: <CreditCard size={20} />, label: 'Abonnements actifs', value: loadingSubs ? '...' : (activeSubs?.length ?? 0), iconBg: 'rgba(167,139,250,0.12)', iconColor: '#a78bfa', loading: loadingSubs },
    { icon: <QrCode size={20} />, label: "Entrées aujourd'hui", value: loadingCheckins ? '...' : (todayCheckins?.length ?? 0), iconBg: 'rgba(74,222,128,0.12)', iconColor: '#4ade80', loading: loadingCheckins },
    // Revenu global de la salle : réservé au propriétaire, pas au staff.
    ...(isGymOwnerOnly ? [{ icon: <TrendingUp size={20} />, label: 'Revenus du mois', value: loadingPayments ? '...' : `${monthlyRevenue.toLocaleString('fr-FR')} F`, iconBg: 'rgba(251,146,60,0.12)', iconColor: '#fb923c', loading: loadingPayments }] : []),
  ];

  const quickActions = [
    { icon: <UserPlus size={22} />, label: 'Nouveau client', desc: 'Ajouter un membre', color: '#22d3ee', bg: 'rgba(34,211,238,0.1)', to: '/clients/new' },
    { icon: <Scan size={22} />, label: 'Scanner QR', desc: "Contrôle d'accès", color: '#4ade80', bg: 'rgba(74,222,128,0.1)', to: '/checkin' },
    { icon: <BarChart3 size={22} />, label: 'Abonnements', desc: 'Gérer les plans', color: '#a78bfa', bg: 'rgba(167,139,250,0.1)', to: '/subscriptions' },
    { icon: <DollarSign size={22} />, label: 'Paiements', desc: 'Voir les revenus', color: '#fb923c', bg: 'rgba(251,146,60,0.1)', to: '/payments/history' },
  ];

  return (
    <div className="animate-in space-y-6 pb-20 md:pb-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Dashboard</h1>
          <p className="mt-1 text-sm font-medium" style={{ color: 'var(--text-2)' }}>{dateCapitalized}</p>
        </div>
        <Button size="sm" onClick={() => navigate('/checkin')} icon={<QrCode size={14} />}>
          Scan QR
        </Button>
      </div>

      {/* Onboarding : salle sans clients */}
      {!loadingClients && (clientsData?.activeClients ?? 0) === 0 && (
        <div className="rounded-2xl p-6 border-2 border-dashed"
          style={{ borderColor: 'rgba(99,102,241,0.3)', background: 'rgba(99,102,241,0.05)' }}>
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0"
              style={{ background: 'rgba(99,102,241,0.15)' }}>
              <Users size={22} style={{ color: '#6366f1' }} />
            </div>
            <div className="flex-1">
              <p className="font-bold text-white mb-1">Votre salle est prête ! 🎉</p>
              <p className="text-sm text-white/60 mb-4">Commencez par ajouter vos premiers clients pour débloquer toutes les fonctionnalités.</p>
              <div className="flex flex-wrap gap-2">
                <button onClick={() => navigate('/clients/new')}
                  className="px-4 py-2 rounded-xl text-sm font-semibold text-white transition-all"
                  style={{ background: '#6366f1' }}>
                  + Ajouter un client
                </button>
                <button onClick={() => navigate('/subscriptions')}
                  className="px-4 py-2 rounded-xl text-sm font-semibold transition-all"
                  style={{ background: 'rgba(255,255,255,0.08)', color: 'rgba(255,255,255,0.7)' }}>
                  Configurer les plans
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Alertes */}
      {((expiringSoon && expiringSoon.length > 0) || (pendingClaims && pendingClaims.length > 0)) && (
        <div className="space-y-2">
          {expiringSoon && expiringSoon.length > 0 && (
            <div
              className="flex items-center gap-3 px-4 py-3 rounded-xl cursor-pointer"
              style={{ background: 'rgba(251,146,60,0.08)', border: '1px solid rgba(251,146,60,0.2)' }}
              onClick={() => navigate('/subscriptions')}
            >
              <AlertTriangle size={16} style={{ color: '#fb923c', flexShrink: 0 }} />
              <p className="text-sm flex-1" style={{ color: '#fb923c' }}>
                <span className="font-bold">{expiringSoon.length} abonnement{expiringSoon.length > 1 ? 's' : ''}</span> expirent dans moins de 5 jours
              </p>
              <span className="text-xs font-bold" style={{ color: '#fb923c' }}>Voir →</span>
            </div>
          )}
          {pendingClaims && pendingClaims.length > 0 && (
            <div
              className="flex items-center gap-3 px-4 py-3 rounded-xl cursor-pointer"
              style={{ background: 'rgba(167,139,250,0.08)', border: '1px solid rgba(167,139,250,0.2)' }}
              onClick={() => navigate('/subscriptions?tab=pending')}
            >
              <Clock size={16} style={{ color: '#a78bfa', flexShrink: 0 }} />
              <p className="text-sm flex-1" style={{ color: '#a78bfa' }}>
                <span className="font-bold">{pendingClaims.length} paiement{pendingClaims.length > 1 ? 's' : ''}</span> en attente de validation
              </p>
              <span className="text-xs font-bold" style={{ color: '#a78bfa' }}>Valider →</span>
            </div>
          )}
        </div>
      )}

      {/* KPI grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((kpi, i) => (
          <div key={i} className="glass-card p-5 flex flex-col gap-3">
            <div className="flex items-start justify-between">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: kpi.iconBg, color: kpi.iconColor }}>
                {kpi.icon}
              </div>
            </div>
            <div>
              <span className="label">{kpi.label}</span>
              {kpi.loading ? (
                <div className="h-8 w-20 skeleton rounded-lg mt-1" />
              ) : (
                <p className="kpi-num mt-0.5" style={{ fontSize: '32px', letterSpacing: '-1.5px' }}>{kpi.value}</p>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Row 2: Activity + Check-ins */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Activity chart — vraies données */}
        <div className="lg:col-span-2 glass-card p-6">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h3 className="text-base font-bold text-white">Activité de la semaine</h3>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-3)' }}>Entrées par jour</p>
            </div>
            <span className="label">7 jours</span>
          </div>
          {weekActivity && weekActivity.length > 0
            ? <ActivityChart data={weekActivity} />
            : <div className="h-28 flex items-center justify-center text-xs" style={{ color: 'var(--text-3)' }}>Pas encore de données</div>
          }
        </div>

        {/* Recent check-ins with names */}
        <div className="glass-card overflow-hidden">
          <div className="px-5 py-4 flex items-center justify-between" style={{ borderBottom: '1px solid rgba(var(--ink-rgb),0.06)' }}>
            <div className="flex items-center gap-2">
              <QrCode size={15} style={{ color: 'var(--text-2)' }} />
              <h3 className="text-sm font-bold text-white">Check-ins récents</h3>
            </div>
            <span className="text-xs font-bold px-2 py-0.5 rounded-full" style={{ background: 'rgba(34,211,238,0.1)', color: '#22d3ee' }}>
              {todayCheckins?.length ?? 0}
            </span>
          </div>
          <div className="divide-y" style={{ borderColor: 'rgba(var(--ink-rgb),0.05)' }}>
            {(todayCheckins ?? []).slice(0, 6).map(c => (
              <div key={c.id} className="flex items-center gap-3 px-5 py-3">
                <div className="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0"
                  style={{ background: c.accessGranted ? 'rgba(74,222,128,0.12)' : 'rgba(248,113,113,0.12)' }}>
                  {c.accessGranted
                    ? <CheckCircle2 size={13} style={{ color: '#4ade80' }} />
                    : <XCircle size={13} style={{ color: '#f87171' }} />}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold text-white truncate">
                    {c.clientName ?? `Client ${c.clientId.slice(0, 6)}`}
                  </p>
                  <p className="text-[10px]" style={{ color: 'var(--text-3)' }}>
                    {new Date(c.checkedInAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
                    {c.processedByName && ` · ${c.processedByName}`}
                  </p>
                </div>
              </div>
            ))}
            {!loadingCheckins && (!todayCheckins || todayCheckins.length === 0) && (
              <EmptyState icon={<QrCode size={18} />} title="Aucune entrée" />
            )}
          </div>
        </div>
      </div>

      {/* Row 3: Heures de pointe + Clients récents */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Peak hours */}
        <div className="glass-card p-6">
          <div className="flex items-center gap-2 mb-4">
            <Clock size={15} style={{ color: 'var(--text-2)' }} />
            <h3 className="text-sm font-bold text-white">Heures de pointe</h3>
            <span className="label ml-auto">30 jours</span>
          </div>
          {peakHours && peakHours.some(d => d.count > 0)
            ? <PeakHoursChart data={peakHours} />
            : <div className="h-16 flex items-center text-xs" style={{ color: 'var(--text-3)' }}>Pas encore de données</div>
          }
        </div>

        {/* Clients récents */}
        <div className="glass-card overflow-hidden">
          <div className="px-5 py-4 flex items-center justify-between" style={{ borderBottom: '1px solid rgba(var(--ink-rgb),0.06)' }}>
            <div className="flex items-center gap-2">
              <Users size={15} style={{ color: 'var(--text-2)' }} />
              <h3 className="text-sm font-bold text-white">Clients récents</h3>
            </div>
            <Button variant="ghost" size="sm" onClick={() => navigate('/clients')}>Voir tout</Button>
          </div>
          <div>
            {(clientsList ?? []).slice(0, 5).map(c => {
              const name = c.fullName ?? `${c.firstName} ${c.lastName}`;
              return (
                <div
                  key={c.id}
                  className="flex items-center gap-3 px-5 py-3 cursor-pointer transition-colors"
                  style={{ borderBottom: '1px solid rgba(var(--ink-rgb),0.04)' }}
                  onClick={() => navigate(`/clients/${c.id}`)}
                  onMouseEnter={e => { (e.currentTarget as HTMLDivElement).style.background = 'rgba(var(--ink-rgb),0.03)'; }}
                  onMouseLeave={e => { (e.currentTarget as HTMLDivElement).style.background = 'transparent'; }}
                >
                  <Avatar name={name} size="sm" src={resolveLogoUrl(c.photoUrl)} />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-white truncate">{name}</p>
                    <div className="flex items-center gap-2 mt-0.5">
                      <p className="text-xs truncate min-w-0" style={{ color: 'var(--text-3)' }}>{c.phone}</p>
                      <Badge variant={statusVariant(c.status)} className="flex-shrink-0">{c.status}</Badge>
                    </div>
                  </div>
                </div>
              );
            })}
            {(!clientsList || clientsList.length === 0) && (
              <EmptyState icon={<Users size={20} />} title="Aucun client" />
            )}
          </div>
        </div>
      </div>

      {/* Row 4: Analytique */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Tendance de revenu : donnée financière globale, réservée au propriétaire */}
        {isGymOwnerOnly && (
          <div className="lg:col-span-2 glass-card p-6">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h3 className="text-base font-bold text-white">Tendance de revenu</h3>
                <p className="text-xs mt-0.5" style={{ color: 'var(--text-3)' }}>Paiements complétés par mois</p>
              </div>
              <span className="label">6 mois</span>
            </div>
            {revenueTrend && revenueTrend.length > 0
              ? <RevenueChart data={revenueTrend} />
              : <div className="h-28 flex items-center justify-center text-xs" style={{ color: 'var(--text-3)' }}>Pas encore de données</div>
            }
          </div>
        )}

        {/* Popularité des plans + churn */}
        <div className={`glass-card p-6 flex flex-col gap-5 ${isGymOwnerOnly ? '' : 'lg:col-span-3'}`}>
          <div>
            <h3 className="text-sm font-bold text-white mb-3">Popularité des plans</h3>
            <div className="space-y-2.5">
              {(planPopularity ?? []).slice(0, 4).map(p => {
                const maxCount = Math.max(...(planPopularity ?? []).map(x => x.activeCount), 1);
                return (
                  <div key={p.planId}>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-semibold text-white truncate">{p.planName}</span>
                      <span style={{ color: 'var(--text-3)' }}>{p.activeCount}</span>
                    </div>
                    <div className="h-1.5 rounded-full" style={{ background: 'rgba(var(--ink-rgb),0.06)' }}>
                      <div
                        className="h-1.5 rounded-full"
                        style={{ width: `${(p.activeCount / maxCount) * 100}%`, background: '#a78bfa' }}
                      />
                    </div>
                  </div>
                );
              })}
              {(!planPopularity || planPopularity.length === 0) && (
                <p className="text-xs" style={{ color: 'var(--text-3)' }}>Pas encore de données</p>
              )}
            </div>
          </div>

          {churnStats && (
            <div style={{ borderTop: '1px solid rgba(var(--ink-rgb),0.06)', paddingTop: '14px' }}>
              <h3 className="text-sm font-bold text-white mb-2">Résiliation ce mois</h3>
              <p className="kpi-num" style={{ fontSize: '28px' }}>
                {churnStats.activeBaseline > 0
                  ? `${(((churnStats.expiredCount + churnStats.cancelledCount) / churnStats.activeBaseline) * 100).toFixed(1)}%`
                  : '—'}
              </p>
              <p className="text-xs mt-1" style={{ color: 'var(--text-3)' }}>
                {churnStats.expiredCount} expiré{churnStats.expiredCount > 1 ? 's' : ''}, {churnStats.cancelledCount} résilié{churnStats.cancelledCount > 1 ? 's' : ''}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Row 5: Actions rapides */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {quickActions.map((action, i) => (
          <div key={i} className="glass-card glass-card-hover p-5 cursor-pointer" onClick={() => navigate(action.to)}>
            <div className="w-11 h-11 rounded-xl flex items-center justify-center mb-3" style={{ background: action.bg, color: action.color }}>
              {action.icon}
            </div>
            <p className="text-sm font-bold text-white">{action.label}</p>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-3)' }}>{action.desc}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
