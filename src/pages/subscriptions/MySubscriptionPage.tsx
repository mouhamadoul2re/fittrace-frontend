import { useState, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Clock, CheckCircle2, AlertCircle,
  Building2, MapPin, Clock3, QrCode,
  Dumbbell, RefreshCw, Zap, ArrowRight, ArrowUpCircle, ArrowDownCircle,
  XCircle, LogOut, Calendar, Activity, Settings2, Wallet, ChevronRight,
  Flame, CalendarCheck, DollarSign, Receipt, PauseCircle, Ban, User,
} from 'lucide-react';
import { useAuthStore } from '../../store/auth.store';
import { Spinner } from '../../components/ui/Spinner';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import SearchGymModal from '../../components/SearchGymModal';
import PaymentModal from '../../components/PaymentModal';
import api from '../../lib/api';
import type { Client, Subscription, SubscriptionPlan, Tenant, DowngradePreview, CheckIn, Payment } from '../../types';

/* ─── Action de gestion en attente de confirmation ─────────── */
type ConfirmAction =
  | { type: 'cancel' }
  | { type: 'leave' }
  | { type: 'downgrade'; plan: SubscriptionPlan };

/** Plan ciblé par un paiement (souscription, renouvellement ou upgrade) — porté par PaymentModal au niveau page. */
type PaymentTarget = { plan: SubscriptionPlan; kind: 'subscribe' | 'renew' | 'upgrade'; quantity?: number };

function confirmTitle(action: ConfirmAction | null): string | undefined {
  if (!action) return undefined;
  switch (action.type) {
    case 'cancel': return 'Résilier mon abonnement';
    case 'leave': return 'Quitter cette salle';
    case 'downgrade': return `Changer de plan — ${action.plan.name}`;
  }
}

function ActionError({ message }: { message: string }) {
  return (
    <p className="text-xs text-[#f87171] bg-[rgba(239,68,68,0.08)] border border-[rgba(239,68,68,0.2)] rounded-lg px-3 py-2">
      {message}
    </p>
  );
}

