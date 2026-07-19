import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { DollarSign, AlertTriangle, CheckCircle2, Clock, RefreshCw } from 'lucide-react';
import { PageHeader } from '../../components/ui/PageHeader';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Avatar } from '../../components/ui/Avatar';
import { StatCard } from '../../components/ui/StatCard';
import { Spinner } from '../../components/ui/Spinner';
import { EmptyState } from '../../components/ui/EmptyState';
import api from '../../lib/api';
import type { Tenant } from '../../types';

function daysUntil(dateStr?: string): number | undefined {
  if (!dateStr) return undefined;
  return Math.ceil((new Date(dateStr).getTime() - Date.now()) / 86_400_000);
}

function daysColor(days: number | undefined) {
  if (days === undefined) return 'var(--text-3)';
  if (days <= 0) return '#f87171';
  if (days <= 7) return '#fb923c';
  return '#4ade80';
}

export default function AdminBillingPage() {
  const qc = useQueryClient();

  const { data: tenants, isLoading } = useQuery({
    queryKey: ['admin-tenants'],
    queryFn: () => api.get<Tenant[]>('/tenants/api/v1/tenants').then(r => r.data),
  });

  const { data: collected } = useQuery({
    queryKey: ['platform-billing-collected-revenue'],
    queryFn: () => api.get<{ totalFcfa: number; count: number }>('/tenants/api/v1/tenants/platform-billing/collected-revenue').then(r => r.data),
  });

  const validateMutation = useMutation({
    mutationFn: (id: string) => api.post(`/tenants/api/v1/tenants/${id}/platform-billing/validate`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-tenants'] });
      qc.invalidateQueries({ queryKey: ['platform-billing-collected-revenue'] });
    },
  });

  const rejectMutation = useMutation({
    mutationFn: (id: string) => api.post(`/tenants/api/v1/tenants/${id}/platform-billing/reject`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-tenants'] }),
  });

  const upToDate  = (tenants ?? []).filter(t => t.platformBillingStatus === 'UP_TO_DATE').length;
  const pending   = (tenants ?? []).filter(t => t.platformBillingStatus === 'PENDING_VALIDATION').length;
  const late      = (tenants ?? []).filter(t => t.platformBillingStatus === 'LATE').length;
  const suspended = (tenants ?? []).filter(t => t.platformBillingStatus === 'SUSPENDED').length;
  const total     = (tenants ?? []).reduce((s, t) => s + (t.platformMonthlyFee ?? 0), 0);
  const dueSoon   = (tenants ?? []).filter(t => {
    if (t.platformBillingStatus !== 'UP_TO_DATE') return false;
    const d = daysUntil(t.platformNextBillingDate);
    return d !== undefined && d <= 7;
  }).length;

  const STATUS_VARIANT: Record<string, 'active' | 'pending_validation' | 'warning' | 'danger' | 'default'> = {
    UP_TO_DATE: 'active',
    PENDING_VALIDATION: 'pending_validation',
    LATE:       'warning',
    SUSPENDED:  'danger',
  };

  return (
    <div className="animate-in space-y-5">
      <PageHeader title="Facturation" subtitle="Suivi des paiements des salles" />

      <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
        <StatCard icon={<DollarSign size={18} />}   label="Potentiel/mois" value={`${total.toLocaleString('fr-FR')} F`} loading={isLoading} />
        <StatCard icon={<DollarSign size={18} />}   label="Encaissé ce mois" value={collected ? `${collected.totalFcfa.toLocaleString('fr-FR')} F` : '…'} iconColor="text-[#4ade80]" />
        <StatCard icon={<CheckCircle2 size={18} />} label="À jour"         value={isLoading ? '…' : upToDate}   loading={isLoading} iconColor="text-[#4ade80]" />
        <StatCard icon={<Clock size={18} />}        label="À valider"      value={isLoading ? '…' : pending}    loading={isLoading} iconColor="text-[#a78bfa]" />
        <StatCard icon={<Clock size={18} />}        label="En retard"      value={isLoading ? '…' : late}       loading={isLoading} iconColor="text-[#fb923c]" />
        <StatCard icon={<AlertTriangle size={18} />} label="Suspendus"     value={isLoading ? '…' : suspended}  loading={isLoading} iconColor="text-[#f87171]" />
      </div>

      {late + suspended > 0 && (
        <div className="flex items-start gap-3 p-4 rounded-2xl"
          style={{ background: 'rgba(248,113,113,0.07)', border: '1px solid rgba(248,113,113,0.2)' }}>
          <AlertTriangle size={16} className="text-[#f87171] flex-shrink-0 mt-0.5" />
          <p className="text-sm text-white/70">
            <span className="font-semibold text-[#f87171]">{late + suspended} salle(s)</span> avec un paiement en retard ou suspendu.
          </p>
        </div>
      )}

      {dueSoon > 0 && (
        <div className="flex items-start gap-3 p-4 rounded-2xl"
          style={{ background: 'rgba(251,146,60,0.07)', border: '1px solid rgba(251,146,60,0.2)' }}>
          <Clock size={16} className="text-[#fb923c] flex-shrink-0 mt-0.5" />
          <p className="text-sm text-white/70">
            <span className="font-semibold text-[#fb923c]">{dueSoon} salle(s)</span> arrivent à échéance sous 7 jours.
          </p>
        </div>
      )}

      <Card padding="none">
        {isLoading ? (
          <div className="flex items-center justify-center py-16"><Spinner size="lg" className="text-[#22d3ee]" /></div>
        ) : !tenants?.length ? (
          <EmptyState icon={<DollarSign size={22} />} title="Aucune donnée de facturation" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr style={{ borderBottom: '1px solid rgba(var(--ink-rgb),0.07)' }}>
                  {['Salle', 'Plan', 'Frais/mois', 'Statut', 'Prochaine échéance', 'Action'].map(h => (
                    <th key={h} className="text-left px-5 py-3 text-[10px] font-bold uppercase tracking-widest text-white/25">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {tenants.map(t => (
                  <tr key={t.id} className="transition-colors hover:bg-white/2" style={{ borderBottom: '1px solid rgba(var(--ink-rgb),0.04)' }}>
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <Avatar name={t.name} size="sm" />
                        <p className="text-sm font-semibold text-white">{t.name}</p>
                      </div>
                    </td>
                    <td className="px-5 py-3 text-xs font-medium text-white/50">{t.platformPlan ?? '—'}</td>
                    <td className="px-5 py-3 text-sm font-semibold text-white">
                      {t.platformBillingStatus === 'PENDING_VALIDATION' && t.platformDeclaredAmountFcfa != null ? (
                        <span style={{ color: '#a78bfa' }}>{t.platformDeclaredAmountFcfa.toLocaleString('fr-FR')} FCFA déclarés</span>
                      ) : t.platformMonthlyFee ? (
                        `${t.platformMonthlyFee.toLocaleString('fr-FR')} FCFA`
                      ) : '—'}
                    </td>
                    <td className="px-5 py-3">
                      <Badge variant={STATUS_VARIANT[t.platformBillingStatus ?? ''] ?? 'default'}>
                        {t.platformBillingStatus ?? '—'}
                      </Badge>
                    </td>
                    <td className="px-5 py-3 text-xs">
                      {t.platformNextBillingDate ? (
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold" style={{ color: daysColor(daysUntil(t.platformNextBillingDate)) }}>
                            {(() => {
                              const d = daysUntil(t.platformNextBillingDate)!;
                              return d <= 0 ? `en retard de ${Math.abs(d)}j` : `${d}j`;
                            })()}
                          </span>
                          <span className="text-white/30">
                            {new Date(t.platformNextBillingDate).toLocaleDateString('fr-FR')}
                          </span>
                        </div>
                      ) : (
                        <span className="text-white/25">—</span>
                      )}
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-2">
                        {t.platformBillingStatus === 'PENDING_VALIDATION' && (
                          <button
                            onClick={() => rejectMutation.mutate(t.id)}
                            disabled={rejectMutation.isPending || validateMutation.isPending}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all hover:bg-[rgba(248,113,113,0.1)] text-[#f87171] border border-[rgba(248,113,113,0.2)]"
                          >
                            Refuser
                          </button>
                        )}
                        {t.platformBillingStatus !== 'UP_TO_DATE' && (
                          <button
                            onClick={() => validateMutation.mutate(t.id)}
                            disabled={validateMutation.isPending || rejectMutation.isPending}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all hover:bg-[rgba(74,222,128,0.1)] text-[#4ade80] border border-[rgba(74,222,128,0.2)]"
                          >
                            <RefreshCw size={11} /> {t.platformBillingStatus === 'PENDING_VALIDATION' ? 'Valider' : 'Marquer payé'}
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
