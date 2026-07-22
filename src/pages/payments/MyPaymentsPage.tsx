import { useQuery } from '@tanstack/react-query';
import { Wallet, ExternalLink, Smartphone, CreditCard, CheckCircle2, Clock, XCircle, Receipt, HandCoins, MessageSquareText, Calendar, UserCog } from 'lucide-react';
import { useAuthStore } from '../../store/auth.store';
import { Spinner } from '../../components/ui/Spinner';
import { planTypeLabel } from '../../lib/plan';
import api from '../../lib/api';
import type { Client, Payment, Subscription, SubscriptionPlan } from '../../types';

const PROVIDERS: Record<string, { label: string; color: string; bg: string; icon: React.ReactNode }> = {
  WAVE: { label: 'Wave', color: '#22d3ee', bg: 'rgba(34,211,238,0.12)', icon: <Smartphone size={16} /> },
  ORANGE_MONEY: { label: 'Orange Money', color: '#fb923c', bg: 'rgba(251,146,60,0.12)', icon: <CreditCard size={16} /> },
};
const MANUAL_PROVIDER = { label: 'Paiement manuel', color: '#a78bfa', bg: 'rgba(167,139,250,0.12)', icon: <HandCoins size={16} /> };

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string; icon: React.ReactNode }> = {
  COMPLETED: { label: 'Payé', color: '#4ade80', bg: 'rgba(74,222,128,0.12)', icon: <CheckCircle2 size={12} /> },
  PENDING: { label: 'En attente', color: '#fbbf24', bg: 'rgba(251,191,36,0.12)', icon: <Clock size={12} /> },
  FAILED: { label: 'Échoué', color: '#f87171', bg: 'rgba(248,113,113,0.12)', icon: <XCircle size={12} /> },
};

const REQUEST_LABELS: Record<string, string> = {
  NEW: 'Nouvel abonnement',
  RENEW: 'Renouvellement',
  UPGRADE: 'Upgrade',
  DOWNGRADE: 'Downgrade',
};

/** Une ligne unifiée de l'historique : soit un vrai paiement Wave/Orange (module payment), soit un
 * abonnement payé manuellement hors-app (paymentMethod="Manuel" sur la demande — n'a jamais de
 * Payment associé côté backend, donc totalement absent de /payments sans cette fusion). */
type Entry =
  | { kind: 'gateway'; id: string; date: string; amount: number; planName?: string; payment: Payment }
  | { kind: 'manual'; id: string; date: string; amount: number; planName?: string; sub: Subscription };

