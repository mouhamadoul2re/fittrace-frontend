import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { DollarSign, Filter, TrendingUp, Download, Check } from 'lucide-react';
import { useAuthStore } from '../../store/auth.store';
import { PageHeader } from '../../components/ui/PageHeader';
import { Card } from '../../components/ui/Card';
import { Badge, statusVariant } from '../../components/ui/Badge';
import { StatCard } from '../../components/ui/StatCard';
import { EmptyState } from '../../components/ui/EmptyState';
import { Spinner } from '../../components/ui/Spinner';
import { Button } from '../../components/ui/Button';
import { exportCSV } from '../../lib/csv';
import api from '../../lib/api';
import type { Payment } from '../../types';

const PERIOD_FILTERS = [
  { label: 'Tout', value: 'all' },
  { label: 'Ce mois', value: 'month' },
  { label: 'Cette semaine', value: 'week' },
  { label: 'Aujourd\'hui', value: 'today' },
] as const;

type Period = (typeof PERIOD_FILTERS)[number]['value'];

function isInPeriod(dateStr: string, period: Period): boolean {
  const d = new Date(dateStr);
  const now = new Date();
  if (period === 'all') return true;
  if (period === 'today') {
    return d.toDateString() === now.toDateString();
  }
  if (period === 'week') {
    const weekAgo = new Date(now);
    weekAgo.setDate(now.getDate() - 7);
    return d >= weekAgo;
  }
  if (period === 'month') {
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  }
  return true;
}

const PROVIDER_LABELS: Record<string, string> = {
  WAVE: 'Wave',
  ORANGE_MONEY: 'Orange Money',
};

export default function PaymentHistoryPage() {
  const { user } = useAuthStore();
  const tenantId = user?.tenantId ?? '';
  const [period, setPeriod] = useState<Period>('month');
  const queryClient = useQueryClient();

  const { data: payments, isLoading } = useQuery({
    queryKey: ['payments', tenantId],
    queryFn: () => api.get<Payment[]>(`/payments/api/v1/payments/tenant/${tenantId}`).then(r => r.data),
    enabled: !!tenantId,
  });

  const confirmMutation = useMutation({
    mutationFn: (paymentId: string) => api.post(`/payments/api/v1/payments/${paymentId}/confirm-manual`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['payments', tenantId] }),
  });

  const filtered = useMemo(
    () => (payments ?? []).filter(p => isInPeriod(p.createdAt, period)),
    [payments, period]
  );

  const totalRevenue = useMemo(
    () => filtered.filter(p => p.status === 'COMPLETED').reduce((s, p) => s + p.amountFcfa, 0),
    [filtered]
  );

  const completedCount = filtered.filter(p => p.status === 'COMPLETED').length;
  const pendingCount = filtered.filter(p => p.status === 'PENDING').length;

  return (
    <div className="animate-in space-y-5">
      <PageHeader
        title="Historique des paiements"
        subtitle="Suivi des transactions de votre salle"
        action={
          <Button
            variant="secondary"
            size="sm"
            icon={<Download size={14} />}
            onClick={() => exportCSV(`paiements_${new Date().toISOString().slice(0,10)}.csv`, filtered.map(p => ({
              Client: p.clientName ?? p.clientId,
              Montant_FCFA: p.amountFcfa,
              Méthode: p.provider,
              Statut: p.status,
              Référence: p.providerRef ?? '',
              Date: new Date(p.createdAt).toLocaleDateString('fr-FR'),
            })))}
          >
            Exporter CSV
          </Button>
        }
      />

      {/* Period filter */}
      <div className="flex gap-1.5 flex-wrap">
        {PERIOD_FILTERS.map(f => (
          <button
            key={f.value}
            onClick={() => setPeriod(f.value)}
            className={[
              'px-3 h-8 rounded-xl text-xs font-medium transition-all duration-150 flex items-center gap-1.5',
              period === f.value
                ? 'bg-[var(--accent)] text-white'
                : 'bg-[rgba(var(--ink-rgb),0.04)] border border-[var(--border)] text-[var(--text-2)] hover:text-[var(--text)]',
            ].join(' ')}
          >
            {f.value === 'all' && <Filter size={11} />}
            {f.label}
          </button>
        ))}
      </div>

      {/* KPI */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          icon={<DollarSign size={18} />}
          label="Revenus (complétés)"
          value={`${totalRevenue.toLocaleString('fr-FR')} FCFA`}
          loading={isLoading}
        />
        <StatCard
          icon={<TrendingUp size={18} />}
          label="Paiements complétés"
          value={completedCount}
          iconColor="text-[#6ee7b7]"
          loading={isLoading}
        />
        <StatCard
          icon={<DollarSign size={18} />}
          label="En attente"
          value={pendingCount}
          iconColor="text-[#fcd34d]"
          loading={isLoading}
        />
      </div>

      {/* Table */}
      <Card padding="none">
        {isLoading ? (
          <div className="flex items-center justify-center py-16">
            <Spinner size="lg" className="text-[var(--accent)]" />
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<DollarSign size={22} />}
            title="Aucun paiement trouvé"
            description="Les paiements apparaîtront ici une fois effectués."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-[var(--border)]">
                  <th className="text-left px-5 py-3 text-xs font-medium text-[var(--text-3)] uppercase tracking-wide">Client</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-[var(--text-3)] uppercase tracking-wide">Montant</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-[var(--text-3)] uppercase tracking-wide hidden sm:table-cell">Méthode</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-[var(--text-3)] uppercase tracking-wide">Statut</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-[var(--text-3)] uppercase tracking-wide hidden md:table-cell">Date</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-[var(--text-3)] uppercase tracking-wide" />
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {filtered.map(p => (
                  <tr key={p.id} className="hover:bg-[rgba(var(--ink-rgb),0.02)] transition-colors">
                    <td className="px-5 py-3 text-sm text-[var(--text)]">
                      {p.clientName ?? <span className="text-[var(--text-3)] font-mono text-xs">{p.clientId.slice(0, 12)}…</span>}
                    </td>
                    <td className="px-4 py-3 text-sm font-medium text-[var(--text)]">
                      {p.amountFcfa.toLocaleString('fr-FR')} <span className="text-[var(--text-3)] text-xs">FCFA</span>
                    </td>
                    <td className="px-4 py-3 text-sm text-[var(--text-2)] hidden sm:table-cell">
                      {PROVIDER_LABELS[p.provider] ?? p.provider}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={statusVariant(p.status)}>{p.status}</Badge>
                    </td>
                    <td className="px-4 py-3 text-sm text-[var(--text-3)] hidden md:table-cell">
                      {new Date(p.createdAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })}
                    </td>
                    <td className="px-4 py-3">
                      {p.status === 'PENDING' && (
                        <Button
                          variant="secondary"
                          size="sm"
                          icon={<Check size={13} />}
                          loading={confirmMutation.isPending && confirmMutation.variables === p.id}
                          onClick={() => confirmMutation.mutate(p.id)}
                        >
                          Marquer reçu
                        </Button>
                      )}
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
