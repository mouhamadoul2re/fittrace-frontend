import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Dumbbell, LogOut, User, ArrowRight, Clock, Sparkles, X } from 'lucide-react';
import { useAuthStore } from '../../store/auth.store';
import { Spinner } from '../../components/ui/Spinner';
import PlanList from '../../components/PlanList';
import PaymentModal from '../../components/PaymentModal';
import { resolveLogoUrl } from '../../lib/media';
import api from '../../lib/api';
import type { Client, SubscriptionPlan, Tenant, PlanPopularity } from '../../types';

/**
 * Première chose vue par un client actif sans abonnement/demande en cours — avant même le menu
 * principal (cf. garde-fou dans AppLayout). Liste de plans plein écran, pour aller droit au but
 * plutôt que la grille noyée dans le reste de "Mon abonnement".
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
    queryFn: () => api.get<Client>(`/api/v1/clients/by-user?userId=${user?.id}&tenantId=${tenantId}`).then(r => r.data),
    enabled: !!user?.id && !!tenantId,
    retry: false,
  });

  const { data: plans, isLoading } = useQuery<SubscriptionPlan[]>({
    queryKey: ['plans', tenantId, 'active'],
    queryFn: () => api.get<SubscriptionPlan[]>(`/subscriptions/api/v1/tenants/${tenantId}/plans/active`).then(r => r.data),
    enabled: !!tenantId,
  });

  // Vérifie que le client n'a PAS d'abonnement actif — sinon redirection vers accueil
  // (ce guard s'applique même ici puisque /choose-plan est DEHORS du layout AppLayout)
  const { data: clientSub } = useQuery({
    queryKey: ['client-sub', clientProfile?.id, tenantId],
    queryFn: () => api.get(`/subscriptions/api/v1/clients/${clientProfile?.id}/subscriptions/active?tenantId=${tenantId}`).then(r => r.data),
    enabled: !!clientProfile?.id && !!tenantId,
    retry: false,
  });

  useEffect(() => {
    if (clientProfile?.id && clientSub?.id) {
      navigate('/home', { replace: true });
    }
  }, [clientSub?.id, clientProfile?.id, navigate]);

  // "Le plus choisi" : le plan avec le plus d'abonnements actifs actuellement — donnée réelle
  // plutôt qu'un badge marketing arbitraire. Best-effort : si la requête échoue (ex: droits), on
  // affiche juste la liste sans badge plutôt que de bloquer la page.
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
  const clientId = clientProfile?.id ?? '';
  const perSession = selectedPlan?.pricingMode === 'PER_SESSION';
  const total = selectedPlan ? (perSession ? selectedPlan.priceFcfa * quantity : selectedPlan.priceFcfa) : 0;

  // Pré-sélectionne un plan par défaut (le plus souscrit, sinon le premier) dès que la liste
  // charge — sans ça le client doit d'abord taper une carte avant de pouvoir continuer, alors que
  // la référence attendue montre déjà "Mensuel" coché au premier affichage.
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
          <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 overflow-hidden" style={{ background: gym?.logoUrl ? 'transparent' : `${accent}22`, color: accent }}>
            {gym?.logoUrl ? (
              <img src={resolveLogoUrl(gym.logoUrl)} alt="" className="w-full h-full object-cover" onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />
            ) : null}
            {!gym?.logoUrl && <Dumbbell size={16} />}
          </div>
          <p className="text-sm font-bold truncate" style={{ color: 'var(--text)' }}>{gym?.name ?? 'Votre salle'}</p>
        </div>
        <div className="flex items-center gap-1.5 flex-shrink-0">
          <button
            onClick={() => navigate('/profile')}
            className="w-9 h-9 rounded-xl flex items-center justify-center transition-colors hover:bg-white/5"
            style={{ color: 'var(--text-2)' }}
            title="Fermer"
          >
            <X size={16} />
          </button>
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

      {/* Contenu scrollable : intro + liste de plans + infos salle, pour ne pas dépendre de la
          hauteur d'écran quand il y a beaucoup de plans. */}
      <div className="flex-1 overflow-y-auto min-h-0 px-5">
        <div className="text-center pt-1 pb-5">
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

        {/* Marge pour ne pas passer sous la CTA fixe */}
        <div className="h-4" />
      </div>

      {/* CTA fixe en bas */}
      {plans && plans.length > 0 && (
        <div className="px-5 pb-6 pt-3 flex-shrink-0" style={{ borderTop: '1px solid rgba(var(--ink-rgb),0.06)', background: 'var(--bg)' }}>
          <button
            onClick={() => setShowPayment(true)}
            disabled={!clientId || !selectedPlan}
            className="w-full flex items-center justify-center gap-2 py-4 text-sm font-bold rounded-2xl transition-all disabled:opacity-40"
            style={{ background: accent, color: '#030407', boxShadow: selectedPlan ? `0 12px 32px -10px ${accent}90` : undefined }}
          >
            {selectedPlan ? (
              <>Continuer · {total.toLocaleString('fr-FR')} FCFA<ArrowRight size={15} /></>
            ) : (
              'Choisissez une formule'
            )}
          </button>
          <p className="text-center text-[11px] mt-2.5" style={{ color: 'var(--text-3)' }}>
            Paiement Wave ou Orange Money
          </p>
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
