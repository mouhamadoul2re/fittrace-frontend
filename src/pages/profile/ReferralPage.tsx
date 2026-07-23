import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Gift, Copy, Check, MessageCircle } from 'lucide-react';
import { useAuthStore } from '../../store/auth.store';
import { PageHeader } from '../../components/ui/PageHeader';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Avatar } from '../../components/ui/Avatar';
import { EmptyState } from '../../components/ui/EmptyState';
import api from '../../lib/api';
import { resolveLogoUrl } from '../../lib/media';
import type { Client } from '../../types';

/**
 * Programme de parrainage (écran 13) — extrait de ProfilePage.tsx en page dédiée, avec un bouton
 * de partage WhatsApp en plus du bouton copier existant.
 */
export default function ReferralPage() {
  const { user } = useAuthStore();
  const tenantId = user?.tenantId ?? '';
  const [copied, setCopied] = useState(false);

  const { data: clientProfile } = useQuery<Client>({
    queryKey: ['my-client-profile', user?.id, tenantId],
    queryFn: () => api.get<Client>(`/clients/api/v1/clients/by-user?userId=${user?.id}&tenantId=${tenantId}`).then(r => r.data),
    enabled: !!user?.id && !!tenantId,
    retry: false,
  });
  const myClientId = clientProfile?.id ?? '';

  const { data: referrals } = useQuery<Client[]>({
    queryKey: ['my-referrals', myClientId],
    queryFn: () => api.get<Client[]>(`/clients/api/v1/clients/${myClientId}/referrals`).then(r => r.data),
    enabled: !!myClientId,
  });

  function copyReferralCode() {
    if (!clientProfile?.referralCode) return;
    navigator.clipboard.writeText(clientProfile.referralCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function shareOnWhatsApp() {
    if (!clientProfile?.referralCode) return;
    const text = `Rejoins-moi sur FitTrace avec mon code de parrainage : ${clientProfile.referralCode}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
  }

  return (
    <div className="animate-in max-w-lg mx-auto space-y-3">
      <PageHeader title="Mon parrainage" subtitle="Partage ce code avec tes proches" />

      {clientProfile?.referralCode ? (
        <Card padding="md">
          <div className="flex items-center gap-2 mb-4">
            <div className="flex-1 px-4 py-3 rounded-xl font-mono text-base font-bold tracking-widest text-center bg-[var(--surface-2)] text-[var(--accent)]">
              {clientProfile.referralCode}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 mb-5">
            <Button
              variant="secondary"
              size="sm"
              icon={<MessageCircle size={14} />}
              onClick={shareOnWhatsApp}
              className="!bg-[rgba(74,222,128,0.12)] !text-[#4ade80] !border-[rgba(74,222,128,0.25)]"
            >
              WhatsApp
            </Button>
            <Button variant="secondary" size="sm" icon={copied ? <Check size={13} /> : <Copy size={13} />} onClick={copyReferralCode}>
              {copied ? 'Copié' : 'Copier'}
            </Button>
          </div>

          {referrals && referrals.length > 0 ? (
            <div>
              <p className="text-xs font-semibold text-[var(--text-2)] mb-2">
                {referrals.length} filleul{referrals.length > 1 ? 's' : ''}
              </p>
              <div className="space-y-1.5">
                {referrals.map(r => (
                  <div key={r.id} className="flex items-center gap-2.5 px-3 py-2 rounded-lg bg-[var(--surface-2)]">
                    <Avatar name={r.fullName} size="sm" src={resolveLogoUrl(r.photoUrl)} />
                    <span className="text-sm text-[var(--text)]">{r.fullName}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <EmptyState title="Aucun filleul encore" description="Partage ton code pour commencer." />
          )}
        </Card>
      ) : (
        <Card padding="lg" className="text-center">
          <Gift size={32} className="mx-auto mb-3" style={{ color: 'var(--text-3)' }} />
          <p className="text-sm" style={{ color: 'var(--text-2)' }}>Programme de parrainage indisponible pour le moment.</p>
        </Card>
      )}
    </div>
  );
}
