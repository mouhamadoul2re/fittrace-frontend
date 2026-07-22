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
