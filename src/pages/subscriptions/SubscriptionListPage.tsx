import { useState, useEffect, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { CreditCard, Search, PauseCircle, PlayCircle, RefreshCw, Download } from 'lucide-react';
import { useAuthStore } from '../../store/auth.store';
import { PageHeader } from '../../components/ui/PageHeader';
import { Card } from '../../components/ui/Card';
import { Badge, statusVariant } from '../../components/ui/Badge';
import { Avatar } from '../../components/ui/Avatar';
import { Spinner } from '../../components/ui/Spinner';
import { EmptyState } from '../../components/ui/EmptyState';
import { Button } from '../../components/ui/Button';
import { Link, useSearchParams } from 'react-router-dom';
import { exportCSV } from '../../lib/csv';
import api from '../../lib/api';
import type { Subscription } from '../../types';
import { PendingClaimsSection } from '../requests/PendingClaimsSection';

const STATUS_FILTERS = ['TOUS', 'ACTIVE', 'EXPIRED', 'SUSPENDED', 'PENDING'] as const;

// ── Toast ────────────────────────────────────────────────────────────────────
function Toast({ msg, type, onDone }: { msg: string; type: 'success' | 'error'; onDone: () => void }) {
  useEffect(() => {
    const t = setTimeout(onDone, 3000);
    return () => clearTimeout(t);
  }, [onDone]);
  const isOk = type === 'success';
  return (
    <div
      className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[100] px-5 py-3 rounded-2xl text-sm font-semibold shadow-xl"
      style={{
        background: isOk ? 'rgba(74,222,128,0.15)' : 'rgba(248,113,113,0.15)',
        border: `1px solid ${isOk ? 'rgba(74,222,128,0.3)' : 'rgba(248,113,113,0.3)'}`,
        color: isOk ? '#4ade80' : '#f87171',
      }}
    >
      {msg}
    </div>
  );
}

// ── Renew Modal ───────────────────────────────────────────────────────────────
function RenewModal({
  sub,
  onClose,
  onSuccess,
}: {
  sub: Subscription;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const mutation = useMutation({
    mutationFn: () =>
      api.post(`/subscriptions/api/v1/subscriptions/${sub.id}/renew`, { planId: sub.planId }),
    onSuccess: () => { onSuccess(); onClose(); },
  });

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto"
      style={{ background: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(8px)' }}
      onClick={onClose}
    >
      <div className="min-h-full flex items-center justify-center p-4">
      <div onClick={e => e.stopPropagation()} className="relative glass-card dropdown-panel w-full max-w-sm p-6 scale-in">
        <h3 className="text-base font-bold text-white mb-2">Renouveler l'abonnement</h3>
        <p className="text-sm text-white/50 mb-5">
          Renouveler <strong className="text-[var(--text)]">{sub.planName}</strong> pour{' '}
          <strong className="text-[var(--text)]">{sub.clientName}</strong> ?
        </p>
        <div className="flex gap-2">
          <button className="btn-secondary flex-1 py-2.5 text-sm" onClick={onClose}>
            Annuler
          </button>
          <Button
            variant="primary"
            className="flex-1"
            loading={mutation.isPending}
            onClick={() => mutation.mutate()}
          >
            Renouveler
          </Button>
        </div>
      </div>
      </div>
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function SubscriptionListPage() {
  const { user } = useAuthStore();
  const tenantId = user?.tenantId ?? '';
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('TOUS');
  const [renewSub, setRenewSub] = useState<Subscription | null>(null);
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' } | null>(null);
  const [searchParams] = useSearchParams();
  const pendingRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (searchParams.get('tab') === 'pending') {
      setTimeout(() => pendingRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 400);
    }
  }, [searchParams]);

  const showToast = (msg: string, type: 'success' | 'error' = 'success') => setToast({ msg, type });

  const { data: subs, isLoading } = useQuery({
    queryKey: ['subscriptions', tenantId],
    queryFn: () =>
      api.get<Subscription[]>(`/subscriptions/api/v1/tenants/${tenantId}/subscriptions`)
        .then(r => r.data),
    enabled: !!tenantId,
  });

  const filtered = (subs ?? []).filter(s => {
    const matchStatus = statusFilter === 'TOUS' || s.status === statusFilter;
    const matchSearch = (s.clientName ?? '').toLowerCase().includes(search.toLowerCase())
                     || (s.planName ?? '').toLowerCase().includes(search.toLowerCase());
    return matchStatus && matchSearch;
  });

  const counts = {
    total:    subs?.length ?? 0,
    active:   (subs ?? []).filter(s => s.status === 'ACTIVE').length,
    expiring: (subs ?? []).filter(s => s.status === 'ACTIVE' && (s.remainingDays ?? 99) <= 7).length,
    expired:  (subs ?? []).filter(s => s.status === 'EXPIRED').length,
  };

  function daysColor(days: number | undefined) {
    if (!days || days <= 0)  return '#f87171';
    if (days <= 7)           return '#fb923c';
    return '#4ade80';
  }

  const suspendMutation = useMutation({
    mutationFn: (id: string) =>
      api.patch(`/subscriptions/api/v1/subscriptions/${id}/suspend?tenantId=${tenantId}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['subscriptions', tenantId] });
      showToast('Abonnement suspendu');
    },
    onError: () => showToast('Erreur lors de la suspension', 'error'),
  });

  const reactivateMutation = useMutation({
    mutationFn: (id: string) =>
      api.patch(`/subscriptions/api/v1/subscriptions/${id}/reactivate?tenantId=${tenantId}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['subscriptions', tenantId] });
      showToast('Abonnement réactivé');
    },
    onError: () => showToast('Erreur lors de la réactivation', 'error'),
  });

  return (
    <div className="animate-in space-y-5">
      {toast && <Toast msg={toast.msg} type={toast.type} onDone={() => setToast(null)} />}
      {renewSub && (
        <RenewModal
          sub={renewSub}
          onClose={() => setRenewSub(null)}
          onSuccess={() => {
            qc.invalidateQueries({ queryKey: ['subscriptions', tenantId] });
            showToast('Abonnement renouvelé');
          }}
        />
      )}

      <PageHeader
        title="Abonnements actifs"
        subtitle={`${counts.active} actifs · ${counts.expiring} expirent dans 7 jours`}
        action={
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              icon={<Download size={14} />}
              onClick={() => exportCSV(`abonnements_${new Date().toISOString().slice(0,10)}.csv`, (subs ?? []).map(s => ({
                Client: s.clientName ?? s.clientId,
                Plan: s.planName ?? '',
                Statut: s.status,
                Début: s.startDate ? new Date(s.startDate).toLocaleDateString('fr-FR') : '',
                Fin: s.endDate ? new Date(s.endDate).toLocaleDateString('fr-FR') : '',
                'Jours restants': s.remainingDays,
                'Prix FCFA': s.effectivePriceFcfa ?? s.planPriceFcfa ?? '',
                'Sessions utilisées': s.sessionsUsed,
              })))}
            >
              CSV
            </Button>
            <Link to="/subscriptions/plans">
              <Button variant="secondary" size="sm">
                <CreditCard size={14} className="mr-1" /> Plans tarifaires
              </Button>
            </Link>
          </div>
        }
      />

      {/* KPI mini row */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: 'Total',   value: counts.total,   color: 'var(--text-2)' },
          { label: 'Actifs',  value: counts.active,  color: '#4ade80' },
          { label: 'Expirés', value: counts.expired, color: '#f87171' },
        ].map(k => (
          <div key={k.label} className="glass-card p-4 text-center">
            <p className="text-[10px] font-bold uppercase tracking-widest mb-1" style={{ color: 'var(--text-3)' }}>
              {k.label}
            </p>
            <p className="text-2xl font-black" style={{ color: k.color }}>{k.value}</p>
          </div>
        ))}
      </div>

      {/* Pending claims */}
      <div ref={pendingRef}>
        <PendingClaimsSection tenantId={tenantId} onToast={showToast} />
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 items-center">
        <div className="relative">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/30" />
          <input
            className="input-field pl-10 h-9 text-sm w-52"
            placeholder="Client, plan…"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
        <div className="flex gap-1.5 flex-wrap">
          {STATUS_FILTERS.map(s => (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold transition-all duration-150"
              style={{
                background: statusFilter === s ? 'rgba(34,211,238,0.12)' : 'rgba(var(--ink-rgb),0.05)',
                color:      statusFilter === s ? '#22d3ee'                : 'rgba(var(--ink-rgb),0.45)',
                border:     statusFilter === s ? '1px solid rgba(34,211,238,0.3)' : '1px solid rgba(var(--ink-rgb),0.07)',
              }}
            >
              {s === 'TOUS' ? 'Tous' : s}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <Card padding="none">
        {isLoading ? (
          <div className="flex items-center justify-center py-16">
            <Spinner size="lg" className="text-[#22d3ee]" />
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<CreditCard size={22} />}
            title="Aucun abonnement trouvé"
            description="Ajoutez des abonnements depuis la fiche client."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr style={{ borderBottom: '1px solid rgba(var(--ink-rgb),0.07)' }}>
                  {['Client', 'Plan', 'Statut', 'Jours restants', 'Début', 'Fin', 'Actions'].map(h => (
                    <th key={h} className="text-left px-5 py-3 text-[10px] font-bold uppercase tracking-widest text-white/25">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map(s => (
                  <tr
                    key={s.id}
                    className="transition-colors hover:bg-white/2"
                    style={{ borderBottom: '1px solid rgba(var(--ink-rgb),0.04)' }}
                  >
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-2.5">
                        <Avatar name={s.clientName ?? '?'} size="sm" />
                        <span className="text-sm font-semibold text-white">
                          {s.clientName ?? s.clientId}
                        </span>
                      </div>
                    </td>
                    <td className="px-5 py-3">
                      <span className="text-sm text-white/70">{s.planName ?? '—'}</span>
                    </td>
                    <td className="px-5 py-3">
                      <Badge variant={statusVariant(s.status)}>{s.status}</Badge>
                    </td>
                    <td className="px-5 py-3">
                      {s.status === 'ACTIVE' ? (
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold" style={{ color: daysColor(s.remainingDays) }}>
                            {s.remainingDays ?? 0}j
                          </span>
                          <div className="w-20 h-1.5 rounded-full overflow-hidden" style={{ background: 'rgba(var(--ink-rgb),0.08)' }}>
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${Math.min(100, ((s.remainingDays ?? 0) / (s.totalDays ?? 30)) * 100)}%`,
                                background: daysColor(s.remainingDays),
                              }}
                            />
                          </div>
                        </div>
                      ) : (
                        <span className="text-xs text-white/25">—</span>
                      )}
                    </td>
                    <td className="px-5 py-3 text-xs text-white/40">
                      {s.startDate ? new Date(s.startDate).toLocaleDateString('fr-FR') : '—'}
                    </td>
                    <td className="px-5 py-3 text-xs text-white/40">
                      {s.endDate ? new Date(s.endDate).toLocaleDateString('fr-FR') : '—'}
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-1.5">
                        {s.status === 'ACTIVE' && (
                          <button
                            title="Suspendre"
                            onClick={() => suspendMutation.mutate(s.id)}
                            disabled={suspendMutation.isPending}
                            className="w-7 h-7 flex items-center justify-center rounded-lg transition-colors"
                            style={{ background: 'rgba(251,146,60,0.1)', color: '#fb923c' }}
                          >
                            {suspendMutation.isPending
                              ? <Spinner size="sm" />
                              : <PauseCircle size={14} />}
                          </button>
                        )}
                        {s.status === 'SUSPENDED' && (
                          <button
                            title="Réactiver"
                            onClick={() => reactivateMutation.mutate(s.id)}
                            disabled={reactivateMutation.isPending}
                            className="w-7 h-7 flex items-center justify-center rounded-lg transition-colors"
                            style={{ background: 'rgba(74,222,128,0.1)', color: '#4ade80' }}
                          >
                            {reactivateMutation.isPending
                              ? <Spinner size="sm" />
                              : <PlayCircle size={14} />}
                          </button>
                        )}
                        {s.status === 'EXPIRED' && (
                          <button
                            title="Renouveler"
                            onClick={() => setRenewSub(s)}
                            className="w-7 h-7 flex items-center justify-center rounded-lg transition-colors"
                            style={{ background: 'rgba(34,211,238,0.1)', color: '#22d3ee' }}
                          >
                            <RefreshCw size={14} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
