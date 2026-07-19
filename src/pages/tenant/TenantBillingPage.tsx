import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { CreditCard, CheckCircle2, Clock, AlertTriangle, Calendar, DollarSign } from 'lucide-react';
import { useAuthStore } from '../../store/auth.store';
import { PageHeader } from '../../components/ui/PageHeader';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Spinner } from '../../components/ui/Spinner';
import api from '../../lib/api';
import type { Tenant } from '../../types';

const STATUS_CONFIG: Record<string, { label: string; variant: 'active' | 'pending_validation' | 'warning' | 'suspended'; icon: React.ReactNode }> = {
  UP_TO_DATE: { label: 'À jour', variant: 'active', icon: <CheckCircle2 size={14} /> },
  PENDING_VALIDATION: { label: 'En attente de validation', variant: 'pending_validation', icon: <Clock size={14} /> },
  LATE: { label: 'Paiement en retard', variant: 'warning', icon: <AlertTriangle size={14} /> },
  SUSPENDED: { label: 'Compte suspendu', variant: 'suspended', icon: <AlertTriangle size={14} /> },
};

export default function TenantBillingPage() {
  const { user } = useAuthStore();
  const qc = useQueryClient();
  const tenantId = user?.tenantId ?? '';

  const { data: tenant, isLoading } = useQuery<Tenant>({
    queryKey: ['tenant-billing', tenantId],
    queryFn: () => api.get<Tenant>(`/tenants/api/v1/tenants/${tenantId}`).then(r => r.data),
    enabled: !!tenantId,
  });

  const [declaredAmount, setDeclaredAmount] = useState('');

  useEffect(() => {
    if (tenant?.platformMonthlyFee != null) setDeclaredAmount(String(tenant.platformMonthlyFee));
  }, [tenant?.platformMonthlyFee]);

  const claimMutation = useMutation({
    mutationFn: () => api.post(`/tenants/api/v1/tenants/${tenantId}/platform-billing/claim?declaredAmountFcfa=${Number(declaredAmount)}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['tenant-billing', tenantId] }),
  });

  if (isLoading) {
    return (
      <div className="animate-in max-w-2xl">
        <PageHeader title="Mon abonnement plateforme" />
        <Card className="flex items-center justify-center py-16"><Spinner size="lg" /></Card>
      </div>
    );
  }

  const status = tenant?.platformBillingStatus ?? 'UP_TO_DATE';
  const cfg = STATUS_CONFIG[status] ?? STATUS_CONFIG.UP_TO_DATE;
  const canClaim = status === 'LATE' || status === 'SUSPENDED';

  return (
    <div className="animate-in max-w-2xl space-y-4">
      <PageHeader title="Mon abonnement plateforme" subtitle="Facturation FitTrace pour votre salle" />

      {status === 'SUSPENDED' && (
        <div className="flex items-start gap-3 p-4 rounded-2xl" style={{ background: 'rgba(248,113,113,0.08)', border: '1px solid rgba(248,113,113,0.25)' }}>
          <AlertTriangle size={18} className="text-[#f87171] flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-bold text-[#f87171]">Compte suspendu pour impayé</p>
            <p className="text-xs mt-1" style={{ color: 'var(--text-2)' }}>
              L'accès à la gestion de votre salle (clients, abonnements, contrôle d'accès, paiements, cours collectifs) est bloqué.
              Vos clients ne sont pas affectés et peuvent toujours badger normalement. Réglez votre facture ci-dessous pour rétablir l'accès.
            </p>
          </div>
        </div>
      )}
      {status === 'LATE' && (
        <div className="flex items-start gap-3 p-4 rounded-2xl" style={{ background: 'rgba(251,146,60,0.08)', border: '1px solid rgba(251,146,60,0.2)' }}>
          <AlertTriangle size={18} className="text-[#fb923c] flex-shrink-0 mt-0.5" />
          <p className="text-sm" style={{ color: 'var(--text)' }}>
            Votre paiement plateforme est en retard. Réglez-le rapidement pour éviter une suspension de votre accès de gestion.
          </p>
        </div>
      )}
      {status === 'PENDING_VALIDATION' && (
        <div className="flex items-start gap-3 p-4 rounded-2xl" style={{ background: 'rgba(167,139,250,0.08)', border: '1px solid rgba(167,139,250,0.2)' }}>
          <Clock size={18} className="text-[#a78bfa] flex-shrink-0 mt-0.5" />
          <p className="text-sm" style={{ color: 'var(--text)' }}>
            Votre déclaration de paiement a été transmise. Elle sera confirmée prochainement par l'équipe FitTrace.
          </p>
        </div>
      )}

      <Card>
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2">
            <CreditCard size={16} style={{ color: 'var(--text-2)' }} />
            <p className="text-sm font-bold" style={{ color: 'var(--text)' }}>Plan {tenant?.platformPlan ?? '—'}</p>
          </div>
          <Badge variant={cfg.variant}>
            <span className="flex items-center gap-1">{cfg.icon} {cfg.label}</span>
          </Badge>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl p-3.5" style={{ background: 'var(--surface-2)' }}>
            <p className="text-[10px] font-bold uppercase tracking-wider flex items-center gap-1" style={{ color: 'var(--text-3)' }}>
              <DollarSign size={11} /> Tarif mensuel
            </p>
            <p className="text-lg font-black mt-1" style={{ color: 'var(--text)' }}>
              {tenant?.platformMonthlyFee != null ? `${tenant.platformMonthlyFee.toLocaleString('fr-FR')} FCFA` : '—'}
            </p>
          </div>
          <div className="rounded-xl p-3.5" style={{ background: 'var(--surface-2)' }}>
            <p className="text-[10px] font-bold uppercase tracking-wider flex items-center gap-1" style={{ color: 'var(--text-3)' }}>
              <Calendar size={11} /> Prochaine échéance
            </p>
            <p className="text-lg font-black mt-1" style={{ color: 'var(--text)' }}>
              {tenant?.platformNextBillingDate ? new Date(tenant.platformNextBillingDate).toLocaleDateString('fr-FR') : '—'}
            </p>
          </div>
        </div>

        {canClaim && (
          <div className="mt-5 pt-4" style={{ borderTop: '1px solid var(--border)' }}>
            <p className="text-xs mb-3" style={{ color: 'var(--text-2)' }}>
              Réglez votre facture auprès de l'équipe FitTrace (Wave, Orange Money ou virement), puis déclarez votre paiement ci-dessous.
            </p>
            <div className="flex items-end gap-3">
              <div className="flex-1 max-w-[200px]">
                <Input
                  label="Montant payé (FCFA)"
                  type="number"
                  value={declaredAmount}
                  onChange={e => setDeclaredAmount(e.target.value)}
                />
              </div>
              <Button
                variant="primary"
                loading={claimMutation.isPending}
                disabled={!declaredAmount || Number(declaredAmount) <= 0}
                onClick={() => claimMutation.mutate()}
              >
                J'ai payé
              </Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
