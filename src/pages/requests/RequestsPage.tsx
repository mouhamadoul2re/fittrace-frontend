import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Inbox } from 'lucide-react';
import { useAuthStore } from '../../store/auth.store';
import { PageHeader } from '../../components/ui/PageHeader';
import { EmptyState } from '../../components/ui/EmptyState';
import api from '../../lib/api';
import type { Client, Subscription, SubscriptionPlan } from '../../types';
import { JoinRequestsSection } from './JoinRequestsSection';
import { LeaveRequestsSection } from './LeaveRequestsSection';
import { PendingClaimsSection } from './PendingClaimsSection';
import { PendingPaymentsSection } from './PendingPaymentsSection';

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

export default function RequestsPage() {
  const { user } = useAuthStore();
  const tenantId = user?.tenantId ?? '';
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' } | null>(null);
  const showToast = (msg: string, type: 'success' | 'error' = 'success') => setToast({ msg, type });

  const { data: joinRequests } = useQuery({
    queryKey: ['join-requests', tenantId],
    queryFn: () => api.get<Client[]>(`/clients/api/v1/tenants/${tenantId}/clients?status=JOIN_REQUESTED`).then(r => r.data),
    enabled: !!tenantId,
  });

  const { data: leaveRequests } = useQuery({
    queryKey: ['leave-requests', tenantId],
    queryFn: () => api.get<Client[]>(`/clients/api/v1/tenants/${tenantId}/clients?status=LEAVE_REQUESTED`).then(r => r.data),
    enabled: !!tenantId,
  });

  const { data: pendingClaims } = useQuery({
    queryKey: ['pending-claims', tenantId],
    queryFn: () => api.get<Subscription[]>(`/subscriptions/api/v1/subscriptions/pending-claims?tenantId=${tenantId}`).then(r => r.data),
    enabled: !!tenantId,
  });

  const { data: payments } = useQuery({
    queryKey: ['payments', tenantId],
    queryFn: () => api.get<{ status: string }[]>(`/payments/api/v1/payments/tenant/${tenantId}`).then(r => r.data),
    enabled: !!tenantId,
  });
  const pendingPaymentsCount = (payments ?? []).filter(p => p.status === 'PENDING').length;

  /* Tous les plans (actifs + archivés) : une demande en attente peut référencer un plan désactivé
     depuis — nécessaire pour afficher le type (Mensuel/À la séance) de chaque demande. */
  const { data: plans } = useQuery({
    queryKey: ['tenant-plans-all', tenantId],
    queryFn: () => api.get<SubscriptionPlan[]>(`/subscriptions/api/v1/tenants/${tenantId}/plans`).then(r => r.data),
    enabled: !!tenantId,
  });

  const totalPending = (joinRequests?.length ?? 0) + (leaveRequests?.length ?? 0) + (pendingClaims?.length ?? 0) + pendingPaymentsCount;

  return (
    <div className="space-y-5">
      {toast && <Toast msg={toast.msg} type={toast.type} onDone={() => setToast(null)} />}

      <PageHeader title="Demandes" subtitle="Demandes de vos clients en attente de votre validation" />

      <JoinRequestsSection tenantId={tenantId} onToast={showToast} />
      <PendingPaymentsSection tenantId={tenantId} onToast={showToast} plans={plans} />
      <LeaveRequestsSection tenantId={tenantId} onToast={showToast} />
      <PendingClaimsSection tenantId={tenantId} onToast={showToast} plans={plans} />

      {totalPending === 0 && (
        <EmptyState
          icon={<Inbox size={28} />}
          title="Aucune demande en attente"
          description="Les demandes de départ et de validation de paiement de vos clients apparaîtront ici."
        />
      )}
    </div>
  );
}
