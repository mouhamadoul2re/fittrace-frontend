import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Dumbbell, LogOut, User, ArrowRight, Zap, Sparkles } from 'lucide-react';
import { useAuthStore } from '../../store/auth.store';
import { Spinner } from '../../components/ui/Spinner';
import PlanCarousel from '../../components/PlanCarousel';
import PaymentModal from '../../components/PaymentModal';
import { resolveLogoUrl } from '../../lib/media';
import api from '../../lib/api';
import type { Client, SubscriptionPlan, Tenant } from '../../types';

/**
 * Première chose vue par un client actif sans abonnement/demande en cours — avant même le menu
 * principal (cf. garde-fou dans AppLayout). Carrousel plein écran, un plan à la fois au centre,
 * pour aller droit au but plutôt que la grille de plans noyée dans le reste de "Mon abonnement".
 */
export default function ChoosePlanPage() {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const tenantId = user?.tenantId ?? '';

  const [selectedPlan, setSelectedPlan] = useState<SubscriptionPlan | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [showPayment, setShowPayment] = useState(false);

  const { data: gym } = useQuery<Tenant>({
    queryKey: ['tenant', tenantId],
    queryFn: () => api.get<Tenant>(`/tenants/api/v1/tenants/${tenantId}`).then(r => r.data),
    enabled: !!tenantId,
  });

  const { data: clientProfile } = useQuery<Client>({
    queryKey: ['my-client-profile', user?.id, tenantId],
    queryFn: () => api.get<Client>(`/clients/api/v1/clients/by-user?userId=${user?.id}&tenantId=${tenantId}`).then(r => r.data),
    enabled: !!user?.id && !!tenantId,
    retry: false,
  });

  const { data: plans, isLoading } = useQuery<SubscriptionPlan[]>({
    queryKey: ['plans', tenantId, 'active'],
    queryFn: () => api.get<SubscriptionPlan[]>(`/subscriptions/api/v1/tenants/${tenantId}/plans/active`).then(r => r.data),
    enabled: !!tenantId,
  });

  const accent = gym?.primaryColor ?? '#22d3ee';
  const clientId = clientProfile?.id ?? '';
  const perSession = selectedPlan?.pricingMode === 'PER_SESSION';
  const total = selectedPlan ? (perSession ? selectedPlan.priceFcfa * quantity : selectedPlan.priceFcfa) : 0;

  function handlePlanSelect(plan: SubscriptionPlan) {
    setSelectedPlan(plan);
    if (plan.pricingMode !== 'PER_SESSION') setQuantity(1);
  }

  async function handlePaymentSuccess() {
    setShowPayment(false);
    // Le garde-fou dans AppLayout (mêmes clés : ['my-payments'/'client-sub'/'sub-history', ...]) se
    // lève dès qu'une demande existe. Mais AppLayout n'est PAS monté tant qu'on est sur /choose-plan
    // (route hors layout) — refetchType par défaut ('active') ne rafraîchit donc rien ici, il n'y a
    // pas d'observateur actif à rafraîchir. Sans "all", invalidateQueries() se résout aussitôt sans
    // avoir vraiment mis le cache à jour ; AppLayout se remonte ensuite avec l'ancien "aucune
    // demande" encore en cache (stale-while-revalidate) et nous renvoie ici avant que le refetch en
    // arrière-plan n'ait fini.
    await Promise.all([
      qc.invalidateQueries({ queryKey: ['my-payments', clientId], refetchType: 'all' }),
      // MySubscriptionPage (où on atterrit juste après) lit les paiements sous une clé différente
      // ('my-payments-stats') pour sa propre détection de paiement en attente — sans l'invalider
      // aussi, elle affiche encore "Aucun abonnement actif" + le sélecteur de plan juste après le
      // paiement, au lieu du message "en attente de confirmation".
      qc.invalidateQueries({ queryKey: ['my-payments-stats', clientId], refetchType: 'all' }),
      qc.invalidateQueries({ queryKey: ['client-sub', clientId, tenantId], refetchType: 'all' }),
      qc.invalidateQueries({ queryKey: ['sub-history', clientId, tenantId], refetchType: 'all' }),
    ]);
    navigate('/subscriptions/my', { replace: true });
  }

  return (
    <div className="min-h-screen flex flex-col" style={{ background: 'var(--bg)' }}>
      {/* Header minimal — pas le menu complet, juste de quoi ne pas être coincé */}
      <div className="flex items-center justify-between px-5 py-4 flex-shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          {gym?.logoUrl ? (
            <img src={resolveLogoUrl(gym.logoUrl)} alt="" className="w-9 h-9 rounded-xl object-cover flex-shrink-0" />
          ) : (
            <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: `${accent}22`, color: accent }}>
              <Dumbbell size={16} />
            </div>
          )}
          <p className="text-sm font-bold truncate" style={{ color: 'var(--text)' }}>{gym?.name ?? 'Votre salle'}</p>
        </div>
        <div className="flex items-center gap-1.5 flex-shrink-0">
          <button
            onClick={() => navigate('/profile')}
            className="w-9 h-9 rounded-xl flex items-center justify-center transition-colors"
            style={{ color: 'var(--text-2)' }}
            title="Mon profil"
          >
            <User size={16} />
          </button>
          <button
            onClick={logout}
            className="w-9 h-9 rounded-xl flex items-center justify-center transition-colors"
            style={{ color: 'var(--text-2)' }}
            title="Déconnexion"
          >
            <LogOut size={16} />
          </button>
        </div>
      </div>

      {/* Intro */}
      <div className="text-center px-6 pt-2 pb-1 flex-shrink-0">
        <div className="w-12 h-12 rounded-2xl flex items-center justify-center mx-auto mb-3" style={{ background: `${accent}18`, color: accent }}>
          <Sparkles size={22} />
        </div>
        <h1 className="text-xl font-black" style={{ color: 'var(--text)' }}>Bienvenue{clientProfile?.firstName ? `, ${clientProfile.firstName}` : ''} !</h1>
        <p className="text-sm mt-1" style={{ color: 'var(--text-2)' }}>Choisissez votre abonnement pour commencer</p>
      </div>

      {/* Carrousel */}
      <div className="flex-1 flex flex-col justify-center min-h-0">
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
          <PlanCarousel
            plans={plans}
            accent={accent}
            selectedId={selectedPlan?.id ?? null}
            onSelect={handlePlanSelect}
            quantity={quantity}
            onQuantityChange={setQuantity}
          />
        )}
      </div>

      {/* CTA fixe en bas, suit la carte centrée */}
      {plans && plans.length > 0 && selectedPlan && (
        <div className="px-5 pb-6 pt-3 flex-shrink-0">
          <button
            onClick={() => setShowPayment(true)}
            disabled={!clientId}
            className="w-full max-w-sm mx-auto flex items-center justify-center gap-2 py-4 text-sm font-bold rounded-2xl transition-all disabled:opacity-50"
            style={{ background: accent, color: '#030407', boxShadow: `0 12px 32px -10px ${accent}90` }}
          >
            <Zap size={15} />
            Souscrire à {selectedPlan.name} · {total.toLocaleString('fr-FR')} FCFA
            <ArrowRight size={15} />
          </button>
        </div>
      )}

      {showPayment && selectedPlan && (
        <PaymentModal
          open={showPayment}
          onClose={() => setShowPayment(false)}
          planId={selectedPlan.id}
          planName={selectedPlan.name}
          priceFcfa={total}
          sessionsQuantity={perSession ? quantity : undefined}
          tenantId={tenantId}
          clientId={clientId}
          onSuccess={handlePaymentSuccess}
        />
      )}
    </div>
  );
}
