import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { LogOut } from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Avatar } from '../../components/ui/Avatar';
import { Spinner } from '../../components/ui/Spinner';
import { Button } from '../../components/ui/Button';
import { ReasonPromptModal } from '../../components/ReasonPromptModal';
import api from '../../lib/api';
import { resolveLogoUrl } from '../../lib/media';
import type { Client } from '../../types';

/** Demandes de départ (client → "Quitter la salle"), en attente de validation du propriétaire. */
export function LeaveRequestsSection({ tenantId, onToast }: { tenantId: string; onToast: (msg: string, type: 'success' | 'error') => void }) {
  const qc = useQueryClient();
  const [rejectPrompt, setRejectPrompt] = useState<Client | null>(null);

  const { data: requests, isLoading } = useQuery({
    queryKey: ['leave-requests', tenantId],
    queryFn: () =>
      api.get<Client[]>(`/clients/api/v1/tenants/${tenantId}/clients?status=LEAVE_REQUESTED`)
        .then(r => r.data),
    enabled: !!tenantId,
  });

  const approveMutation = useMutation({
    mutationFn: (id: string) =>
      api.patch(`/clients/api/v1/clients/${id}/leave/approve?tenantId=${tenantId}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['leave-requests', tenantId] });
      onToast('Départ validé — le client a quitté la salle', 'success');
    },
    onError: () => onToast('Erreur lors de la validation du départ', 'error'),
  });

  const rejectMutation = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      api.patch(`/clients/api/v1/clients/${id}/leave/reject?tenantId=${tenantId}&reason=${encodeURIComponent(reason)}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['leave-requests', tenantId] });
      onToast('Demande de départ refusée — le client reste actif', 'success');
      setRejectPrompt(null);
    },
    onError: () => onToast('Erreur lors du refus', 'error'),
  });

  if (!requests || requests.length === 0) return null;

  return (
    <Card padding="none">
      <div className="px-5 py-4" style={{ borderBottom: '1px solid rgba(var(--ink-rgb),0.07)' }}>
        <div className="flex items-center gap-2">
          <LogOut size={15} className="text-[#a78bfa]" />
          <h3 className="text-sm font-semibold text-white">Demandes de départ</h3>
          <span
            className="ml-1 px-2 py-0.5 rounded-full text-[10px] font-bold"
            style={{ background: 'rgba(167,139,250,0.12)', color: '#a78bfa' }}
          >
            {requests.length}
          </span>
        </div>
      </div>
      {isLoading ? (
        <div className="flex items-center justify-center py-8">
          <Spinner size="md" className="text-[#a78bfa]" />
        </div>
      ) : (
        <div className="divide-y" style={{ borderColor: 'rgba(var(--ink-rgb),0.05)' }}>
          {requests.map(c => (
            <div key={c.id} className="flex items-center justify-between px-5 py-3 gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <Avatar name={c.fullName} size="sm" src={resolveLogoUrl(c.photoUrl)} />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white truncate">{c.fullName}</p>
                  <p className="text-xs text-white/40">{c.phone}</p>
                </div>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setRejectPrompt(c)}
                >
                  Refuser
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  loading={approveMutation.isPending && approveMutation.variables === c.id}
                  onClick={() => approveMutation.mutate(c.id)}
                >
                  Valider
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {rejectPrompt && (
        <ReasonPromptModal
          open={!!rejectPrompt}
          onClose={() => setRejectPrompt(null)}
          variant="danger"
          loading={rejectMutation.isPending}
          title="Refuser le départ"
          description={`${rejectPrompt.fullName} — ${rejectPrompt.phone}`}
          confirmLabel="Refuser"
          onConfirm={reason => rejectMutation.mutate({ id: rejectPrompt.id, reason })}
        />
      )}
    </Card>
  );
}
