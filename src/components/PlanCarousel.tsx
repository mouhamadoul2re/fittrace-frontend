import { useEffect, useRef, useState, useCallback } from 'react';
import { ChevronLeft, ChevronRight, CheckCircle2, QrCode, Clock } from 'lucide-react';
import type { SubscriptionPlan } from '../types';

interface PlanCarouselProps {
  plans: SubscriptionPlan[];
  accent: string;
  selectedId: string | null;
  onSelect: (plan: SubscriptionPlan) => void;
  /** Séances choisies pour le plan à la séance actuellement centré. */
  quantity: number;
  onQuantityChange: (qty: number) => void;
}

/**
 * Carrousel "coverflow" : la carte au centre est agrandie et nette, les voisines rétrécissent et
 * s'estompent en s'éloignant du centre. Pas de librairie externe — juste scroll-snap natif +
 * un recalcul d'échelle/opacité par carte basé sur sa distance au centre du conteneur au scroll.
 */
export default function PlanCarousel({ plans, accent, selectedId, onSelect, quantity, onQuantityChange }: PlanCarouselProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const [activeIndex, setActiveIndex] = useState(0);
  const rafRef = useRef<number | null>(null);

  const applyTransforms = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;
    const containerRect = container.getBoundingClientRect();
    const centerX = containerRect.left + containerRect.width / 2;

    let closestIndex = 0;
    let closestDist = Infinity;

    plans.forEach((plan, i) => {
      const card = cardRefs.current.get(plan.id);
      if (!card) return;
      const rect = card.getBoundingClientRect();
      const cardCenter = rect.left + rect.width / 2;
      const dist = Math.abs(cardCenter - centerX);
      const normalized = Math.min(dist / (containerRect.width / 2), 1.4);
      const scale = 1 - normalized * 0.22;
      const opacity = 1 - normalized * 0.55;
      card.style.transform = `scale(${scale})`;
      card.style.opacity = String(Math.max(opacity, 0.35));
      card.style.zIndex = String(Math.round((1 - normalized) * 100));

      if (dist < closestDist) {
        closestDist = dist;
        closestIndex = i;
      }
    });

    setActiveIndex(closestIndex);
  }, [plans]);

  const onScroll = useCallback(() => {
    if (rafRef.current != null) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(applyTransforms);
  }, [applyTransforms]);

  useEffect(() => {
    applyTransforms();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plans.length]);

  // Notifie le parent quand la carte centrée change (au repos, après le snap).
  useEffect(() => {
    const plan = plans[activeIndex];
    if (plan && plan.id !== selectedId) onSelect(plan);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeIndex, plans]);

  function scrollToIndex(i: number) {
    const plan = plans[i];
    const card = plan && cardRefs.current.get(plan.id);
    card?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  }

  const activePlan = plans[activeIndex];
  const perSession = activePlan?.pricingMode === 'PER_SESSION';

  if (plans.length === 0) return null;

  return (
    <div className="w-full">
      <div className="relative">
        {/* Flèches (desktop) */}
        {plans.length > 1 && (
          <>
            <button
              type="button"
              onClick={() => scrollToIndex(Math.max(0, activeIndex - 1))}
              disabled={activeIndex === 0}
              className="hidden sm:flex absolute left-1 top-1/2 -translate-y-1/2 z-10 w-9 h-9 rounded-full items-center justify-center disabled:opacity-0 transition-opacity"
              style={{ background: 'rgba(0,0,0,0.5)', border: '1px solid rgba(255,255,255,0.1)', color: 'white' }}
              aria-label="Plan précédent"
            >
              <ChevronLeft size={18} />
            </button>
            <button
              type="button"
              onClick={() => scrollToIndex(Math.min(plans.length - 1, activeIndex + 1))}
              disabled={activeIndex === plans.length - 1}
              className="hidden sm:flex absolute right-1 top-1/2 -translate-y-1/2 z-10 w-9 h-9 rounded-full items-center justify-center disabled:opacity-0 transition-opacity"
              style={{ background: 'rgba(0,0,0,0.5)', border: '1px solid rgba(255,255,255,0.1)', color: 'white' }}
              aria-label="Plan suivant"
            >
              <ChevronRight size={18} />
            </button>
          </>
        )}

        <div
          ref={containerRef}
          onScroll={onScroll}
          className="flex overflow-x-auto no-scrollbar py-6"
          style={{
            scrollSnapType: 'x mandatory',
            // Marge = moitié du conteneur de chaque côté, pour que la 1ère/dernière carte puisse
            // elle aussi arriver au centre au lieu de rester coincée contre le bord.
            paddingLeft: 'calc(50% - 130px)',
            paddingRight: 'calc(50% - 130px)',
            gap: '20px',
          }}
        >
          {plans.map(plan => {
            const isSelected = plan.id === activePlan?.id;
            return (
              <div
                key={plan.id}
                ref={el => { if (el) cardRefs.current.set(plan.id, el); else cardRefs.current.delete(plan.id); }}
                onClick={() => scrollToIndex(plans.indexOf(plan))}
                className="flex-shrink-0 cursor-pointer transition-transform duration-150 ease-out"
                style={{ width: 260, scrollSnapAlign: 'center' }}
              >
                <div
                  className="glass-card overflow-hidden h-full flex flex-col"
                  style={isSelected ? {
                    borderColor: `${accent}80`,
                    boxShadow: `0 20px 50px -12px ${accent}50, 0 0 0 1px ${accent}40`,
                  } : undefined}
                >
                  <div className="px-5 pt-5 pb-4" style={{ background: `${accent}14`, borderBottom: '1px solid rgba(var(--ink-rgb),0.06)' }}>
                    <p className="font-black text-base leading-tight truncate" style={{ color: 'var(--text)' }}>{plan.name}</p>
                    {plan.description && (
                      <p className="text-xs mt-1 leading-relaxed line-clamp-2" style={{ color: 'var(--text-2)' }}>{plan.description}</p>
                    )}
                    <p className="text-2xl font-black leading-none mt-3" style={{ color: accent }}>
                      {plan.priceFcfa.toLocaleString('fr-FR')}
                      <span className="text-[11px] font-bold uppercase tracking-widest ml-1" style={{ color: 'var(--text-3)' }}>
                        FCFA{plan.pricingMode === 'PER_SESSION' ? ' / séance' : ''}
                      </span>
                    </p>
                  </div>

                  <div className="px-5 pt-4 pb-5 flex-1 flex flex-col">
                    <div className="flex flex-wrap gap-2">
                      {plan.pricingMode === 'PER_SESSION' ? (
                        <span className="flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full" style={{ background: `${accent}1f`, color: accent }}>
                          <QrCode size={10} /> À la séance
                        </span>
                      ) : (
                        <span className="flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full" style={{ background: `${accent}1f`, color: accent }}>
                          <Clock size={10} /> {plan.durationDays === 0 ? 'Illimité' : `${plan.durationDays} jours`}
                        </span>
                      )}
                    </div>

                    {plan.benefits && plan.benefits.length > 0 && (
                      <div className="pt-4 space-y-1.5">
                        {plan.benefits.slice(0, 4).map((b, i) => (
                          <div key={i} className="flex items-center gap-2 text-xs" style={{ color: 'var(--text-2)' }}>
                            <CheckCircle2 size={11} style={{ color: accent, flexShrink: 0 }} />
                            <span className="truncate">{b}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Pastilles de position */}
      {plans.length > 1 && (
        <div className="flex items-center justify-center gap-1.5 mt-1">
          {plans.map((plan, i) => (
            <button
              key={plan.id}
              type="button"
              onClick={() => scrollToIndex(i)}
              aria-label={`Voir ${plan.name}`}
              className="rounded-full transition-all duration-200"
              style={{
                width: i === activeIndex ? 18 : 6,
                height: 6,
                background: i === activeIndex ? accent : 'rgba(var(--ink-rgb),0.15)',
              }}
            />
          ))}
        </div>
      )}

      {/* Sélecteur de quantité (plan à la séance actif) */}
      {perSession && (
        <div className="max-w-xs mx-auto mt-5 px-1">
          <div className="flex items-center justify-between rounded-2xl px-4 py-3" style={{ background: 'rgba(var(--ink-rgb),0.04)', border: '1px solid rgba(var(--ink-rgb),0.08)' }}>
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
        </div>
      )}
    </div>
  );
}
