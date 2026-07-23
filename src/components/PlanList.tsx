import { useMemo } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { computePlanPricing } from '../lib/plan';
import type { SubscriptionPlan } from '../types';

interface PlanListProps {
  plans: SubscriptionPlan[];
  accent: string;
  selectedId: string | null;
  onSelect: (plan: SubscriptionPlan) => void;
  quantity: number;
  onQuantityChange: (qty: number) => void;
  /** Id du plan le plus souscrit (activeCount le plus élevé) — badge "Le plus choisi". Null si pas assez de données. */
  popularPlanId?: string | null;
}

/** Liste verticale de plans sélectionnables (radio), prix ramené au mois pour les plans à durée
 * fixe avec un badge de réduction par rapport au cycle le plus court, quantité de séances pour un
 * plan à la séance. */
export default function PlanList({ plans, accent, selectedId, onSelect, quantity, onQuantityChange, popularPlanId }: PlanListProps) {
  const pricing = useMemo(() => computePlanPricing(plans), [plans]);

  return (
    <div className="space-y-3">
      {plans.map(plan => {
        const isSelected = plan.id === selectedId;
        const isPopular = !!popularPlanId && plan.id === popularPlanId;
        const perSession = plan.pricingMode === 'PER_SESSION';
        const planPricing = pricing.get(plan.id);

        let subtitle: string;
        if (perSession) {
          subtitle = 'Sans engagement';
        } else if (!planPricing?.discountPercent) {
          subtitle = plan.maxSessions
            ? `${plan.maxSessions} séances · ${plan.durationDays} jours`
            : `Accès illimité · ${plan.durationDays} jours`;
        } else {
          subtitle = `${plan.priceFcfa.toLocaleString('fr-FR')} FCFA en une fois`;
        }

        const displayPriceFcfa = perSession ? plan.priceFcfa : (planPricing?.monthlyEquivalentFcfa ?? plan.priceFcfa);
        const priceSuffix = perSession ? '' : ' / mois';

        return (
          <div key={plan.id} className="relative">
            {isPopular && (
              <span
                className="absolute -top-2.5 right-4 z-10 text-[10px] font-bold uppercase tracking-wide px-2.5 py-1 rounded-full"
                style={{ background: accent, color: '#030407' }}
              >
                Le plus choisi
              </span>
            )}
            <button
              type="button"
              onClick={() => onSelect(plan)}
              className="w-full text-left rounded-2xl p-4 flex items-center gap-3 transition-all"
              style={{
                background: isSelected ? `${accent}0f` : 'rgba(var(--ink-rgb),0.03)',
                border: isSelected ? `1.5px solid ${accent}` : '1.5px solid rgba(var(--ink-rgb),0.08)',
              }}
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-black" style={{ color: 'var(--text)' }}>{plan.name}</span>
                  {planPricing?.discountPercent != null && (
                    <span
                      className="text-[10px] font-bold px-2 py-0.5 rounded-full flex-shrink-0"
                      style={{ background: 'rgba(74,222,128,0.15)', color: '#4ade80' }}
                    >
                      −{planPricing.discountPercent}%
                    </span>
                  )}
                </div>
                <p className="text-xs mt-0.5" style={{ color: 'var(--text-3)' }}>{subtitle}</p>
              </div>

              <div className="text-right flex-shrink-0">
                <span className="text-base font-black" style={{ color: isSelected ? accent : 'var(--text)' }}>
                  {displayPriceFcfa.toLocaleString('fr-FR')}
                </span>
                <span className="text-[10px] font-bold ml-0.5" style={{ color: 'var(--text-3)' }}>
                  FCFA{priceSuffix}
                </span>
              </div>

              <div
                className="w-6 h-6 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-all"
                style={{ borderColor: isSelected ? accent : 'rgba(var(--ink-rgb),0.15)', background: isSelected ? accent : 'transparent' }}
              >
                {isSelected && <CheckCircle2 size={16} style={{ color: '#030407' }} />}
              </div>
            </button>

            {/* Sélecteur de quantité (plan à la séance sélectionné) */}
            {isSelected && perSession && (
              <div className="flex items-center justify-between rounded-2xl px-4 py-3 mt-2" style={{ background: 'rgba(var(--ink-rgb),0.04)', border: '1px solid rgba(var(--ink-rgb),0.08)' }}>
                <span className="text-xs font-bold" style={{ color: 'var(--text-2)' }}>Nombre de séances</span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onQuantityChange(Math.max(1, quantity - 1))}
                    disabled={quantity <= 1}
                    className="w-8 h-8 rounded-lg flex items-center justify-center text-base font-black disabled:opacity-30 transition-all"
                    style={{ background: 'rgba(var(--ink-rgb),0.06)', color: 'var(--text)' }}
                  >−</button>
                  <span className="text-sm font-black w-6 text-center" style={{ color: 'var(--text)' }}>{quantity}</span>
                  <button
                    type="button"
                    onClick={() => onQuantityChange(Math.min(365, quantity + 1))}
                    className="w-8 h-8 rounded-lg flex items-center justify-center text-base font-black transition-all"
                    style={{ background: `${accent}22`, color: accent }}
                  >+</button>
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
