import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ClipboardCheck, Calendar, DollarSign, MessageSquareText, Wallet } from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Avatar } from '../../components/ui/Avatar';
import { Spinner } from '../../components/ui/Spinner';
import { Button } from '../../components/ui/Button';
import { ReasonPromptModal } from '../../components/ReasonPromptModal';
import api from '../../lib/api';
import type { Subscription } from '../../types';

const REQUEST_LABELS: Record<string, string> = {
  NEW: 'Nouvel abonnement',
  RENEW: 'Renouvellement',
  UPGRADE: 'Upgrade',
  DOWNGRADE: 'Downgrade',
  CANCEL: 'Résiliation',
};

/** Demandes de validation manuelle de paiement (client → "J'ai payé"). */
export function PendingClaimsSection({ tenantId, onToast }: { tenantId: string; onToast: (msg: string, type: 'success' | 'error') => void }) {
  const qc = useQueryClient();
  const [prompt, setPrompt] = useState<{ claim: Subscription; action: 'validate' | 'reject' } | null>(null);

  const { data: claims, isLoading } = useQuery({
    queryKey: ['pending-claims', tenantId],
    queryFn: () =>
      api.get<Subscription[]>(`/subscriptions/api/v1/subscriptions/pending-claims?tenantId=${tenantId}`)
        .then(r => r.data),
    enabled: !!tenantId,
  });

  const validateMutation = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      api.post(`/subscriptions/api/v1/subscriptions/${id}/validate-manual?tenantId=${tenantId}&reason=${encodeURIComponent(reason)}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['pending-claims', tenantId] });
      qc.invalidateQueries({ queryKey: ['subscriptions', tenantId] });
      onToast('Demande validée', 'success');
      setPrompt(null);
    },
    onError: () => onToast('Erreur lors de la validation', 'error'),
  });

  const rejectMutation = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      api.post(`/subscriptions/api/v1/subscriptions/${id}/reject-manual?tenantId=${tenantId}&reason=${encodeURIComponent(reason)}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['pending-claims', tenantId] });
      onToast('Demande refusée', 'success');
      setPrompt(null);
    },
    onError: () => onToast('Erreur lors du refus', 'error'),
  });

  if (!claims || claims.length === 0) return null;

  return (
    <Card padding="none">
      <div className="px-5 py-4" style={{ borderBottom: '1px solid rgba(var(--ink-rgb),0.07)' }}>
        <div className="flex items-center gap-2">
          <ClipboardCheck size={15} className="text-[#22d3ee]" />
          <h3 className="text-sm font-semibold text-white">Demandes de validation manuelle</h3>
          <span
            className="ml-1 px-2 py-0.5 rounded-full text-[10px] font-bold"
            style={{ background: 'rgba(34,211,238,0.12)', color: '#22d3ee' }}
          >
            {claims.length}
          </span>
        </div>
      </div>
      {isLoading ? (
        <div className="flex items-center justify-center py-8">
          <Spinner size="md" className="text-[#22d3ee]" />
        </div>
      ) : (
        <div className="divide-y" style={{ borderColor: 'rgba(var(--ink-rgb),0.05)' }}>
          {claims.map(c => {
            const expected = c.effectivePriceFcfa ?? c.planPriceFcfa;
            const declared = c.declaredAmountFcfa;
            const amount = declared ?? expected;
            const mismatch = declared != null && expected != null && declared !== expected;
            return (
              <div key={c.id} className="px-5 py-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar name={c.clientName ?? '?'} size="sm" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white truncate">{c.clientName ?? c.clientId}</p>
                      <p className="text-xs text-white/40">{c.planName ?? '—'}</p>
                    </div>
                  </div>
                  <Badge variant="warning" className="flex-shrink-0">{REQUEST_LABELS[c.requestType ?? 'NEW']}</Badge>
                </div>

                {/* Détails de la demande : montant, moyen de paiement, date */}
                <div className="flex flex-wrap gap-x-4 gap-y-1.5 mt-3 pl-[42px]">
                  {amount != null && (
                    <span
                      className="flex items-center gap-1.5 text-xs font-semibold"
                      style={{ color: mismatch ? '#facc15' : '#4ade80' }}
                    >
                      <DollarSign size={12} /> {amount.toLocaleString('fr-FR')} FCFA reçus
                    </span>
                  )}
                  {c.paymentMethod && (
                    <span className="flex items-center gap-1.5 text-xs font-semibold text-[#22d3ee]">
                      <Wallet size={12} /> {c.paymentMethod}
                    </span>
                  )}
                  {c.createdAt && (
                    <span className="flex items-center gap-1.5 text-xs text-white/50">
                      <Calendar size={12} />
                      {new Date(c.createdAt).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                    </span>
                  )}
                </div>
                {mismatch && (
                  <div className="mt-2 ml-[42px] text-xs font-semibold" style={{ color: '#facc15' }}>
                    ⚠ Prix attendu {expected!.toLocaleString('fr-FR')} FCFA — {declared! < expected! ? 'paiement partiel' : 'montant supérieur au prix'}, à vérifier avant validation.
                  </div>
                )}
                {c.paymentNote && (
                  <div className="flex items-start gap-1.5 mt-2 ml-[42px] text-xs rounded-lg px-2.5 py-1.5"
                    style={{ background: 'rgba(34,211,238,0.08)', color: 'rgba(255,255,255,0.75)' }}>
                    <MessageSquareText size={12} className="mt-0.5 flex-shrink-0 text-[#22d3ee]" />
                    <span><span className="text-white/40">Référence : </span>{c.paymentNote}</span>
                  </div>
                )}

                <div className="flex items-center justify-end gap-2 mt-3">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setPrompt({ claim: c, action: 'reject' })}
                  >
                    Refuser
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => setPrompt({ claim: c, action: 'validate' })}
                  >
                    Valider
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {prompt && (
        <ReasonPromptModal
          open={!!prompt}
          onClose={() => setPrompt(null)}
          variant={prompt.action === 'reject' ? 'danger' : 'primary'}
          loading={validateMutation.isPending || rejectMutation.isPending}
          title={prompt.action === 'validate' ? 'Valider la demande' : 'Refuser la demande'}
          description={`${prompt.claim.clientName ?? prompt.claim.clientId} — ${prompt.claim.planName ?? REQUEST_LABELS[prompt.claim.requestType ?? 'NEW']}${(prompt.claim.declaredAmountFcfa ?? prompt.claim.effectivePriceFcfa ?? prompt.claim.planPriceFcfa) ? ` — ${(prompt.claim.declaredAmountFcfa ?? prompt.claim.effectivePriceFcfa ?? prompt.claim.planPriceFcfa)!.toLocaleString('fr-FR')} FCFA` : ''}`}
          confirmLabel={prompt.action === 'validate' ? 'Valider' : 'Refuser'}
          onConfirm={reason => {
            if (prompt.action === 'validate') validateMutation.mutate({ id: prompt.claim.id, reason });
            else rejectMutation.mutate({ id: prompt.claim.id, reason });
          }}
        />
      )}
    </Card>
  );
}
