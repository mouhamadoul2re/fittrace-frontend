import type { SubscriptionPlan } from '../types';

/**
 * Libellé du type de plan ("Mensuel · 30 jours", "À la séance · 10 séances", "Illimité") — sans
 * ça, une liste de demandes en attente ne montre que le nom du plan, sans dire si c'est un
 * abonnement classique ou un forfait à la séance, ni sa durée/quantité.
 * @param sessionsCount quantité de séances de CETTE demande (le plan lui-même n'a pas de quota fixe
 * pour un plan PER_SESSION — c'est le client qui la choisit à la souscription).
 */
export function planTypeLabel(plan: SubscriptionPlan | undefined, sessionsCount?: number | null): string | null {
  if (!plan) return null;
  if (plan.pricingMode === 'PER_SESSION') {
    return sessionsCount ? `À la séance · ${sessionsCount} séance${sessionsCount > 1 ? 's' : ''}` : 'À la séance';
  }
  if (plan.durationDays === 0) return 'Illimité';
  return `${plan.durationDays} jour${plan.durationDays > 1 ? 's' : ''}`;
}

export interface PlanPricing {
  planId: string;
  /** Prix ramené à un mois de 30 jours — permet de comparer des plans de durées différentes. */
  monthlyEquivalentFcfa: number;
  /** % d'économie par rapport au plan de référence (le plan à prix fixe le moins long), arrondi. Null si pas de référence ou si ce plan EST la référence. */
  discountPercent: number | null;
}

/**
 * Calcule un prix "par mois" comparable pour chaque plan à prix fixe, et le % d'économie par
 * rapport au plan de référence (le cycle le plus court, en général le mensuel) — sans ça, il est
 * impossible de dire si "27 000 FCFA / 90 jours" est une meilleure affaire que "10 000 FCFA / 30
 * jours" d'un simple coup d'œil. Les plans à la séance sont ignorés (pas de notion de "par mois").
 */
export function computePlanPricing(plans: SubscriptionPlan[]): Map<string, PlanPricing> {
  const fixedPlans = plans.filter(p => p.pricingMode !== 'PER_SESSION' && p.durationDays > 0);
  const result = new Map<string, PlanPricing>();
  if (fixedPlans.length === 0) return result;

  const reference = fixedPlans.reduce((shortest, p) => p.durationDays < shortest.durationDays ? p : shortest, fixedPlans[0]);
  const referenceMonthly = (reference.priceFcfa / reference.durationDays) * 30;

  for (const plan of fixedPlans) {
    const monthlyEquivalentFcfa = Math.round((plan.priceFcfa / plan.durationDays) * 30);
    const isReference = plan.id === reference.id;
    const discountPercent = isReference || referenceMonthly === 0
      ? null
      : Math.round((1 - monthlyEquivalentFcfa / referenceMonthly) * 100);
    result.set(plan.id, {
      planId: plan.id,
      monthlyEquivalentFcfa,
      discountPercent: discountPercent != null && discountPercent > 0 ? discountPercent : null,
    });
  }
  return result;
}
