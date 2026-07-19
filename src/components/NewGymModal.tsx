import { useState } from 'react';
import { createPortal } from 'react-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, X, MapPin, Clock3, Dumbbell, Check } from 'lucide-react';
import { Button } from './ui/Button';
import { Spinner } from './ui/Spinner';
import api from '../lib/api';
import type { PlatformPlan } from '../types';

const PRESET_COLORS = ['#6366f1','#22d3ee','#10b981','#f59e0b','#ef4444','#ec4899','#8b5cf6','#0ea5e9'];

function toSlug(name: string) {
  return name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
}

export default function NewGymModal({ onClose, onCreated }: { onClose: () => void; onCreated: (name: string) => void }) {
  const qc = useQueryClient();
  const [name, setName]               = useState('');
  const [slug, setSlug]               = useState('');
  const [description, setDescription] = useState('');
  const [address, setAddress]         = useState('');
  const [phone, setPhone]             = useState('');
  const [email, setEmail]             = useState('');
  const [openTime, setOpenTime]       = useState('06:00');
  const [closeTime, setCloseTime]     = useState('22:00');
  const [ownerFirstName, setOwnerFirstName] = useState('');
  const [ownerLastName, setOwnerLastName]   = useState('');
  const [ownerEmail, setOwnerEmail]   = useState('');
  const [ownerPhone, setOwnerPhone]   = useState('');
  const [primaryColor, setPrimaryColor]     = useState('#6366f1');
  const [welcomeMessage, setWelcomeMessage] = useState('');
  const [plan, setPlan]   = useState('');
  const [declaredAmount, setDeclaredAmount] = useState('');
  const [error, setError] = useState('');

  const { data: platformPlans, isLoading: loadingPlans } = useQuery({
    queryKey: ['platform-plans'],
    queryFn: () => api.get<PlatformPlan[]>('/tenants/api/v1/platform-plans').then(r => {
      const active = r.data.filter(p => p.active);
      if (active.length > 0 && !plan) {
        setPlan(active[0].name.toUpperCase());
        setDeclaredAmount(String(active[0].monthlyPriceFcfa));
      }
      return active;
    }),
  });

  function selectPlan(p: PlatformPlan) {
    setPlan(p.name.toUpperCase());
    setDeclaredAmount(String(p.monthlyPriceFcfa));
  }

  function handleNameChange(v: string) {
    setName(v);
    setSlug(toSlug(v));
  }

  const mutation = useMutation({
    mutationFn: () => api.post('/tenants/api/v1/tenants', {
      name, slug, description: description || undefined,
      address: address || undefined,
      phone: phone || undefined,
      email: email || undefined,
      openingHours: openTime && closeTime ? `${openTime}-${closeTime}` : undefined,
      ownerEmail, ownerPhone, ownerFirstName, ownerLastName: ownerLastName || undefined,
      primaryColor,
      welcomeMessage: welcomeMessage || undefined,
      platformPlan: plan,
      platformDeclaredAmountFcfa: Number(declaredAmount),
    }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin-tenants'] }); onCreated(name); onClose(); },
    onError: (err: any) => setError(err.response?.data?.message ?? 'Erreur lors de la création.'),
  });

  return createPortal(
    <div
      className="fixed inset-0 flex justify-center z-50 p-4 overflow-y-auto"
      style={{ background: 'rgba(0,0,0,0.8)', backdropFilter: 'blur(12px)' }}
    >
      <div className="glass-card w-full scale-in flex gap-0 overflow-hidden my-auto" style={{ maxWidth: '860px', maxHeight: '90vh' }}>
        <div className="flex-1 overflow-y-auto p-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-lg font-bold text-white">Nouvelle salle</h2>
              <p className="text-xs mt-0.5 text-white/40">Enregistrer un nouvel établissement sur FitTrace</p>
            </div>
            <button onClick={onClose} className="w-8 h-8 rounded-xl flex items-center justify-center text-white/40 hover:text-white hover:bg-white/5 transition-all flex-shrink-0">
              <X size={15} />
            </button>
          </div>

          <form onSubmit={e => { e.preventDefault(); mutation.mutate(); }} className="space-y-5">
            <div>
              <p className="label mb-3">Identité</p>
              <div className="space-y-3">
                <div>
                  <label className="label block mb-1.5">Nom de la salle *</label>
                  <input className="input-field" placeholder="Ex: FitZone Dakar" value={name} onChange={e => handleNameChange(e.target.value)} required />
                </div>
                <div>
                  <label className="label block mb-1.5">Slug (URL)</label>
                  <input className="input-field font-mono text-sm" placeholder="fitzone-dakar" value={slug} onChange={e => setSlug(e.target.value)} />
                </div>
                <div>
                  <label className="label block mb-1.5">Description</label>
                  <textarea className="input-field pt-3" style={{ height: '72px', resize: 'none' }} placeholder="Décrivez votre salle…" value={description} onChange={e => setDescription(e.target.value)} />
                </div>
              </div>
            </div>

            <div>
              <p className="label mb-3">Contact & localisation</p>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label block mb-1.5">Adresse</label>
                  <input className="input-field" placeholder="Quartier, Ville" value={address} onChange={e => setAddress(e.target.value)} />
                </div>
                <div>
                  <label className="label block mb-1.5">Téléphone salle</label>
                  <input className="input-field" placeholder="+221 77 000 00 00" value={phone} onChange={e => setPhone(e.target.value)} />
                </div>
                <div>
                  <label className="label block mb-1.5">Email salle</label>
                  <input className="input-field" type="email" placeholder="contact@salle.com" value={email} onChange={e => setEmail(e.target.value)} />
                </div>
                <div>
                  <label className="label block mb-1.5">Horaires</label>
                  <div className="flex gap-2 items-center">
                    <input className="input-field text-sm" type="time" value={openTime} onChange={e => setOpenTime(e.target.value)} />
                    <span className="text-white/30 text-sm">–</span>
                    <input className="input-field text-sm" type="time" value={closeTime} onChange={e => setCloseTime(e.target.value)} />
                  </div>
                </div>
              </div>
            </div>

            <div>
              <p className="label mb-3">Propriétaire</p>
              <p className="text-xs text-white/40 mb-3">Un compte GYM_OWNER sera créé automatiquement avec ces informations</p>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label block mb-1.5">Prénom propriétaire *</label>
                  <input className="input-field" placeholder="Moussa" value={ownerFirstName} onChange={e => setOwnerFirstName(e.target.value)} required />
                </div>
                <div>
                  <label className="label block mb-1.5">Nom propriétaire</label>
                  <input className="input-field" placeholder="Diop" value={ownerLastName} onChange={e => setOwnerLastName(e.target.value)} />
                </div>
                <div>
                  <label className="label block mb-1.5">Email propriétaire *</label>
                  <input className="input-field" type="email" placeholder="patron@salle.com" value={ownerEmail} onChange={e => setOwnerEmail(e.target.value)} required />
                </div>
                <div>
                  <label className="label block mb-1.5">Téléphone propriétaire *</label>
                  <input className="input-field" placeholder="+221 77 000 00 00" value={ownerPhone} onChange={e => setOwnerPhone(e.target.value)} required />
                </div>
              </div>
            </div>

            <div>
              <p className="label mb-3">Personnalisation</p>
              <div className="space-y-3">
                <div>
                  <label className="label block mb-2">Couleur principale</label>
                  <div className="flex gap-2 flex-wrap">
                    {PRESET_COLORS.map(c => (
                      <button key={c} type="button" onClick={() => setPrimaryColor(c)}
                        className="w-8 h-8 rounded-xl transition-all duration-150 flex-shrink-0"
                        style={{ background: c, border: primaryColor === c ? '2px solid white' : '2px solid transparent', transform: primaryColor === c ? 'scale(1.15)' : 'scale(1)', boxShadow: primaryColor === c ? `0 0 12px ${c}80` : 'none' }}
                      />
                    ))}
                  </div>
                </div>
                <div>
                  <label className="label block mb-1.5">Message de bienvenue</label>
                  <input className="input-field" placeholder="Ex: Bienvenue chez FitZone !" value={welcomeMessage} onChange={e => setWelcomeMessage(e.target.value)} />
                </div>
              </div>
            </div>

            <div>
              <p className="label mb-3">Plan plateforme</p>
              {loadingPlans ? (
                <div className="flex items-center justify-center py-4"><Spinner size="sm" /></div>
              ) : !platformPlans || platformPlans.length === 0 ? (
                <p className="text-xs text-white/40">Aucun plan plateforme configuré.</p>
              ) : (
                <div className="space-y-2">
                  {platformPlans.map(p => {
                    const selected = plan === p.name.toUpperCase();
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => selectPlan(p)}
                        className="w-full text-left p-3 rounded-xl transition-all duration-150"
                        style={{
                          background: selected ? 'rgba(34,211,238,0.1)' : 'rgba(255,255,255,0.03)',
                          border: selected ? '1.5px solid rgba(34,211,238,0.4)' : '1.5px solid rgba(255,255,255,0.07)',
                        }}
                      >
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="text-sm font-bold text-white">{p.name}</p>
                            {p.description && <p className="text-xs text-white/40 mt-0.5">{p.description}</p>}
                          </div>
                          <p className="text-sm font-bold flex-shrink-0 ml-3" style={{ color: '#22d3ee' }}>
                            {p.monthlyPriceFcfa.toLocaleString('fr-FR')}<span className="text-[10px] text-white/30 font-normal"> FCFA/mois</span>
                          </p>
                        </div>
                        {p.features && p.features.length > 0 && (
                          <ul className="mt-2 space-y-0.5">
                            {p.features.map((f, i) => (
                              <li key={i} className="flex items-center gap-1.5 text-[11px] text-white/40">
                                <Check size={10} className="text-[#10b981] flex-shrink-0" /> {f}
                              </li>
                            ))}
                          </ul>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div>
              <p className="label mb-3">Paiement abonnement plateforme</p>
              <label className="label block mb-1.5">Montant déclaré comme payé (FCFA) *</label>
              <input
                className="input-field"
                type="number"
                placeholder="15000"
                value={declaredAmount}
                onChange={e => setDeclaredAmount(e.target.value)}
                required
              />
              <p className="text-xs text-white/40 mt-2">
                ⓘ La salle sera créée en attente de validation. Le propriétaire ne recevra son email
                d'identifiants qu'après avoir validé la réception de ce paiement (Facturation → salles en attente).
              </p>
            </div>

            {error && <p className="text-xs px-3 py-2.5 rounded-xl bg-[rgba(248,113,113,0.1)] text-[#f87171] border border-[rgba(248,113,113,0.2)]">{error}</p>}

            <div className="flex gap-2 pt-1 border-t border-white/7">
              <button type="button" onClick={onClose} className="btn-secondary flex-1 py-2.5 text-sm">Annuler</button>
              <Button
                type="submit"
                variant="primary"
                loading={mutation.isPending}
                disabled={!declaredAmount || Number(declaredAmount) <= 0}
                className="flex-1"
              >
                <Building2 size={14} className="mr-1" /> Créer la salle
              </Button>
            </div>
          </form>
        </div>

        {/* Aperçu en temps réel */}
        <div className="w-64 flex-shrink-0 p-5 border-l border-white/7 hidden md:flex flex-col gap-4">
          <p className="label">Aperçu</p>
          {name ? (
            <div className="rounded-2xl overflow-hidden border border-white/10" style={{ borderTopColor: primaryColor, borderTopWidth: '3px' }}>
              <div className="p-4">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center mb-3" style={{ background: primaryColor }}>
                  <Dumbbell size={18} className="text-[var(--text)]" />
                </div>
                <p className="font-bold text-white text-sm">{name}</p>
                <p className="text-[11px] text-white/30 font-mono mt-0.5">{slug}</p>
                {description && <p className="text-xs text-white/50 mt-2">{description}</p>}
                {address && <p className="flex items-center gap-1 text-xs text-white/40 mt-2"><MapPin size={10} />{address}</p>}
                {(openTime || closeTime) && <p className="flex items-center gap-1 text-xs text-white/40 mt-1"><Clock3 size={10} />{openTime} – {closeTime}</p>}
                {welcomeMessage && <p className="text-xs italic text-white/35 mt-2 px-2 py-1.5 rounded-lg bg-white/4">"{welcomeMessage}"</p>}
              </div>
            </div>
          ) : (
            <div className="flex-1 border-2 border-dashed border-white/10 rounded-2xl flex flex-col items-center justify-center p-6 text-center">
              <Dumbbell size={28} className="text-white/15 mb-2" />
              <p className="text-xs text-white/25">L'aperçu s'affiche en temps réel</p>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
