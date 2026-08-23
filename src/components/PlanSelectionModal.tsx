import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Dumbbell, ArrowRight, Clock, Sparkles, X } from 'lucide-react';
import { Spinner } from './ui/Spinner';
import PlanList from './PlanList';
import PaymentModal from './PaymentModal';
import { resolveLogoUrl } from '../lib/media';
import api from '../lib/api';
import type { Client, SubscriptionPlan, Tenant, PlanPopularity } from '../types';

interface PlanSelectionModalProps {
  userId: string;
  tenantId: string;
  onClose: () => void;
}

export default function PlanSelectionModal({
  userId,
  tenantId,
  onClose,
}: PlanSelectionModalProps) {
  const [selectedPlan, setSelectedPlan] = useState<SubscriptionPlan | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [showPayment, setShowPayment] = useState(false);
  const qc = useQueryClient();

  const { data: gym } = useQuery<Tenant>({
    queryKey: ['tenant', tenantId],
    queryFn: () => api.get<Tenant>(`/tenants/api/v1/tenants/${tenantId}`).then(r => r.data),
    enabled: !!tenantId,
  });

  const { data: clientProfile } = useQuery<Client>({
    queryKey: ['my-client-profile', userId, tenantId],
    queryFn: () => api.get<Client>(`/api/v1/clients/by-user?userId=${userId}&tenantId=${tenantId}`).then(r => r.data),
    enabled: !!userId && !!tenantId,
    retry: false,
  });

  const { data: plans, isLoading } = useQuery<SubscriptionPlan[]>({
    queryKey: ['plans', tenantId, 'active'],
    queryFn: () => api.get<SubscriptionPlan[]>(`/subscriptions/api/v1/tenants/${tenantId}/plans/active`).then(r => r.data),
    enabled: !!tenantId,
  });

  const { data: popularity } = useQuery<PlanPopularity[]>({
    queryKey: ['plan-popularity', tenantId],
    queryFn: () => api.get<PlanPopularity[]>(`/subscriptions/api/v1/tenants/${tenantId}/plans/popularity`).then(r => r.data),
    enabled: !!tenantId,
    retry: false,
  });
  const popularPlanId = (popularity ?? []).reduce<{ id: string; count: number } | null>((best, p) => {
    return !best || p.activeCount > best.count ? { id: p.planId, count: p.activeCount } : best;
  }, null);

  const accent = gym?.primaryColor ?? '#22d3ee';
  const perSession = selectedPlan?.pricingMode === 'PER_SESSION';
  const total = selectedPlan ? (perSession ? selectedPlan.priceFcfa * quantity : selectedPlan.priceFcfa) : 0;

  useEffect(() => {
    if (selectedPlan || !plans || plans.length === 0) return;
    const preferred = popularPlanId?.id ? plans.find(p => p.id === popularPlanId.id) : undefined;
    handlePlanSelect(preferred ?? plans[0]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plans, popularPlanId?.id]);

  function handlePlanSelect(plan: SubscriptionPlan) {
    setSelectedPlan(plan);
    if (plan.pricingMode !== 'PER_SESSION') setQuantity(1);
  }

  async function handlePaymentSuccess() {
    setShowPayment(false);
    if (clientProfile?.id) {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['my-payments', clientProfile.id], refetchType: 'all' }),
        qc.invalidateQueries({ queryKey: ['my-payments-stats', clientProfile.id], refetchType: 'all' }),
        qc.invalidateQueries({ queryKey: ['client-sub', clientProfile.id, tenantId], refetchType: 'all' }),
        qc.invalidateQueries({ queryKey: ['sub-history', clientProfile.id, tenantId], refetchType: 'all' }),
      ]);
    }
    onClose();
  }

  return (
    <>
      {/* Overlay sombre */}
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40"
        onClick={onClose}
      />

      {/* Modal */}
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div
          className="w-full max-w-md bg-[#030407] rounded-3xl flex flex-col max-h-[90vh]"
          style={{
            border: '1px solid rgba(var(--ink-rgb),0.08)',
            boxShadow: '0 20px 60px rgba(0,0,0,0.8)',
          }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-5 py-4 flex-shrink-0 border-b border-white/5">
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 overflow-hidden" style={{ background: gym?.logoUrl ? 'transparent' : `${accent}22`, color: accent }}>
                {gym?.logoUrl ? (
                  <img src={resolveLogoUrl(gym.logoUrl)} alt="" className="w-full h-full object-cover" onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />
                ) : null}
                {!gym?.logoUrl && <Dumbbell size={16} />}
              </div>
              <p className="text-sm font-bold truncate" style={{ color: 'var(--text)' }}>{gym?.name ?? 'Votre salle'}</p>
            </div>
            <button
              onClick={onClose}
              className="w-9 h-9 rounded-xl flex items-center justify-center transition-colors hover:bg-white/5 flex-shrink-0"
              style={{ color: 'var(--text-2)' }}
              title="Fermer"
            >
              <X size={16} />
            </button>
          </div>

          {/* Contenu scrollable */}
          <div className="flex-1 overflow-y-auto min-h-0 px-5 py-6">
            <div className="text-center pb-5">
              <div className="w-12 h-12 rounded-2xl flex items-center justify-center mx-auto mb-3" style={{ background: `${accent}18`, color: accent }}>
                <Sparkles size={22} />
              </div>
              <h1 className="text-xl font-black" style={{ color: 'var(--text)' }}>Bienvenue{clientProfile?.firstName ? `, ${clientProfile.firstName}` : ''}</h1>
              <p className="text-sm mt-1" style={{ color: 'var(--text-2)' }}>Choisissez votre formule pour commencer</p>
            </div>

            {isLoading ? (
              <div className="flex items-center justify-center py-16" style={{ color: accent }}>
                <Spinner size="lg" />
              </div>
            ) : !plans || plans.length === 0 ? (
              <div className="text-center px-6 py-12">
                <p className="text-sm font-bold" style={{ color: 'var(--text)' }}>Aucun plan disponible pour l'instant</p>
                <p className="text-xs mt-1" style={{ color: 'var(--text-2)' }}>{gym?.name ?? 'La salle'} n'a pas encore publié de tarifs. Revenez plus tard.</p>
              </div>
            ) : (
              <>
                <PlanList
                  plans={plans}
                  accent={accent}
                  selectedId={selectedPlan?.id ?? null}
                  onSelect={handlePlanSelect}
                  quantity={quantity}
                  onQuantityChange={setQuantity}
                  popularPlanId={popularPlanId?.id}
                />

                <div className="space-y-2 mt-5">
                  {gym?.openingHours && (
                    <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--text-3)' }}>
                      <Clock size={13} style={{ color: accent }} />
                      Salle ouverte {gym.openingHours}
                    </div>
                  )}
                  {gym?.address && (
                    <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--text-3)' }}>
                      <span style={{ color: accent }}>📍</span>
                      {gym.address}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>

          {/* CTA fixe en bas */}
          {plans && plans.length > 0 && (
            <div className="px-5 pb-5 pt-4 flex-shrink-0 border-t border-white/5" style={{ background: 'var(--bg)' }}>
              <button
                onClick={() => setShowPayment(true)}
                disabled={!clientProfile?.id || !selectedPlan}
                className="w-full flex items-center justify-center gap-2 py-4 text-sm font-bold rounded-2xl transition-all disabled:opacity-40"
                style={{ background: accent, color: '#030407', boxShadow: selectedPlan ? `0 12px 32px -10px ${accent}90` : undefined }}
              >
                {selectedPlan ? (
                  <>Continuer · {total.toLocaleString('fr-FR')} FCFA<ArrowRight size={15} /></>
                ) : (
                  'Choisissez une formule'
                )}
              </button>
            </div>
          )}
        </div>
      </div>

      {showPayment && selectedPlan && clientProfile?.id && (
        <PaymentModal
          open={showPayment}
          onClose={() => setShowPayment(false)}
          planId={selectedPlan.id}
          planName={selectedPlan.name}
          priceFcfa={total}
          sessionsQuantity={perSession ? quantity : undefined}
          tenantId={tenantId}
          clientId={clientProfile.id}
          onSuccess={handlePaymentSuccess}
        />
      )}
    </>
  );
}