export default function MyPaymentsPage() {
  const { user } = useAuthStore();
  const tenantId = user?.tenantId ?? '';

  const { data: clientProfile } = useQuery<Client>({
    queryKey: ['my-client-profile', user?.id, tenantId],
    queryFn: () =>
      api.get<Client>(`/clients/api/v1/clients/by-user?userId=${user?.id}&tenantId=${tenantId}`)
        .then(r => r.data),
    enabled: !!user?.id && !!tenantId,
    retry: false,
  });

  const clientId = clientProfile?.id ?? '';

  const { data: payments, isLoading: loadingPayments } = useQuery({
    queryKey: ['my-payments', clientId],
    queryFn: () => api.get<Payment[]>(`/payments/api/v1/payments/client/${clientId}`).then(r => r.data),
    enabled: !!clientId,
  });

  /* Même clé/requête que MySubscriptionPage : partage le cache, une seule requête réseau si les
     deux pages sont visitées dans la même session. */
  const { data: subHistory, isLoading: loadingHistory } = useQuery<Subscription[]>({
    queryKey: ['sub-history', clientId, tenantId],
    queryFn: () =>
      api.get<Subscription[]>(`/subscriptions/api/v1/clients/${clientId}/subscriptions?tenantId=${tenantId}`)
        .then(r => r.data),
    enabled: !!clientId && !!tenantId,
    retry: false,
  });

  const { data: plans } = useQuery<SubscriptionPlan[]>({
    queryKey: ['plans', tenantId, 'active'],
    queryFn: () =>
      api.get<SubscriptionPlan[]>(`/subscriptions/api/v1/tenants/${tenantId}/plans?activeOnly=true`)
        .then(r => r.data),
    enabled: !!tenantId,
  });

  const isLoading = loadingPayments || loadingHistory;

  const gatewayEntries: Entry[] = (payments ?? []).map(p => ({
    kind: 'gateway', id: p.id, date: p.createdAt, amount: p.amountFcfa, planName: p.planName, payment: p,
  }));
  const manualEntries: Entry[] = (subHistory ?? [])
    .filter(s => s.paymentMethod === 'Manuel')
    .map(s => ({
      kind: 'manual', id: s.id, date: s.createdAt,
      amount: s.effectivePriceFcfa ?? s.planPriceFcfa ?? 0, planName: s.planName, sub: s,
    }));

  const sorted = [...gatewayEntries, ...manualEntries].sort((a, b) => b.date.localeCompare(a.date));
  const isCompleted = (e: Entry) =>
    e.kind === 'gateway' ? e.payment.status === 'COMPLETED' : e.sub.status !== 'PENDING_VALIDATION' && e.sub.status !== 'CANCELLED';
  const totalSpent = sorted.filter(isCompleted).reduce((sum, e) => sum + e.amount, 0);
  const completedCount = sorted.filter(isCompleted).length;

  if (!tenantId) {
    return (
      <div className="animate-in space-y-5 max-w-4xl">
        <div>
          <h1 className="text-2xl font-black" style={{ color: 'var(--text)' }}>Mes paiements</h1>
        </div>
        <div className="glass-card rounded-[24px] p-8 text-center">
          <Wallet size={36} className="mx-auto mb-3" style={{ color: 'var(--text-3)' }} />
          <p className="text-sm font-bold mb-1" style={{ color: 'var(--text)' }}>Aucune salle rattachée</p>
          <p className="text-xs" style={{ color: 'var(--text-2)' }}>Rejoignez une salle pour voir vos paiements.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="animate-in space-y-5 max-w-4xl">
      <div>
        <h1 className="text-2xl font-black" style={{ color: 'var(--text)' }}>Mes paiements</h1>
        <p className="text-sm mt-0.5" style={{ color: 'var(--text-2)' }}>Toutes vos transactions — en ligne (Wave, Orange Money) et déclarées manuellement</p>
      </div>

      {isLoading ? (
        <div className="glass-card rounded-[24px] p-12 flex items-center justify-center">
          <Spinner size="lg" />
        </div>
      ) : sorted.length === 0 ? (
        <div className="glass-card rounded-[24px] p-10 text-center">
          <div className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-3" style={{ background: 'rgba(var(--ink-rgb),0.06)' }}>
            <Wallet size={26} style={{ color: 'var(--text-3)' }} />
          </div>
          <p className="text-sm font-bold mb-1" style={{ color: 'var(--text)' }}>Aucun paiement</p>
          <p className="text-xs" style={{ color: 'var(--text-2)' }}>Vos transactions apparaîtront ici dès votre première souscription.</p>
        </div>
      ) : (
        <>
          {/* Résumé */}
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-3xl p-5" style={{ background: 'rgba(74,222,128,0.1)', border: '1px solid rgba(74,222,128,0.18)' }}>
              <div className="flex items-center gap-2 mb-2">
                <div className="w-8 h-8 rounded-xl flex items-center justify-center" style={{ background: 'rgba(74,222,128,0.16)' }}>
                  <Receipt size={15} style={{ color: '#4ade80' }} />
                </div>
              </div>
              <p className="text-2xl font-black" style={{ color: '#4ade80' }}>{totalSpent.toLocaleString('fr-FR')}</p>
              <p className="text-xs font-semibold mt-0.5" style={{ color: 'var(--text-2)' }}>FCFA dépensés au total</p>
            </div>
            <div className="rounded-3xl p-5" style={{ background: 'rgba(96,165,250,0.1)', border: '1px solid rgba(96,165,250,0.18)' }}>
              <div className="flex items-center gap-2 mb-2">
                <div className="w-8 h-8 rounded-xl flex items-center justify-center" style={{ background: 'rgba(96,165,250,0.16)' }}>
                  <CheckCircle2 size={15} style={{ color: '#60a5fa' }} />
                </div>
              </div>
              <p className="text-2xl font-black" style={{ color: '#60a5fa' }}>{completedCount}</p>
              <p className="text-xs font-semibold mt-0.5" style={{ color: 'var(--text-2)' }}>paiement{completedCount > 1 ? 's' : ''} confirmé{completedCount > 1 ? 's' : ''}</p>
            </div>
          </div>

          {/* Liste détaillée */}
          <div className="glass-card rounded-[24px] overflow-hidden">
            <div className="divide-y" style={{ borderColor: 'rgba(var(--ink-rgb),0.06)' }}>
              {sorted.map(e => {
                if (e.kind === 'gateway') {
                  const p = e.payment;
                  const provider = PROVIDERS[p.provider] ?? { label: p.provider, color: 'var(--text-3)', bg: 'rgba(var(--ink-rgb),0.06)', icon: <Wallet size={16} /> };
                  const status = STATUS_CONFIG[p.status] ?? { label: p.status, color: 'var(--text-3)', bg: 'rgba(var(--ink-rgb),0.06)', icon: null };
                  const plan = plans?.find(pl => pl.id === p.planId);
                  const typeLabel = planTypeLabel(plan, p.sessionsQuantity);
                  return (
                    <div key={`g-${e.id}`} className="flex items-start gap-4 px-5 py-4">
                      <div className="w-11 h-11 rounded-2xl flex items-center justify-center flex-shrink-0" style={{ background: provider.bg, color: provider.color }}>
                        {provider.icon}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-sm font-bold truncate" style={{ color: 'var(--text)' }}>
                            {p.planName ?? 'Abonnement'}{typeLabel && <span className="font-normal" style={{ color: 'var(--text-3)' }}> · {typeLabel}</span>}
                          </p>
                          <p className="text-sm font-black flex-shrink-0" style={{ color: 'var(--text)' }}>
                            {p.amountFcfa.toLocaleString('fr-FR')} <span className="text-[10px] font-bold" style={{ color: 'var(--text-3)' }}>FCFA</span>
                          </p>
                        </div>
                        <div className="flex items-center gap-2 mt-1 flex-wrap">
                          <span className="text-xs font-semibold" style={{ color: provider.color }}>{provider.label}</span>
                          <span style={{ color: 'var(--text-3)' }}>·</span>
                          <span className="flex items-center gap-1 text-xs" style={{ color: 'var(--text-3)' }}>
                            <Calendar size={11} />
                            {new Date(p.createdAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                        {p.providerRef && (
                          <p className="text-[10px] font-mono mt-1 truncate" style={{ color: 'var(--text-3)' }}>Réf. transaction : {p.providerRef}</p>
                        )}
                        {p.reason && (
                          <div className="flex items-start gap-1.5 mt-1.5 text-[11px] rounded-lg px-2 py-1"
                            style={{ background: status.bg, color: 'rgba(var(--ink-rgb),0.7)' }}>
                            <MessageSquareText size={11} className="mt-0.5 flex-shrink-0" style={{ color: status.color }} />
                            <span><span style={{ color: 'var(--text-3)' }}>Motif : </span>{p.reason}</span>
                          </div>
                        )}
                        <div className="flex items-center justify-between mt-2">
                          <span
                            className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide px-2 py-1 rounded-full"
                            style={{ background: status.bg, color: status.color }}
                          >
                            {status.icon} {status.label}
                          </span>
                          {p.status === 'PENDING' && p.paymentUrl && (
                            <a
                              href={p.paymentUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center gap-1 text-xs font-bold"
                              style={{ color: '#22d3ee' }}
                            >
                              Finaliser <ExternalLink size={11} />
                            </a>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                }

                // Paiement manuel (déclaré hors-app par le client, validé ou non par le propriétaire)
                const s = e.sub;
                const status = s.status === 'PENDING_VALIDATION'
                  ? STATUS_CONFIG.PENDING
                  : s.status === 'CANCELLED'
                    ? { label: 'Refusé / résilié', color: '#f87171', bg: 'rgba(248,113,113,0.12)', icon: <XCircle size={12} /> }
                    : STATUS_CONFIG.COMPLETED;
                const plan = plans?.find(pl => pl.id === s.planId);
                const typeLabel = planTypeLabel(plan, s.sessionsLimit);
                return (
                  <div key={`m-${e.id}`} className="flex items-start gap-4 px-5 py-4">
                    <div className="w-11 h-11 rounded-2xl flex items-center justify-center flex-shrink-0" style={{ background: MANUAL_PROVIDER.bg, color: MANUAL_PROVIDER.color }}>
                      {MANUAL_PROVIDER.icon}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-bold truncate" style={{ color: 'var(--text)' }}>
                          {s.planName ?? 'Abonnement'}{typeLabel && <span className="font-normal" style={{ color: 'var(--text-3)' }}> · {typeLabel}</span>}
                        </p>
                        <p className="text-sm font-black flex-shrink-0" style={{ color: 'var(--text)' }}>
                          {e.amount.toLocaleString('fr-FR')} <span className="text-[10px] font-bold" style={{ color: 'var(--text-3)' }}>FCFA</span>
                        </p>
                      </div>
                      <div className="flex items-center gap-2 mt-1 flex-wrap">
                        <span className="text-xs font-semibold" style={{ color: MANUAL_PROVIDER.color }}>{MANUAL_PROVIDER.label}</span>
                        {s.requestType && (
                          <>
                            <span style={{ color: 'var(--text-3)' }}>·</span>
                            <span className="text-xs" style={{ color: 'var(--text-3)' }}>{REQUEST_LABELS[s.requestType] ?? s.requestType}</span>
                          </>
                        )}
                        <span style={{ color: 'var(--text-3)' }}>·</span>
                        <span className="flex items-center gap-1 text-xs" style={{ color: 'var(--text-3)' }}>
                          <Calendar size={11} />
                          {new Date(s.createdAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                      {s.paymentNote && (
                        <div className="flex items-start gap-1.5 mt-1.5 text-[11px] rounded-lg px-2 py-1"
                          style={{ background: 'rgba(167,139,250,0.08)', color: 'rgba(var(--ink-rgb),0.7)' }}>
                          <MessageSquareText size={11} className="mt-0.5 flex-shrink-0" style={{ color: MANUAL_PROVIDER.color }} />
                          <span><span style={{ color: 'var(--text-3)' }}>Ma référence : </span>{s.paymentNote}</span>
                        </div>
                      )}
                      {s.startDate && s.endDate && (
                        <p className="text-[11px] mt-1" style={{ color: 'var(--text-3)' }}>
                          Période couverte : {new Date(s.startDate).toLocaleDateString('fr-FR')} → {new Date(s.endDate).toLocaleDateString('fr-FR')}
                        </p>
                      )}
                      {s.decisionReason && (
                        <div className="flex items-start gap-1.5 mt-1.5 text-[11px] rounded-lg px-2 py-1"
                          style={{ background: status.bg, color: 'rgba(var(--ink-rgb),0.7)' }}>
                          <MessageSquareText size={11} className="mt-0.5 flex-shrink-0" style={{ color: status.color }} />
                          <span><span style={{ color: 'var(--text-3)' }}>Motif : </span>{s.decisionReason}</span>
                        </div>
                      )}
                      <div className="flex items-center justify-between mt-2 flex-wrap gap-1.5">
                        <span
                          className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide px-2 py-1 rounded-full"
                          style={{ background: status.bg, color: status.color }}
                        >
                          {status.icon} {status.label}
                        </span>
                        {s.validatedByName && (
                          <span className="flex items-center gap-1 text-[11px]" style={{ color: 'var(--text-3)' }}>
                            <UserCog size={11} /> Validé par {s.validatedByName}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
