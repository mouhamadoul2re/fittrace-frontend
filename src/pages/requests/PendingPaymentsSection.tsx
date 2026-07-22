import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Wallet, Calendar, Tag } from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Avatar } from '../../components/ui/Avatar';
import { Spinner } from '../../components/ui/Spinner';
import { Button } from '../../components/ui/Button';
import { ReasonPromptModal } from '../../components/ReasonPromptModal';
import api from '../../lib/api';
import type { Payment } from '../../types';

const PROVIDER_LABELS: Record<string, string> = {
  WAVE: 'Wave',
  ORANGE_MONEY: 'Orange Money',
};

/** Paiements initiés par un client via l'app (Wave/Orange Money) en attente de confirmation
 * de réception par la salle — aucune passerelle réelle n'étant branchée, l'argent est reçu
 * hors application et doit être confirmé ici avant que la demande d'abonnement n'apparaisse
 * ci-dessous (section "Demandes de validation manuelle"). */
export function PendingPaymentsSection({ tenantId, onToast }: { tenantId: string; onToast: (msg: string, type: 'success' | 'error') => void }) {
  const qc = useQueryClient();
  const [prompt, setPrompt] = useState<{ payment: Payment; action: 'confirm' | 'reject' } | null>(null);

  const { data: payments, isLoading } = useQuery({
    queryKey: ['payments', tenantId],
    queryFn: () => api.get<Payment[]>(`/payments/api/v1/payments/tenant/${tenantId}`).then(r => r.data),
    enabled: !!tenantId,
  });

  const pending = (payments ?? []).filter(p => p.status === 'PENDING');

  const confirmMutation = useMutation({
    mutationFn: ({ paymentId, reason }: { paymentId: string; reason: string }) =>
      api.post(`/payments/api/v1/payments/${paymentId}/confirm-manual?reason=${encodeURIComponent(reason)}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['payments', tenantId] });
      qc.invalidateQueries({ queryKey: ['pending-claims', tenantId] });
      onToast('Paiement confirmé — demande envoyée pour validation', 'success');
      setPrompt(null);
    },
    onError: () => onToast('Erreur lors de la confirmation', 'error'),
  });

  const rejectMutation = useMutation({
    mutationFn: ({ paymentId, reason }: { paymentId: string; reason: string }) =>
      api.post(`/payments/api/v1/payments/${paymentId}/reject-manual?reason=${encodeURIComponent(reason)}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['payments', tenantId] });
      onToast('Paiement refusé', 'success');
      setPrompt(null);
    },
    onError: () => onToast('Erreur lors du refus', 'error'),
  });

  if (!isLoading && pending.length === 0) return null;

  return (
    <Card padding="none">
      <div className="px-5 py-4" style={{ borderBottom: '1px solid rgba(var(--ink-rgb),0.07)' }}>
        <div className="flex items-center gap-2">
          <Wallet size={15} className="text-[#22d3ee]" />
          <h3 className="text-sm font-semibold text-white">Paiements en attente de confirmation</h3>
          {pending.length > 0 && (
            <span
              className="ml-1 px-2 py-0.5 rounded-full text-[10px] font-bold"
              style={{ background: 'rgba(34,211,238,0.12)', color: '#22d3ee' }}
            >
              {pending.length}
            </span>
          )}
        </div>
      </div>
      {isLoading ? (
        <div className="flex items-center justify-center py-8">
          <Spinner size="md" className="text-[#22d3ee]" />
        </div>
      ) : (
        <div className="divide-y" style={{ borderColor: 'rgba(var(--ink-rgb),0.05)' }}>
          {pending.map(p => (
            <div key={p.id} className="px-5 py-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <Avatar name={p.clientName ?? '?'} size="sm" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white truncate">{p.clientName ?? p.clientId}</p>
                  <div className="flex flex-wrap gap-x-3 gap-y-1 mt-0.5">
                    <span className="text-xs font-semibold" style={{ color: '#4ade80' }}>
                      {p.amountFcfa.toLocaleString('fr-FR')} FCFA
                    </span>
                    {p.planName && (
                      <span className="flex items-center gap-1 text-xs font-semibold" style={{ color: 'rgba(var(--ink-rgb),0.55)' }}>
                        <Tag size={11} /> {p.planName}
                      </span>
                    )}
                    <span className="text-xs font-semibold text-[#22d3ee]">
                      {PROVIDER_LABELS[p.provider] ?? p.provider}
                    </span>
                    <span className="flex items-center gap-1 text-xs text-white/50">
                      <Calendar size={11} />
                      {new Date(p.createdAt).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setPrompt({ payment: p, action: 'reject' })}
                >
                  Refuser
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => setPrompt({ payment: p, action: 'confirm' })}
                >
                  Confirmer réception
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {prompt && (
        <ReasonPromptModal
          open={!!prompt}
          onClose={() => setPrompt(null)}
          variant={prompt.action === 'reject' ? 'danger' : 'primary'}
          loading={confirmMutation.isPending || rejectMutation.isPending}
          title={prompt.action === 'confirm' ? 'Confirmer la réception du paiement' : 'Refuser le paiement'}
          description={`${prompt.payment.clientName ?? prompt.payment.clientId} — ${prompt.payment.amountFcfa.toLocaleString('fr-FR')} FCFA${prompt.payment.planName ? ` (${prompt.payment.planName})` : ''} via ${PROVIDER_LABELS[prompt.payment.provider] ?? prompt.payment.provider}`}
          confirmLabel={prompt.action === 'confirm' ? 'Confirmer' : 'Refuser'}
          onConfirm={reason => {
            if (prompt.action === 'confirm') confirmMutation.mutate({ paymentId: prompt.payment.id, reason });
            else rejectMutation.mutate({ paymentId: prompt.payment.id, reason });
          }}
        />
      )}
    </Card>
  );
}
