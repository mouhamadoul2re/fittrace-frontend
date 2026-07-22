import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { UserPlus } from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Avatar } from '../../components/ui/Avatar';
import { Spinner } from '../../components/ui/Spinner';
import { Button } from '../../components/ui/Button';
import { ReasonPromptModal } from '../../components/ReasonPromptModal';
import api from '../../lib/api';
import { resolveLogoUrl } from '../../lib/media';
import type { Client } from '../../types';

/** Demandes d'adhésion (client rejoint la salle), en attente de validation du propriétaire. */
export function JoinRequestsSection({ tenantId, onToast }: { tenantId: string; onToast: (msg: string, type: 'success' | 'error') => void }) {
  const qc = useQueryClient();
  const [prompt, setPrompt] = useState<{ client: Client; action: 'approve' | 'reject' } | null>(null);

  const { data: requests, isLoading } = useQuery({
    queryKey: ['join-requests', tenantId],
    queryFn: () =>
      api.get<Client[]>(`/clients/api/v1/tenants/${tenantId}/clients?status=JOIN_REQUESTED`)
        .then(r => r.data),
    enabled: !!tenantId,
  });

  const approveMutation = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      api.patch(`/clients/api/v1/clients/${id}/join/approve?tenantId=${tenantId}&reason=${encodeURIComponent(reason)}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['join-requests', tenantId] });
      onToast('Adhésion validée — le client est maintenant actif', 'success');
      setPrompt(null);
    },
    onError: () => onToast('Erreur lors de la validation de l\'adhésion', 'error'),
  });

  const rejectMutation = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      api.patch(`/clients/api/v1/clients/${id}/join/reject?tenantId=${tenantId}&reason=${encodeURIComponent(reason)}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['join-requests', tenantId] });
      onToast('Demande d\'adhésion refusée', 'success');
      setPrompt(null);
    },
    onError: () => onToast('Erreur lors du refus', 'error'),
  });

  if (!requests || requests.length === 0) return null;

  return (
    <Card padding="none">
      <div className="px-5 py-4" style={{ borderBottom: '1px solid rgba(var(--ink-rgb),0.07)' }}>
        <div className="flex items-center gap-2">
          <UserPlus size={15} className="text-[#22d3ee]" />
          <h3 className="text-sm font-semibold text-white">Demandes d'adhésion</h3>
          <span
            className="ml-1 px-2 py-0.5 rounded-full text-[10px] font-bold"
            style={{ background: 'rgba(34,211,238,0.12)', color: '#22d3ee' }}
          >
            {requests.length}
          </span>
        </div>
      </div>
      {isLoading ? (
        <div className="flex items-center justify-center py-8">
          <Spinner size="md" className="text-[#22d3ee]" />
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
                  onClick={() => setPrompt({ client: c, action: 'reject' })}
                >
                  Refuser
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => setPrompt({ client: c, action: 'approve' })}
                >
                  Valider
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
          loading={approveMutation.isPending || rejectMutation.isPending}
          title={prompt.action === 'approve' ? 'Valider l\'adhésion' : 'Refuser l\'adhésion'}
          description={`${prompt.client.fullName} — ${prompt.client.phone}`}
          confirmLabel={prompt.action === 'approve' ? 'Valider' : 'Refuser'}
          onConfirm={reason => {
            if (prompt.action === 'approve') approveMutation.mutate({ id: prompt.client.id, reason });
            else rejectMutation.mutate({ id: prompt.client.id, reason });
          }}
        />
      )}
    </Card>
  );
}