/* ─── Plan card premium (thème sombre cohérent avec le reste de l'app) ────────────────────────────────────── */
function PlanCard({ plan, accent, currentSub, pendingPlanId, clientId, onAction, onRequestPayment }: {
  plan: SubscriptionPlan;
  accent: string;
  currentSub?: Subscription;
  pendingPlanId?: string;
  clientId: string;
  onAction: (action: ConfirmAction) => void;
  onRequestPayment: (target: PaymentTarget) => void;
}) {
  const isCurrentPlan = currentSub?.planId === plan.id;
  const currentPrice = currentSub?.planPriceFcfa ?? 0;
  const isThisPlanPending = pendingPlanId === plan.id;
  const blockedByOtherPending = !!pendingPlanId && !isThisPlanPending;
  const perSession = plan.pricingMode === 'PER_SESSION';

  // Quantité de séances choisie (plans à la séance uniquement).
  const [qty, setQty] = useState(1);
  const total = perSession ? plan.priceFcfa * qty : plan.priceFcfa;

  // Un plan à la séance est toujours un achat "à la carte" (jamais renouvellement/upgrade/downgrade,
  // dont la logique repose sur une comparaison de prix qui n'a pas de sens pour un prix unitaire).
  let kind: 'subscribe' | 'renew' | 'upgrade' | 'downgrade' = 'subscribe';
  if (currentSub && !perSession) {
    kind = isCurrentPlan ? 'renew' : plan.priceFcfa < currentPrice ? 'downgrade' : 'upgrade';
  }

  const ctaColor = kind === 'upgrade' ? '#4ade80' : kind === 'downgrade' ? '#fb923c' : accent;
  const ctaConfig = {
    subscribe: {
      label: perSession
        ? `Acheter · ${total.toLocaleString('fr-FR')} FCFA`
        : `Souscrire · ${plan.priceFcfa.toLocaleString('fr-FR')} FCFA`,
      icon: <Zap size={14} />,
    },
    renew: { label: `Renouveler · ${plan.priceFcfa.toLocaleString('fr-FR')} FCFA`, icon: <RefreshCw size={14} /> },
    upgrade: { label: 'Passer à ce plan', icon: <ArrowUpCircle size={14} /> },
    downgrade: { label: 'Passer à ce plan', icon: <ArrowDownCircle size={14} /> },
  }[kind];

  function handleClick() {
    if (kind === 'downgrade') onAction({ type: kind, plan });
    else onRequestPayment({ plan, kind: kind as 'subscribe' | 'renew' | 'upgrade', quantity: perSession ? qty : undefined });
  }

  return (
      <div
        className={`glass-card overflow-hidden transition-all duration-200 hover:-translate-y-1 h-full flex flex-col ${isCurrentPlan ? '' : 'glass-card-hover'}`}
        style={isCurrentPlan ? { borderColor: 'rgba(74,222,128,0.35)', boxShadow: '0 0 0 1px rgba(74,222,128,0.12), 0 8px 32px rgba(0,0,0,0.5)' } : undefined}
      >
        {/* Bandeau à la couleur de la salle */}
        <div className="px-5 pt-5 pb-4 flex items-start justify-between gap-4"
          style={{ background: isCurrentPlan ? 'rgba(74,222,128,0.08)' : `${accent}14`, borderBottom: '1px solid rgba(var(--ink-rgb),0.06)' }}>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <p className="font-black text-base leading-tight" style={{ color: 'var(--text)' }}>{plan.name}</p>
              {isCurrentPlan && (
                <span className="text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full"
                  style={{ background: '#16a34a', color: 'white' }}>
                  Plan actuel
                </span>
              )}
            </div>
            {plan.description && (
              <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--text-2)' }}>{plan.description}</p>
            )}
          </div>
          <div className="text-right flex-shrink-0 pt-0.5">
            <p className="text-2xl font-black leading-none" style={{ color: accent }}>
              {plan.priceFcfa.toLocaleString('fr-FR')}
            </p>
            <p className="text-[10px] font-bold uppercase tracking-widest mt-0.5" style={{ color: 'var(--text-3)' }}>
              FCFA{perSession ? ' / séance' : ''}
            </p>
          </div>
        </div>

        <div className="px-5 pt-4 flex-1">
          <div className="flex flex-wrap gap-2">
            {perSession ? (
              <span className="flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full"
                style={{ background: `${accent}1f`, color: accent }}>
                <QrCode size={10} /> À la séance
              </span>
            ) : (
              <span className="flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full"
                style={{ background: `${accent}1f`, color: accent }}>
                <Clock size={10} /> {plan.durationDays} jours
              </span>
            )}
            {!perSession && plan.maxSessions && (
              <span className="flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full"
                style={{ background: 'rgba(var(--ink-rgb),0.06)', color: 'var(--text-2)' }}>
                <QrCode size={10} /> {plan.maxSessions} séances
              </span>
            )}
            {plan.accessHours && (
              <span className="flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full"
                style={{ background: 'rgba(var(--ink-rgb),0.06)', color: 'var(--text-2)' }}>
                <Clock3 size={10} /> {plan.accessHours}
              </span>
            )}
          </div>

          {/* Avantages */}
          {plan.benefits && plan.benefits.length > 0 && (
            <div className="pt-4 space-y-1.5">
              {plan.benefits.map((b, i) => (
                <div key={i} className="flex items-center gap-2 text-xs" style={{ color: 'var(--text-2)' }}>
                  <CheckCircle2 size={11} style={{ color: accent, flexShrink: 0 }} />
                  {b}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Sélecteur de quantité (plans à la séance) */}
        {perSession && (
          <div className="px-5 pt-4">
            <div className="flex items-center justify-between rounded-2xl px-3 py-2.5"
              style={{ background: 'rgba(var(--ink-rgb),0.04)', border: '1px solid rgba(var(--ink-rgb),0.08)' }}>
              <span className="text-xs font-bold" style={{ color: 'var(--text-2)' }}>Nombre de séances</span>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setQty(q => Math.max(1, q - 1))}
                  disabled={qty <= 1}
                  className="w-7 h-7 rounded-lg flex items-center justify-center text-base font-black disabled:opacity-30 transition-all"
                  style={{ background: 'rgba(var(--ink-rgb),0.06)', color: 'var(--text)' }}
                >−</button>
                <span className="text-sm font-black w-7 text-center" style={{ color: 'var(--text)' }}>{qty}</span>
                <button
                  type="button"
                  onClick={() => setQty(q => Math.min(365, q + 1))}
                  className="w-7 h-7 rounded-lg flex items-center justify-center text-base font-black transition-all"
                  style={{ background: `${accent}22`, color: accent }}
                >+</button>
              </div>
            </div>
            <div className="flex items-center justify-between mt-2 px-1">
              <span className="text-[11px]" style={{ color: 'var(--text-3)' }}>
                {plan.priceFcfa.toLocaleString('fr-FR')} × {qty}
              </span>
              <span className="text-sm font-black" style={{ color: accent }}>
                {total.toLocaleString('fr-FR')} FCFA
              </span>
            </div>
          </div>
        )}

        {/* CTA unique */}
        <div className="px-5 pb-5 pt-4">
          <button
            onClick={handleClick}
            disabled={isThisPlanPending || blockedByOtherPending || !clientId}
            className="w-full py-3 text-sm font-bold rounded-2xl flex items-center justify-center gap-2 transition-all duration-150 disabled:cursor-not-allowed disabled:opacity-50"
            style={{ background: ctaColor, color: '#030407', border: 'none', boxShadow: `0 10px 24px -8px ${ctaColor}80` }}
            onMouseEnter={e => { if (!isThisPlanPending && !blockedByOtherPending) e.currentTarget.style.filter = 'brightness(1.08)'; }}
            onMouseLeave={e => { e.currentTarget.style.filter = 'none'; }}
          >
            {isThisPlanPending ? (
              <>Demande en cours</>
            ) : blockedByOtherPending ? (
              <>Indisponible pour l'instant</>
            ) : (
              <>{ctaConfig.icon}{ctaConfig.label}<ArrowRight size={14} /></>
            )}
          </button>
        </div>
      </div>
  );
}

/* ─── Ligne d'historique ────────────────────────────────────── */
const HISTORY_STATUS: Record<string, { label: string; color: string; bg: string; icon: React.ReactNode }> = {
  ACTIVE:             { label: 'Actif',       color: '#4ade80', bg: 'rgba(74,222,128,0.12)', icon: <CheckCircle2 size={15} /> },
  PENDING:            { label: 'En attente',  color: '#fbbf24', bg: 'rgba(251,191,36,0.12)', icon: <Clock3 size={15} /> },
  PENDING_VALIDATION: { label: 'En attente',  color: '#60a5fa', bg: 'rgba(96,165,250,0.12)', icon: <Clock3 size={15} /> },
  EXPIRED:            { label: 'Expiré',      color: '#9ca3af', bg: 'rgba(156,163,175,0.12)', icon: <PauseCircle size={15} /> },
  CANCELLED:          { label: 'Résilié',     color: '#f87171', bg: 'rgba(248,113,113,0.12)', icon: <Ban size={15} /> },
  SUSPENDED:          { label: 'Suspendu',    color: '#fb923c', bg: 'rgba(251,146,60,0.12)', icon: <PauseCircle size={15} /> },
};

function HistoryRow({ sub, accent, isLast }: { sub: Subscription; accent: string; isLast: boolean }) {
  const meta = HISTORY_STATUS[sub.status] ?? { label: sub.status, color: 'var(--text-3)', bg: 'rgba(var(--ink-rgb),0.06)', icon: <Clock size={15} /> };
  const durationDays = sub.startDate && sub.endDate
    ? Math.max(1, Math.round((new Date(sub.endDate).getTime() - new Date(sub.startDate).getTime()) / 86_400_000))
    : null;

  return (
    <div className="flex gap-3.5 px-5 py-4" style={!isLast ? { borderBottom: '1px solid rgba(var(--ink-rgb),0.05)' } : undefined}>
      {/* Timeline : pastille + trait */}
      <div className="flex flex-col items-center flex-shrink-0">
        <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: meta.bg, color: meta.color }}>
          {meta.icon}
        </div>
        {!isLast && <div className="w-px flex-1 mt-1.5" style={{ background: 'rgba(var(--ink-rgb),0.08)', minHeight: '12px' }} />}
      </div>

      <div className="flex-1 min-w-0 pb-1">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-sm font-bold" style={{ color: 'var(--text)' }}>{sub.planName ?? 'Plan'}</p>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-3)' }}>
              {sub.startDate ? new Date(sub.startDate).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'}
              {sub.endDate ? ` → ${new Date(sub.endDate).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' })}` : ''}
            </p>
          </div>
          <span className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide px-2.5 py-1 rounded-full flex-shrink-0"
            style={{ background: meta.bg, color: meta.color }}>
            {meta.label}
          </span>
        </div>

        <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2.5">
          {sub.planPriceFcfa != null && (
            <span className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: accent }}>
              <DollarSign size={11} /> {sub.planPriceFcfa.toLocaleString('fr-FR')} FCFA
            </span>
          )}
          {durationDays != null && (
            <span className="flex items-center gap-1.5 text-xs" style={{ color: 'var(--text-3)' }}>
              <Clock size={11} /> {durationDays} jours
            </span>
          )}
          {sub.sessionsLimit != null && (
            <span className="flex items-center gap-1.5 text-xs" style={{ color: 'var(--text-3)' }}>
              <QrCode size={11} /> {sub.sessionsUsed}/{sub.sessionsLimit} séances
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

/* ─── Page principale ──────────────────────────────────────── */
export default function MySubscriptionPage() {
  const { user, refreshSession } = useAuthStore();
  const qc = useQueryClient();
  const tenantId = user?.tenantId ?? '';
  const [showSearch, setShowSearch] = useState(false);
  const [confirmAction, setConfirmAction] = useState<ConfirmAction | null>(null);
  const [paymentTarget, setPaymentTarget] = useState<PaymentTarget | null>(null);
  const [actionError, setActionError] = useState('');
  const [activeTab, setActiveTab] = useState<'overview' | 'plans' | 'history'>('overview');
  const [searchParams, setSearchParams] = useSearchParams();

  /* Profil client — résout le vrai clientId (client-service ID ≠ auth user ID) */
  const { data: clientProfile, isError: clientProfileError, isFetched: clientProfileFetched } = useQuery<Client>({
    queryKey: ['my-client-profile', user?.id, tenantId],
    queryFn: () =>
      api.get<Client>(`/clients/api/v1/clients/by-user?userId=${user?.id}&tenantId=${tenantId}`)
        .then(r => r.data),
    enabled: !!user?.id && !!tenantId,
    retry: false,
  });

  const clientId = clientProfile?.id ?? '';

  /* Compte utilisateur rattaché à la salle (tenantId présent) mais sans fiche client correspondante —
     arrive si la création de la fiche a échoué silencieusement lors du rattachement. Sans ça, les boutons
     de paiement restaient cliquables avec un clientId vide et le backend renvoyait une erreur incompréhensible
     ("clientId: ne doit pas être nul") au moment de payer plutôt qu'un message actionnable ici. */
  const repairClientMutation = useMutation({
    mutationFn: () =>
      api.post('/clients/api/v1/clients', {
        userId: user!.id,
        tenantId,
        firstName: user?.firstName ?? '',
        lastName: user?.lastName ?? '',
        phone: user?.phone,
        email: user?.email,
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['my-client-profile'] }),
  });

  const cancelJoinMutation = useMutation({
    mutationFn: () => api.patch(`/clients/api/v1/clients/${clientProfile!.id}/join/cancel?tenantId=${tenantId}`),
    onSuccess: async () => {
      qc.invalidateQueries({ queryKey: ['my-client-profile'] });
      await refreshSession();
    },
  });

  function invalidate() {
    qc.invalidateQueries({ queryKey: ['client-sub'] });
    qc.invalidateQueries({ queryKey: ['sub-history'] });
  }

  function closeConfirm() {
    setConfirmAction(null);
    setActionError('');
  }

  /* Infos salle */
  const { data: gym, isError: gymNotFound, isFetched: gymFetched } = useQuery<Tenant>({
    queryKey: ['tenant', tenantId],
    queryFn: () => api.get<Tenant>(`/tenants/api/v1/tenants/${tenantId}`).then(r => r.data),
    enabled: !!tenantId,
    retry: false,
  });

  /* Abonnement actif */
  const { data: sub, isLoading: loadingSub, isFetched: subFetched } = useQuery<Subscription>({
    queryKey: ['client-sub', clientId, tenantId],
    queryFn: () =>
      api.get<Subscription>(`/subscriptions/api/v1/clients/${clientId}/subscriptions/active?tenantId=${tenantId}`)
        .then(r => r.data),
    enabled: !!clientId && !!tenantId,
    // staleTime court : sessionsUsed change à chaque badge du client à l'entrée, on veut
    // une donnée fraîche dès qu'il revient sur la page plutôt que le cache global de 30s.
    staleTime: 0,
    retry: false,
  });

  /* Plans disponibles */
  const { data: plans = [] } = useQuery<SubscriptionPlan[]>({
    queryKey: ['plans', tenantId],
    queryFn: () =>
      api.get<SubscriptionPlan[]>(`/subscriptions/api/v1/tenants/${tenantId}/plans/active`)
        .then(r => r.data),
    enabled: !!tenantId,
  });

  /* Historique abonnements */
  const { data: history = [] } = useQuery<Subscription[]>({
    queryKey: ['sub-history', clientId, tenantId],
    queryFn: () =>
      api.get<Subscription[]>(`/subscriptions/api/v1/clients/${clientId}/subscriptions?tenantId=${tenantId}`)
        .then(r => r.data),
    enabled: !!clientId && !!tenantId,
    retry: false,
  });

  /* Historique check-ins (séries, visites) */
  const { data: myCheckIns = [] } = useQuery<CheckIn[]>({
    queryKey: ['my-checkins-stats', clientId, tenantId],
    queryFn: () =>
      api.get<CheckIn[]>(`/checkins/api/v1/checkins/clients/${clientId}?tenantId=${tenantId}`)
        .then(r => r.data),
    enabled: !!clientId && !!tenantId,
    staleTime: 0,
  });

  /* Historique paiements (total dépensé + détail par abonnement) */
  const { data: myPayments = [] } = useQuery<Payment[]>({
    queryKey: ['my-payments-stats', clientId],
    queryFn: () =>
      api.get<Payment[]>(`/payments/api/v1/payments/client/${clientId}`)
        .then(r => r.data),
    enabled: !!clientId,
  });

  /* Détails complets du plan en cours */
  const currentPlan = plans.find(p => p.id === sub?.planId);

  /* Demande en attente de validation propriétaire : nouvelle souscription, renouvellement, upgrade ou downgrade. */
  const pendingValidationSub = history.find(s => s.status === 'PENDING_VALIDATION');
  const pendingValidationPlan = plans.find(p => p.id === pendingValidationSub?.planId);
  const hasPendingRequest = !!pendingValidationSub;

  /* Paiement initié mais pas encore confirmé reçu par la salle (étape avant même la demande de
   * validation ci-dessus) : sans ce blocage, le client peut relancer un nouveau paiement pour le
   * même plan (ou un autre) pendant que le précédent attend encore une confirmation manuelle. */
  const pendingPayment = myPayments.find(p => p.status === 'PENDING');
  const pendingPaymentPlan = plans.find(p => p.id === pendingPayment?.planId);
  const hasPendingPayment = !hasPendingRequest && !!pendingPayment;
  const pendingPlanId = pendingValidationSub?.planId ?? pendingPayment?.planId;

  /* Montant à afficher dans les résumés "en attente" — déclaré (paiement manuel), sinon prix
     convenu, sinon prix catalogue du plan (fallback si le plan n'a pas encore été résolu). */
  const pendingValidationAmount = pendingValidationSub?.declaredAmountFcfa
    ?? pendingValidationSub?.effectivePriceFcfa ?? pendingValidationPlan?.priceFcfa;
  const pendingPaymentAmount = pendingPayment?.amountFcfa;

  /* Par défaut, amène directement sur "Changer de plan" si le client n'a encore rien à gérer. */
  useEffect(() => {
    if (clientId && subFetched && !sub && !pendingValidationSub && !pendingPayment) {
      setActiveTab('plans');
    }
  }, [clientId, subFetched]); // eslint-disable-line react-hooks/exhaustive-deps

  /* Statistiques client : série de visites, dépenses, historique */
  const now = new Date();
  const grantedCheckIns = myCheckIns.filter(c => c.accessGranted);
  const visitsThisMonth = grantedCheckIns.filter(c => {
    const d = new Date(c.checkedInAt);
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  }).length;
  const totalVisits = grantedCheckIns.length;
  const visitStreak = (() => {
    const days = new Set(grantedCheckIns.map(c => c.checkedInAt.slice(0, 10)));
    const cursor = new Date();
    if (!days.has(cursor.toISOString().slice(0, 10))) cursor.setDate(cursor.getDate() - 1);
    let streak = 0;
    while (days.has(cursor.toISOString().slice(0, 10))) {
      streak++;
      cursor.setDate(cursor.getDate() - 1);
    }
    return streak;
  })();
  const totalSpent = myPayments
    .filter(p => p.status === 'COMPLETED')
    .reduce((sum, p) => sum + p.amountFcfa, 0);
  const totalSubscriptions = history.filter(s => s.status !== 'PENDING' && s.status !== 'PENDING_VALIDATION').length;
  const memberSince = clientProfile?.createdAt
    ? new Date(clientProfile.createdAt).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })
    : null;

  /* Lien de renouvellement 1-clic (depuis SMS/email de rappel) : ouvre directement le paiement de renouvellement */
  useEffect(() => {
    const renewId = searchParams.get('renew');
    if (renewId && sub && renewId === sub.id && currentPlan) {
      setPaymentTarget({ plan: currentPlan, kind: 'renew' });
      setSearchParams(prev => { prev.delete('renew'); return prev; }, { replace: true });
    }
  }, [searchParams, sub, currentPlan, setSearchParams]);

  /* Progression (calculée côté front — le backend ne renvoie pas totalDays) */
  const totalDays = sub?.startDate && sub?.endDate
    ? Math.max(1, Math.round((new Date(sub.endDate).getTime() - new Date(sub.startDate).getTime()) / 86_400_000))
    : currentPlan?.durationDays ?? 0;
  const progressPct = totalDays > 0
    ? Math.max(0, Math.min(100, ((sub?.remainingDays ?? 0) / totalDays) * 100))
    : 0;

  /* Tarif journalier */
  const dailyRate = currentPlan && currentPlan.durationDays > 0
    ? Math.round((sub?.planPriceFcfa ?? currentPlan.priceFcfa) / currentPlan.durationDays)
    : null;

  /* Séances */
  const sessionsPct = sub?.sessionsLimit
    ? Math.max(0, Math.min(100, (sub.sessionsUsed / sub.sessionsLimit) * 100))
    : null;

  /* ── Mutations de gestion de l'abonnement ── */
  const cancelMutation = useMutation({
    mutationFn: () => api.post(`/subscriptions/api/v1/subscriptions/${sub!.id}/cancel`),
    onSuccess: () => { invalidate(); closeConfirm(); },
    onError: (err: any) => setActionError(err.response?.data?.message ?? "Erreur lors de la demande de résiliation."),
  });

  const autoRenewMutation = useMutation({
    mutationFn: (enabled: boolean) =>
      api.patch(`/subscriptions/api/v1/subscriptions/${sub!.id}/auto-renew?clientId=${clientId}&enabled=${enabled}`),
    onSuccess: () => invalidate(),
  });

  const leaveMutation = useMutation({
    mutationFn: () => api.patch(`/clients/api/v1/clients/${clientId}/leave?tenantId=${tenantId}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['my-client-profile'] });
      closeConfirm();
    },
    onError: (err: any) => setActionError(err.response?.data?.message ?? "Erreur lors de la demande de départ."),
  });

  const cancelLeaveMutation = useMutation({
    mutationFn: () => api.patch(`/clients/api/v1/clients/${clientId}/leave/cancel?tenantId=${tenantId}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['my-client-profile'] }),
  });

  const downgradeMutation = useMutation({
    mutationFn: (plan: SubscriptionPlan) =>
      api.post(`/subscriptions/api/v1/subscriptions/${sub!.id}/downgrade?newPlanId=${plan.id}`),
    onSuccess: () => { invalidate(); closeConfirm(); },
    onError: (err: any) => setActionError(err.response?.data?.message ?? "Erreur lors du changement de plan."),
  });

  /* Aperçu downgrade (remboursement éventuel des jours restants) */
  const downgradePlanId = confirmAction?.type === 'downgrade' ? confirmAction.plan.id : undefined;
  const { data: downgradePreview, isLoading: loadingDowngradePreview } = useQuery<DowngradePreview>({
    queryKey: ['downgrade-preview', sub?.id, downgradePlanId],
    queryFn: () =>
      api.get<DowngradePreview>(`/subscriptions/api/v1/subscriptions/${sub!.id}/downgrade-preview?newPlanId=${downgradePlanId}`)
        .then(r => r.data),
    enabled: !!sub && !!downgradePlanId,
  });

  /* ── Salle supprimée ── */
  if (tenantId && gymFetched && gymNotFound) {
    return (
      <div className="animate-in max-w-lg">
        {showSearch && <SearchGymModal onClose={() => setShowSearch(false)} />}
        <h1 className="text-2xl font-bold mb-2" style={{ color: 'var(--text)' }}>Mon espace</h1>
        <div className="glass-card rounded-[24px] p-8 text-center" style={{ borderColor: 'rgba(239,68,68,0.25)' }}>
          <div className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4"
            style={{ background: 'rgba(239,68,68,0.1)' }}>
            <Building2 size={28} style={{ color: '#f87171' }} />
          </div>
          <h2 className="text-base font-bold mb-2" style={{ color: 'var(--text)' }}>
            Votre salle a été supprimée
          </h2>
          <p className="text-sm mb-5" style={{ color: 'var(--text-2)' }}>
            La salle à laquelle vous étiez rattaché n'existe plus. Rejoignez une nouvelle salle pour continuer.
          </p>
          <button onClick={() => setShowSearch(true)} className="btn-primary px-6 py-2.5 text-sm">
            Rejoindre une nouvelle salle
          </button>
        </div>
      </div>
    );
  }

  /* ── Rattaché à la salle mais sans fiche client (paiement impossible sinon) ── */
  if (tenantId && !gymNotFound && clientProfileFetched && clientProfileError) {
    return (
      <div className="animate-in max-w-lg">
        <h1 className="text-2xl font-bold mb-2" style={{ color: 'var(--text)' }}>Mon espace</h1>
        <div className="glass-card rounded-[24px] p-8 text-center" style={{ borderColor: 'rgba(251,146,60,0.25)' }}>
          <div className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4"
            style={{ background: 'rgba(251,146,60,0.1)' }}>
            <User size={28} style={{ color: '#fb923c' }} />
          </div>
          <h2 className="text-base font-bold mb-2" style={{ color: 'var(--text)' }}>
            Profil client introuvable
          </h2>
          <p className="text-sm mb-5" style={{ color: 'var(--text-2)' }}>
            Votre compte est rattaché à {gym?.name ?? 'cette salle'} mais votre fiche client n'a pas pu être
            créée. C'est pour ça que la souscription ou le paiement échoue. Réessayez ci-dessous.
          </p>
          {repairClientMutation.isError && (
            <p className="text-xs mb-4" style={{ color: '#f87171' }}>
              La réparation a échoué. Contactez la salle ou le support si le problème persiste.
            </p>
          )}
          <button
            onClick={() => repairClientMutation.mutate()}
            disabled={repairClientMutation.isPending}
            className="btn-primary px-6 py-2.5 text-sm"
          >
            {repairClientMutation.isPending ? 'Réparation…' : 'Réparer mon profil'}
          </button>
        </div>
      </div>
    );
  }

  /* ── Adhésion en attente de validation par le propriétaire ── */
  if (tenantId && !gymNotFound && clientProfileFetched && clientProfile?.status === 'JOIN_REQUESTED') {
    return (
      <div className="animate-in max-w-lg">
        <h1 className="text-2xl font-bold mb-2" style={{ color: 'var(--text)' }}>Mon espace</h1>
        <div className="glass-card rounded-[24px] p-8 text-center" style={{ borderColor: 'rgba(251,146,60,0.25)' }}>
          <div className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4"
            style={{ background: 'rgba(251,146,60,0.1)' }}>
            <Clock3 size={28} style={{ color: '#fb923c' }} />
          </div>
          <h2 className="text-base font-bold mb-2" style={{ color: 'var(--text)' }}>
            Demande d'adhésion envoyée
          </h2>
          <p className="text-sm mb-5" style={{ color: 'var(--text-2)' }}>
            En attente de validation par {gym?.name ?? 'la salle'}. Vous serez averti dès qu'elle sera traitée.
          </p>
          {cancelJoinMutation.isError && (
            <p className="text-xs mb-4" style={{ color: '#f87171' }}>
              L'annulation a échoué. Réessayez ou contactez le support.
            </p>
          )}
          <button
            onClick={() => cancelJoinMutation.mutate()}
            disabled={cancelJoinMutation.isPending}
            className="btn-secondary px-6 py-2.5 text-sm"
          >
            {cancelJoinMutation.isPending ? 'Annulation…' : 'Annuler ma demande'}
          </button>
        </div>
      </div>
    );
  }

  /* ── Pas de salle ── */
  if (!tenantId) {
    return (
      <div className="animate-in max-w-lg">
        {showSearch && <SearchGymModal onClose={() => setShowSearch(false)} />}
        <h1 className="text-2xl font-bold mb-2" style={{ color: 'var(--text)' }}>Mon espace</h1>
        <p className="text-sm mb-6" style={{ color: 'var(--text-2)' }}>
          Rejoignez une salle pour accéder à vos abonnements.
        </p>
        <div className="glass-card rounded-[24px] p-8 text-center">
          <div className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4"
            style={{ background: 'rgba(34,211,238,0.1)' }}>
            <Building2 size={28} style={{ color: '#22d3ee' }} />
          </div>
          <h2 className="text-base font-bold mb-2" style={{ color: 'var(--text)' }}>
            Aucune salle rattachée
          </h2>
          <p className="text-sm mb-5" style={{ color: 'var(--text-2)' }}>
            Recherchez votre salle de sport et rejoignez-la pour voir les plans et votre abonnement.
          </p>
          <button onClick={() => setShowSearch(true)} className="btn-primary px-6 py-2.5 text-sm">
            Rejoindre une salle
          </button>
        </div>
      </div>
    );
  }

  const accent = gym?.primaryColor ?? '#22d3ee';
  const ringColor = progressPct > 30 ? accent : progressPct > 10 ? '#f59e0b' : '#ef4444';
  const ringRadius = 54;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - progressPct / 100);

  /* Chiffres clés du plan actif : tous teintés de la couleur de la salle, pour une lecture cohérente
     (plutôt qu'un arc-en-ciel de couleurs arbitraires sans rapport avec leur contenu). */
  const quickFacts = [
    { label: 'Début', value: sub?.startDate ? new Date(sub.startDate).toLocaleDateString('fr-FR', { day:'2-digit', month:'short' }) : '—' },
    { label: 'Expiration', value: sub?.endDate ? new Date(sub.endDate).toLocaleDateString('fr-FR', { day:'2-digit', month:'short' }) : '—' },
    { label: 'Tarif / jour', value: dailyRate != null ? `${dailyRate.toLocaleString('fr-FR')} FCFA` : '—' },
    { label: 'Durée totale', value: currentPlan ? `${currentPlan.durationDays} jours` : '—' },
  ];

  return (
    <div className="animate-in space-y-5 max-w-4xl">

      {/* ── Header sticky : nom de la salle en évidence ── */}
      {gym && (
        <div className="sticky top-0 z-50 px-5 sm:px-7 py-3 flex items-center gap-3 rounded-2xl backdrop-blur-md"
          style={{ background: `${accent}15`, border: `2px solid ${accent}50` }}>
          <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
            style={{ background: accent }}>
            <Dumbbell size={18} className="text-white" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold text-white/60 uppercase tracking-wide">Salle active</p>
            <p className="text-lg font-bold text-white truncate">{gym.name}</p>
          </div>
        </div>
      )}

      {/* ── Carte membre : salle + abonnement actif (héro fusionné) ── */}
      <div className="glass-card relative overflow-hidden rounded-[28px]">
        {/* Halos décoratifs à la couleur de la salle */}
        <div className="absolute -top-24 -right-16 w-72 h-72 rounded-full pointer-events-none"
          style={{ background: accent, opacity: 0.16, filter: 'blur(70px)' }} />
        <div className="absolute -bottom-20 -left-12 w-56 h-56 rounded-full pointer-events-none"
          style={{ background: accent, opacity: 0.10, filter: 'blur(60px)' }} />

        {gym && (
          <div className="relative z-10 px-5 sm:px-7 py-5 flex items-center gap-3"
            style={{ borderBottom: '1px solid rgba(var(--ink-rgb),0.07)' }}>
            <div className="w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0"
              style={{ background: `linear-gradient(135deg, ${accent}, ${accent}99)`, boxShadow: `0 6px 18px ${accent}50` }}>
              <Dumbbell size={22} className="text-white" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-extrabold text-lg truncate" style={{ color: 'var(--text)' }}>{gym.name}</p>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-0.5">
                {gym.openingHours && (
                  <p className="text-xs flex items-center gap-1" style={{ color: 'var(--text-3)' }}>
                    <Clock3 size={10} /> {gym.openingHours}
                  </p>
                )}
                {gym.address && (
                  <p className="text-xs flex items-center gap-1" style={{ color: 'var(--text-3)' }}>
                    <MapPin size={10} /> {gym.address}
                  </p>
                )}
              </div>
            </div>
            {sub && (
              <span className="text-[11px] font-bold uppercase tracking-wide px-2.5 py-1 rounded-full flex-shrink-0"
                style={{ background: 'rgba(74,222,128,0.14)', color: '#4ade80', border: '1px solid rgba(74,222,128,0.3)' }}>
                {sub.status}
              </span>
            )}
          </div>
        )}
        {gym?.welcomeMessage && (
          <p className="relative z-10 px-5 sm:px-7 pt-4 text-xs italic" style={{ color: 'var(--text-2)' }}>
            "{gym.welcomeMessage}"
          </p>
        )}

        {/* ── Alerte expiration imminente ── */}
        {sub && (sub.remainingDays ?? 0) > 0 && (sub.remainingDays ?? 0) <= 7 && (
          <div className="relative z-10 flex items-center gap-3 mx-5 sm:mx-7 mt-4 px-4 py-3 rounded-2xl"
            style={{ background: 'rgba(251,146,60,0.1)', border: '1px solid rgba(251,146,60,0.25)' }}>
            <AlertCircle size={16} style={{ color: '#fb923c', flexShrink: 0 }} />
            <div>
              <p className="text-xs font-bold" style={{ color: '#fb923c' }}>
                Abonnement expirant bientôt
              </p>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-2)' }}>
                Plus que {sub.remainingDays} jour{(sub.remainingDays ?? 0) > 1 ? 's' : ''} — renouvelez dès maintenant pour ne pas perdre l'accès.
              </p>
            </div>
          </div>
        )}

        {/* ── Demande de changement de plan en attente (renouvellement / upgrade / downgrade) ── */}
        {sub && hasPendingRequest && (
          <div className="relative z-10 flex items-center gap-3 mx-5 sm:mx-7 mt-4 px-4 py-3 rounded-2xl"
            style={{ background: 'rgba(96,165,250,0.1)', border: '1px solid rgba(96,165,250,0.25)' }}>
            <Clock3 size={16} style={{ color: '#60a5fa', flexShrink: 0 }} />
            <div>
              <p className="text-xs font-bold" style={{ color: '#60a5fa' }}>
                Demande en cours pour {pendingValidationPlan?.name ?? 'un autre plan'}
                {pendingValidationAmount != null && ` — ${pendingValidationAmount.toLocaleString('fr-FR')} FCFA`}
              </p>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-2)' }}>
                En attente de validation par {gym?.name ?? 'la salle'}. Votre abonnement actuel reste actif en attendant.
              </p>
            </div>
          </div>
        )}

        {/* ── Paiement en cours de vérification (renouvellement / upgrade / downgrade payant) ── */}
        {sub && hasPendingPayment && (
          <div className="relative z-10 flex items-center gap-3 mx-5 sm:mx-7 mt-4 px-4 py-3 rounded-2xl"
            style={{ background: 'rgba(251,146,60,0.1)', border: '1px solid rgba(251,146,60,0.25)' }}>
            <Clock3 size={16} style={{ color: '#fb923c', flexShrink: 0 }} />
            <div>
              <p className="text-xs font-bold" style={{ color: '#fb923c' }}>
                Paiement en attente de confirmation pour {pendingPaymentPlan?.name ?? 'un autre plan'}
                {pendingPaymentAmount != null && ` — ${pendingPaymentAmount.toLocaleString('fr-FR')} FCFA`}
              </p>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-2)' }}>
                {gym?.name ?? 'La salle'} doit confirmer réception avant de traiter la demande. Votre abonnement actuel reste actif en attendant.
              </p>
            </div>
          </div>
        )}

        {loadingSub ? (
          <div className="relative z-10 p-6 flex items-center gap-3">
            <span style={{ color: accent }}><Spinner size="sm" /></span>
            <span className="text-sm" style={{ color: 'var(--text-2)' }}>Chargement de l'abonnement…</span>
          </div>
        ) : sub ? (
          <>
            <div className="relative z-10 p-6 sm:p-7">
              <div className="flex flex-col sm:flex-row items-center sm:items-start gap-7">
                {/* Anneau de progression */}
                <div className="relative flex-shrink-0" style={{ width: 148, height: 148 }}>
                  <svg width="148" height="148" viewBox="0 0 128 128" style={{ transform: 'rotate(-90deg)' }}>
                    <circle cx="64" cy="64" r={ringRadius} fill="none" stroke="rgba(var(--ink-rgb),0.08)" strokeWidth="11" />
                    <circle
                      cx="64" cy="64" r={ringRadius} fill="none" stroke={ringColor} strokeWidth="11"
                      strokeLinecap="round"
                      strokeDasharray={ringCircumference}
                      strokeDashoffset={ringOffset}
                      style={{ transition: 'stroke-dashoffset 0.8s ease' }}
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-4xl font-black leading-none" style={{ color: 'var(--text)' }}>
                      {sub.remainingDays ?? 0}
                    </span>
                    <span className="text-[9px] font-bold uppercase tracking-wider text-center mt-1" style={{ color: 'var(--text-3)' }}>
                      jour{(sub.remainingDays ?? 0) > 1 ? 's' : ''} restant{(sub.remainingDays ?? 0) > 1 ? 's' : ''}
                    </span>
                  </div>
                </div>

                {/* Infos plan */}
                <div className="flex-1 min-w-0 text-center sm:text-left">
                  <p className="text-[10px] font-bold uppercase tracking-widest mb-1" style={{ color: 'var(--text-3)' }}>
                    Abonnement actif
                  </p>
                  <p className="text-2xl font-black" style={{ color: 'var(--text)' }}>{sub.planName ?? 'Plan'}</p>
                  {sub.planPriceFcfa != null && (
                    <p className="text-lg font-bold mt-0.5" style={{ color: accent }}>
                      {sub.planPriceFcfa.toLocaleString('fr-FR')} FCFA
                    </p>
                  )}
                  {sub.createdAt && (
                    <p className="text-xs flex items-center justify-center sm:justify-start gap-1 mt-2" style={{ color: 'var(--text-3)' }}>
                      <Calendar size={10} />
                      Souscrit le {new Date(sub.createdAt).toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' })}
                    </p>
                  )}
                </div>
              </div>

              {/* Chiffres clés — teintés à la couleur de la salle */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-7">
                {quickFacts.map(d => (
                  <div key={d.label} className="rounded-2xl p-3.5 text-center"
                    style={{ background: `${accent}12`, border: `1px solid ${accent}20` }}>
                    <p className="text-[9px] font-bold uppercase tracking-wider mb-1" style={{ color: accent, opacity: 0.85 }}>
                      {d.label}
                    </p>
                    <p className="text-sm font-black" style={{ color: 'var(--text)' }}>
                      {d.value}
                    </p>
                  </div>
                ))}
              </div>

              {/* Séances */}
              {sub.sessionsLimit != null && (
                <div className="mt-5">
                  <div className="flex justify-between text-xs mb-1.5" style={{ color: 'var(--text-3)' }}>
                    <span className="flex items-center gap-1.5"><Activity size={11} /> Séances utilisées</span>
                    <span className="font-bold" style={{ color: 'var(--text)' }}>{sub.sessionsUsed} / {sub.sessionsLimit}</span>
                  </div>
                  <div className="h-2 rounded-full overflow-hidden" style={{ background: 'rgba(var(--ink-rgb),0.08)' }}>
                    <div
                      className="h-full rounded-full transition-all duration-700"
                      style={{ width: `${sessionsPct}%`, background: 'linear-gradient(90deg,#c084fc,#a855f7)' }}
                    />
                  </div>
                </div>
              )}

              {/* Détails du plan */}
              {currentPlan && (currentPlan.description || currentPlan.accessHours || (currentPlan.benefits?.length ?? 0) > 0) && (
                <div className="mt-5 pt-5" style={{ borderTop: '1px solid rgba(var(--ink-rgb),0.07)' }}>
                  {currentPlan.description && (
                    <p className="text-xs mb-2" style={{ color: 'var(--text-2)' }}>{currentPlan.description}</p>
                  )}
                  {currentPlan.accessHours && (
                    <p className="text-xs flex items-center gap-1.5 mb-2" style={{ color: 'var(--text-3)' }}>
                      <Clock3 size={11} /> Accès : {currentPlan.accessHours}
                    </p>
                  )}
                  {currentPlan.benefits && currentPlan.benefits.length > 0 && (
                    <div className="space-y-1.5">
                      {currentPlan.benefits.map((b, i) => (
                        <div key={i} className="flex items-center gap-2 text-xs" style={{ color: 'var(--text-2)' }}>
                          <CheckCircle2 size={11} style={{ color: accent, flexShrink: 0 }} />
                          {b}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Accès */}
            <div className="relative z-10 px-5 sm:px-7 pb-6 sm:pb-7">
              <div className="flex items-center gap-3 p-3.5 rounded-2xl"
                style={{
                  background: sub.allowsEntry ? 'rgba(74,222,128,0.1)' : 'rgba(248,113,113,0.1)',
                  border: `1px solid ${sub.allowsEntry ? 'rgba(74,222,128,0.25)' : 'rgba(248,113,113,0.25)'}`,
                }}>
                {sub.allowsEntry
                  ? <CheckCircle2 size={16} style={{ color: '#4ade80', flexShrink: 0 }} />
                  : <AlertCircle  size={16} style={{ color: '#f87171', flexShrink: 0 }} />
                }
                <p className="text-xs font-semibold" style={{ color: sub.allowsEntry ? '#4ade80' : '#f87171' }}>
                  {sub.allowsEntry ? 'Accès autorisé à la salle' : 'Accès restreint — renouvelez votre abonnement'}
                </p>
              </div>
            </div>
          </>
        ) : pendingValidationSub ? (
          /* Paiement reçu mais pas encore validé par le propriétaire */
          <div className="relative z-10 p-6 sm:p-9 text-center">
            <div className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-3"
              style={{ background: 'rgba(251,146,60,0.1)', border: '1px solid rgba(251,146,60,0.25)' }}>
              <Clock3 size={26} style={{ color: '#fb923c' }} />
            </div>
            <p className="text-sm font-bold mb-1" style={{ color: 'var(--text)' }}>
              Paiement reçu — en attente de validation
            </p>
            <p className="text-xs" style={{ color: 'var(--text-2)' }}>
              Votre demande pour <strong>{pendingValidationPlan?.name ?? 'un plan'}</strong>
              {pendingValidationAmount != null && <> de <strong>{pendingValidationAmount.toLocaleString('fr-FR')} FCFA</strong></>} a été transmise à {gym?.name ?? 'la salle'}.
              Votre abonnement sera activé dès que le paiement sera confirmé.
            </p>
          </div>
        ) : hasPendingPayment ? (
          /* Paiement initié, pas encore confirmé reçu par la salle */
          <div className="relative z-10 p-6 sm:p-9 text-center">
            <div className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-3"
              style={{ background: 'rgba(251,146,60,0.1)', border: '1px solid rgba(251,146,60,0.25)' }}>
              <Clock3 size={26} style={{ color: '#fb923c' }} />
            </div>
            <p className="text-sm font-bold mb-1" style={{ color: 'var(--text)' }}>
              Paiement en attente de confirmation
            </p>
            <p className="text-xs" style={{ color: 'var(--text-2)' }}>
              Votre paiement pour <strong>{pendingPaymentPlan?.name ?? 'un plan'}</strong>
              {pendingPaymentAmount != null && <> de <strong>{pendingPaymentAmount.toLocaleString('fr-FR')} FCFA</strong></>} a été enregistré.
              {gym?.name ?? 'La salle'} doit confirmer sa réception avant que votre abonnement ne soit activé.
            </p>
          </div>
        ) : (
          /* Pas d'abonnement actif → afficher les plans */
          <div className="relative z-10 p-6 sm:p-9 text-center">
            <div className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-3"
              style={{ background: 'rgba(251,146,60,0.1)', border: '1px solid rgba(251,146,60,0.25)' }}>
              <AlertCircle size={26} style={{ color: '#fb923c' }} />
            </div>
            <p className="text-sm font-bold mb-1" style={{ color: 'var(--text)' }}>Aucun abonnement actif</p>
            <p className="text-xs" style={{ color: 'var(--text-2)' }}>
              Choisissez un plan ci-dessous pour commencer.
            </p>
          </div>
        )}
      </div>

      {/* ── Barre d'onglets ── */}
      <div className="flex gap-1.5 p-1.5 rounded-2xl" style={{ background: 'rgba(var(--ink-rgb),0.06)' }}>
        {([
          { id: 'overview' as const, label: 'Aperçu', icon: <Activity size={13} /> },
          { id: 'plans' as const, label: 'Changer de plan', icon: <RefreshCw size={13} />, badge: hasPendingRequest ? 1 : 0 },
          { id: 'history' as const, label: 'Historique', icon: <Clock size={13} /> },
        ]).map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className="flex-1 flex items-center justify-center gap-1.5 text-xs font-bold py-2.5 rounded-xl transition-all"
            style={activeTab === tab.id
              ? { background: accent, color: '#030407' }
              : { background: 'transparent', color: 'var(--text-3)' }}
          >
            {tab.icon}
            <span className="truncate">{tab.label}</span>
            {!!tab.badge && (
              <span className="w-1.5 h-1.5 rounded-full" style={{ background: activeTab === tab.id ? '#030407' : '#fb923c' }} />
            )}
          </button>
        ))}
      </div>

      {/* ── Mes statistiques ── */}
      {activeTab === 'overview' && clientProfile && (
        <div className="glass-card rounded-[24px] p-5 sm:p-6">
          <div className="flex items-center justify-between mb-5">
            <div className="flex items-center gap-2">
              <Activity size={14} style={{ color: 'var(--text-3)' }} />
              <p className="text-sm font-bold" style={{ color: 'var(--text)' }}>Mes statistiques</p>
            </div>
            {memberSince && (
              <p className="text-xs flex items-center gap-1" style={{ color: 'var(--text-3)' }}>
                <Calendar size={11} /> Membre depuis {memberSince}
              </p>
            )}
          </div>

          {/* Deux stats vedettes */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
            <div className="rounded-3xl p-5 flex items-center gap-4" style={{ background: 'rgba(251,146,60,0.1)', border: '1px solid rgba(251,146,60,0.18)' }}>
              <div className="w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0" style={{ background: 'rgba(251,146,60,0.16)' }}>
                <Flame size={22} style={{ color: '#fb923c' }} />
              </div>
              <div>
                <p className="text-3xl font-black leading-none" style={{ color: '#fb923c' }}>{visitStreak}</p>
                <p className="text-xs font-semibold mt-1" style={{ color: 'var(--text-2)' }}>
                  jour{visitStreak > 1 ? 's' : ''} de suite à la salle
                </p>
              </div>
            </div>
            <div className="rounded-3xl p-5 flex items-center gap-4" style={{ background: 'rgba(74,222,128,0.1)', border: '1px solid rgba(74,222,128,0.18)' }}>
              <div className="w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0" style={{ background: 'rgba(74,222,128,0.16)' }}>
                <DollarSign size={22} style={{ color: '#4ade80' }} />
              </div>
              <div>
                <p className="text-3xl font-black leading-none" style={{ color: '#4ade80' }}>{totalSpent.toLocaleString('fr-FR')}</p>
                <p className="text-xs font-semibold mt-1" style={{ color: 'var(--text-2)' }}>
                  FCFA dépensés au total
                </p>
              </div>
            </div>
          </div>

          {/* Stats secondaires */}
          <div className="grid grid-cols-3 gap-3">
            {[
              { icon: <CalendarCheck size={14} />, value: visitsThisMonth, label: 'visites ce mois' },
              { icon: <QrCode size={14} />, value: totalVisits, label: 'visites au total' },
              { icon: <Wallet size={14} />, value: totalSubscriptions, label: `abonnement${totalSubscriptions > 1 ? 's' : ''}` },
            ].map((stat, i) => (
              <div key={i} className="rounded-2xl p-3.5 text-center" style={{ background: `${accent}12`, border: `1px solid ${accent}20` }}>
                <div className="flex items-center justify-center gap-1.5" style={{ color: accent }}>
                  {stat.icon}
                  <p className="text-lg font-black" style={{ color: 'var(--text)' }}>{stat.value}</p>
                </div>
                <p className="text-[10px] font-semibold mt-1" style={{ color: 'var(--text-2)' }}>{stat.label}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Gérer mon abonnement ── */}
      {activeTab === 'overview' && (
      <div className="glass-card rounded-[24px] overflow-hidden">
        <div className="px-5 py-4 flex items-center gap-2" style={{ borderBottom: '1px solid rgba(var(--ink-rgb),0.07)' }}>
          <Settings2 size={14} style={{ color: 'var(--text-3)' }} />
          <p className="text-sm font-bold" style={{ color: 'var(--text)' }}>Gérer mon abonnement</p>
        </div>

        <div className="divide-y" style={{ borderColor: 'rgba(var(--ink-rgb),0.07)' }}>
          <Link
            to="/client/payments"
            className="flex items-center justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-[rgba(var(--ink-rgb),0.03)]"
          >
            <span className="flex items-center gap-3">
              <span className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: `${accent}1a`, color: accent }}>
                <Wallet size={15} />
              </span>
              <span className="text-sm font-semibold" style={{ color: 'var(--text)' }}>Voir mes paiements</span>
            </span>
            <ChevronRight size={14} style={{ color: 'var(--text-3)' }} />
          </Link>

          {sub?.status === 'ACTIVE' && (
            <div className="flex items-center justify-between gap-3 px-5 py-3.5">
              <span className="flex items-center gap-3 min-w-0">
                <span className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: 'rgba(var(--ink-rgb),0.06)', color: 'var(--text-2)' }}>
                  <RefreshCw size={15} />
                </span>
                <span className="min-w-0">
                  <p className="text-sm font-semibold" style={{ color: 'var(--text)' }}>Renouvellement facile</p>
                  <p className="text-[11px] mt-0.5" style={{ color: 'var(--text-3)' }}>
                    Lien de paiement direct à l'échéance
                  </p>
                </span>
              </span>
              <button
                onClick={() => autoRenewMutation.mutate(!sub.autoRenewEnabled)}
                disabled={autoRenewMutation.isPending}
                className="flex-shrink-0 rounded-full transition-colors"
                style={{
                  width: '40px', height: '22px', padding: '2px',
                  background: sub.autoRenewEnabled ? accent : 'rgba(var(--ink-rgb),0.15)',
                  cursor: 'pointer', border: 'none',
                }}
              >
                <div
                  className="rounded-full transition-transform"
                  style={{
                    width: '18px', height: '18px', background: 'white',
                    boxShadow: '0 1px 3px rgba(0,0,0,0.25)',
                    transform: sub.autoRenewEnabled ? 'translateX(18px)' : 'translateX(0)',
                  }}
                />
              </button>
            </div>
          )}

          {sub?.status === 'ACTIVE' && (
            <button
              onClick={() => setConfirmAction({ type: 'cancel' })}
              disabled={hasPendingRequest}
              className="w-full flex items-center justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-[rgba(248,113,113,0.06)] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent"
            >
              <span className="flex items-center gap-3">
                <span className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: 'rgba(248,113,113,0.1)', color: '#f87171' }}>
                  <XCircle size={15} />
                </span>
                <span className="text-sm font-semibold" style={{ color: '#f87171' }}>
                  {hasPendingRequest ? 'Demande en cours' : 'Résilier mon abonnement'}
                </span>
              </span>
              {!hasPendingRequest && <ChevronRight size={14} style={{ color: 'rgba(248,113,113,0.5)' }} />}
            </button>
          )}
        </div>

        {/* Quitter la salle — séparé visuellement, action distincte de la gestion d'abonnement */}
        <div className="p-3" style={{ borderTop: '1px solid rgba(var(--ink-rgb),0.07)' }}>
          {clientProfile?.status === 'LEAVE_REQUESTED' ? (
            <div className="rounded-2xl p-3.5" style={{ background: 'rgba(251,146,60,0.1)', border: '1px solid rgba(251,146,60,0.25)' }}>
              <p className="text-xs font-bold flex items-center gap-1.5" style={{ color: '#fb923c' }}>
                <Clock3 size={12} /> Demande de départ envoyée
              </p>
              <p className="text-[11px] mt-1" style={{ color: 'var(--text-2)' }}>
                En attente de validation par {gym?.name ?? 'la salle'}. Vous gardez l'accès en attendant.
              </p>
              <button
                onClick={() => cancelLeaveMutation.mutate()}
                disabled={cancelLeaveMutation.isPending}
                className="w-full flex items-center justify-center gap-2 text-xs font-semibold px-3.5 py-2.5 rounded-xl mt-3 transition-colors"
                style={{ background: 'rgba(var(--ink-rgb),0.04)', border: '1px solid rgba(251,146,60,0.3)', color: '#fb923c' }}
              >
                Annuler ma demande
              </button>
            </div>
          ) : (
            <button
              onClick={() => setConfirmAction({ type: 'leave' })}
              className="w-full flex items-center justify-center gap-1.5 text-xs font-medium py-2 transition-colors"
              style={{ color: 'var(--text-3)' }}
              onMouseEnter={e => { e.currentTarget.style.color = '#f87171'; }}
              onMouseLeave={e => { e.currentTarget.style.color = 'var(--text-3)'; }}
            >
              <LogOut size={12} /> Quitter {gym?.name ?? 'cette salle'}
            </button>
          )}
        </div>
      </div>
      )}

      {/* ── Plans disponibles ── */}
      {activeTab === 'plans' && (
        plans.length === 0 ? (
          <div className="glass-card rounded-[24px] p-10 text-center">
            <p className="text-sm font-bold mb-1" style={{ color: 'var(--text)' }}>Aucun plan disponible</p>
            <p className="text-xs" style={{ color: 'var(--text-2)' }}>{gym?.name ?? 'La salle'} n'a pas encore publié de plan tarifaire.</p>
          </div>
        ) : (
        <div>
          <div className="flex items-center justify-between mb-3 px-1">
            <p className="text-xs font-bold uppercase tracking-widest" style={{ color: 'var(--text-3)' }}>
              {sub ? 'Renouveler / Changer de plan' : 'Choisir un plan'}
            </p>
            <span className="text-[10px] font-bold px-2.5 py-1 rounded-full"
              style={{ background: `${accent}1a`, color: accent }}>
              {plans.length} plan{plans.length > 1 ? 's' : ''}
            </span>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {plans.map(plan => (
              <PlanCard
                key={plan.id}
                plan={plan}
                accent={accent}
                currentSub={sub}
                pendingPlanId={pendingPlanId}
                clientId={clientId}
                onAction={setConfirmAction}
                onRequestPayment={setPaymentTarget}
              />
            ))}
          </div>
        </div>
        )
      )}

      {paymentTarget && (
        <PaymentModal
          open={!!paymentTarget}
          onClose={() => setPaymentTarget(null)}
          planId={paymentTarget.plan.id}
          planName={paymentTarget.plan.name}
          priceFcfa={paymentTarget.quantity ? paymentTarget.plan.priceFcfa * paymentTarget.quantity : paymentTarget.plan.priceFcfa}
          sessionsQuantity={paymentTarget.quantity}
          tenantId={tenantId}
          clientId={clientId}
          onSuccess={() => { setPaymentTarget(null); invalidate(); }}
          existingSubscriptionId={paymentTarget.kind !== 'subscribe' ? sub?.id : undefined}
          changeType={paymentTarget.kind === 'renew' ? 'RENEW' : paymentTarget.kind === 'upgrade' ? 'UPGRADE' : undefined}
        />
      )}

      {/* ── Historique des abonnements ── */}
      {activeTab === 'history' && (
        <div className="glass-card rounded-[24px] overflow-hidden">
          <div className="px-5 py-4 flex items-center justify-between"
            style={{ borderBottom: '1px solid rgba(var(--ink-rgb),0.07)' }}>
            <div className="flex items-center gap-2">
              <Receipt size={14} style={{ color: 'var(--text-3)' }} />
              <p className="text-sm font-bold" style={{ color: 'var(--text)' }}>Historique des abonnements</p>
            </div>
            {history.length > 0 && (
              <span className="text-[10px] font-bold px-2.5 py-1 rounded-full" style={{ background: `${accent}1a`, color: accent }}>
                {history.length}
              </span>
            )}
          </div>
          {history.length === 0 ? (
            <div className="p-10 text-center">
              <Receipt size={28} style={{ color: 'var(--text-3)', margin: '0 auto 10px' }} />
              <p className="text-sm font-bold mb-1" style={{ color: 'var(--text)' }}>Aucun historique</p>
              <p className="text-xs" style={{ color: 'var(--text-2)' }}>Vos abonnements passés apparaîtront ici.</p>
            </div>
          ) : (
            <div className="px-1">
              {[...history]
                .sort((a, b) => new Date(b.startDate ?? b.createdAt ?? 0).getTime() - new Date(a.startDate ?? a.createdAt ?? 0).getTime())
                .slice(0, 20)
                .map((s, i, arr) => (
                  <HistoryRow key={s.id} sub={s} accent={accent} isLast={i === arr.length - 1} />
                ))}
            </div>
          )}
        </div>
      )}

      {/* ── Modale de confirmation des actions ── */}
      <Modal open={!!confirmAction} onClose={closeConfirm} title={confirmTitle(confirmAction)} maxWidth="sm">
        {confirmAction?.type === 'cancel' && (
          <div className="space-y-4">
            <p className="text-sm" style={{ color: 'var(--text-2)' }}>
              Votre demande de résiliation de l'abonnement <strong style={{ color: 'var(--text)' }}>{sub?.planName}</strong> sera transmise à {gym?.name ?? 'la salle'}.
              Vous gardez l'accès tant que le propriétaire n'a pas validé. Aucun remboursement n'est garanti pour les {sub?.remainingDays ?? 0} jour{(sub?.remainingDays ?? 0) > 1 ? 's' : ''} restant{(sub?.remainingDays ?? 0) > 1 ? 's' : ''}.
            </p>
            {actionError && <ActionError message={actionError} />}
            <div className="flex gap-2">
              <Button variant="secondary" className="flex-1" onClick={closeConfirm}>Annuler</Button>
              <Button variant="danger" className="flex-1" loading={cancelMutation.isPending} onClick={() => cancelMutation.mutate()}>
                Envoyer la demande
              </Button>
            </div>
          </div>
        )}

        {confirmAction?.type === 'leave' && (
          <div className="space-y-4">
            <p className="text-sm" style={{ color: 'var(--text-2)' }}>
              Votre demande de départ de <strong style={{ color: 'var(--text)' }}>{gym?.name ?? 'cette salle'}</strong>{' '}
              sera envoyée au propriétaire pour validation. Vous gardez l'accès normalement en attendant sa réponse,
              et vous pouvez annuler votre demande à tout moment avant qu'elle ne soit traitée.
              {sub?.status === 'ACTIVE' && " Une fois le départ validé, votre abonnement actif sera résilié sans remboursement."}
            </p>
            {actionError && <ActionError message={actionError} />}
            <div className="flex gap-2">
              <Button variant="secondary" className="flex-1" onClick={closeConfirm}>Annuler</Button>
              <Button variant="danger" className="flex-1" loading={leaveMutation.isPending} onClick={() => leaveMutation.mutate()}>
                Envoyer la demande
              </Button>
            </div>
          </div>
        )}

        {confirmAction && confirmAction.type === 'downgrade' && (
          <div className="space-y-4">
            <p className="text-sm" style={{ color: 'var(--text-2)' }}>
              Votre demande de passage au plan <strong style={{ color: 'var(--text)' }}>{confirmAction.plan.name}</strong>{' '}
              ({confirmAction.plan.priceFcfa.toLocaleString('fr-FR')} FCFA) sera transmise à {gym?.name ?? 'la salle'} pour validation.
              Votre abonnement actuel reste actif tant que la demande n'est pas traitée.
            </p>
            {loadingDowngradePreview ? (
              <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--text-3)' }}>
                <Spinner size="sm" /> Calcul en cours…
              </div>
            ) : downgradePreview && (
              <div className="rounded-xl p-3 text-xs space-y-1.5" style={{ background: 'var(--surface-2)' }}>
                <p style={{ color: 'var(--text-2)' }}>
                  Jours restants sur le plan actuel : <strong style={{ color: 'var(--text)' }}>{downgradePreview.remainingDays}</strong>
                </p>
                <p className="font-semibold" style={{ color: downgradePreview.refundEligible ? '#4ade80' : '#fb923c' }}>
                  {downgradePreview.refundEligible
                    ? `Remboursement possible : ${downgradePreview.refundAmount.toLocaleString('fr-FR')} FCFA (à confirmer par le propriétaire)`
                    : 'Aucun remboursement ne sera effectué pour les jours restants.'}
                </p>
              </div>
            )}
            {actionError && <ActionError message={actionError} />}
            <div className="flex gap-2">
              <Button variant="secondary" className="flex-1" onClick={closeConfirm}>Annuler</Button>
              <Button variant="primary" className="flex-1" loading={downgradeMutation.isPending} onClick={() => downgradeMutation.mutate(confirmAction.plan)}>
                Envoyer la demande
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
