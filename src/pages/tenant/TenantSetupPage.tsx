import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Building2, Save, Palette } from 'lucide-react';
import { useAuthStore } from '../../store/auth.store';
import { PageHeader } from '../../components/ui/PageHeader';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import api from '../../lib/api';
import { resolveLogoUrl } from '../../lib/media';

interface TenantData {
  id: string;
  name: string;
  phone?: string;
  email?: string;
  address?: string;
  website?: string;
  primaryColor?: string;
  logoUrl?: string;
}

const PRESET_COLORS = [
  '#22d3ee','#6366f1','#8b5cf6','#ec4899',
  '#f59e0b','#10b981','#ef4444','#f97316',
];

export default function TenantSetupPage() {
  const { user } = useAuthStore();
  const qc = useQueryClient();
  const tenantId = user?.tenantId ?? '';

  const { data: tenant, isLoading } = useQuery<TenantData>({
    queryKey: ['tenant', tenantId],
    queryFn: () => api.get<TenantData>(`/tenants/api/v1/tenants/${tenantId}`).then(r => r.data),
    enabled: !!tenantId,
  });

  const [name, setName]     = useState('');
  const [phone, setPhone]   = useState('');
  const [email, setEmail]   = useState('');
  const [address, setAddress] = useState('');
  const [website, setWebsite] = useState('');
  const [logoPreview, setLogoPreview] = useState('');
  const [color, setColor]   = useState('#22d3ee');
  const [saved, setSaved]   = useState(false);

  useEffect(() => {
    if (tenant) {
      setName(tenant.name ?? '');
      setPhone(tenant.phone ?? '');
      setEmail(tenant.email ?? '');
      setAddress(tenant.address ?? '');
      setWebsite(tenant.website ?? '');
      setLogoPreview(resolveLogoUrl(tenant.logoUrl));
      setColor(tenant.primaryColor ?? '#22d3ee');
    }
  }, [tenant]);

  const mutation = useMutation({
    mutationFn: () =>
      api.put(`/tenants/api/v1/tenants/${tenantId}/branding`, { name, phone, email, address, primaryColor: color }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['tenant', tenantId] });
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    },
  });

  const logoMutation = useMutation({
    mutationFn: (file: File) => {
      const formData = new FormData();
      formData.append('file', file);
      return api.post(`/tenants/api/v1/tenants/${tenantId}/logo`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['tenant', tenantId] }),
  });

  function handleLogoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setLogoPreview(URL.createObjectURL(file));
    logoMutation.mutate(file);
    e.target.value = '';
  }

  if (isLoading) {
    return (
      <div className="animate-in">
        <div className="skeleton h-8 w-48 mb-6 rounded-xl" />
        <div className="skeleton h-64 rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="animate-in max-w-2xl">
      <PageHeader
        title="Configuration de la salle"
        subtitle="Personnalisez les informations de votre établissement"
      />

      <form onSubmit={e => { e.preventDefault(); mutation.mutate(); }} className="space-y-4">

        {/* Identité */}
        <Card>
          <div className="p-5">
            <div className="flex items-center gap-2 mb-4">
              <div
                className="w-8 h-8 rounded-xl flex items-center justify-center"
                style={{ background: 'rgba(34,211,238,0.1)' }}
              >
                <Building2 size={16} style={{ color: '#22d3ee' }} />
              </div>
              <h3 className="text-sm font-semibold text-white">Identité</h3>
            </div>

            <div className="space-y-3">
              <div>
                <label className="label block mb-1.5">Nom de la salle *</label>
                <input
                  className="input-field"
                  value={name}
                  onChange={e => setName(e.target.value)}
                  placeholder="Ex: FitZone Dakar"
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label block mb-1.5">Téléphone</label>
                  <input
                    className="input-field"
                    value={phone}
                    onChange={e => setPhone(e.target.value)}
                    placeholder="+221 77 000 00 00"
                  />
                </div>
                <div>
                  <label className="label block mb-1.5">Email</label>
                  <input
                    className="input-field"
                    type="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder="contact@salle.com"
                  />
                </div>
              </div>
              <div>
                <label className="label block mb-1.5">Adresse</label>
                <input
                  className="input-field"
                  value={address}
                  onChange={e => setAddress(e.target.value)}
                  placeholder="Quartier, Ville"
                />
              </div>
              <div>
                <label className="label block mb-1.5">Site web</label>
                <input
                  className="input-field"
                  value={website}
                  onChange={e => setWebsite(e.target.value)}
                  placeholder="https://masalle.com"
                />
              </div>
              <div>
                <label className="label block mb-1.5">Logo de la salle</label>
                <div className="flex items-center gap-3">
                  {logoPreview ? (
                    <img
                      src={logoPreview}
                      alt="Logo"
                      className="w-14 h-14 rounded-xl object-cover border border-white/10 flex-shrink-0"
                      onError={e => { e.currentTarget.style.visibility = 'hidden'; }}
                    />
                  ) : (
                    <div
                      className="w-14 h-14 rounded-xl flex items-center justify-center flex-shrink-0"
                      style={{ background: 'rgba(34,211,238,0.1)' }}
                    >
                      <Building2 size={20} style={{ color: '#22d3ee' }} />
                    </div>
                  )}
                  <div className="flex-1">
                    <label className="btn-secondary inline-flex items-center gap-2 px-4 h-9 text-sm cursor-pointer">
                      {logoMutation.isPending ? 'Envoi en cours…' : 'Choisir une image'}
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="hidden"
                        onChange={handleLogoChange}
                        disabled={logoMutation.isPending}
                      />
                    </label>
                    <p className="text-xs mt-1.5" style={{ color: 'var(--text-3)' }}>PNG, JPEG ou WEBP — 5 Mo max.</p>
                    {logoMutation.isError && (
                      <p className="text-xs mt-1" style={{ color: '#f87171' }}>Erreur lors de l'envoi du logo.</p>
                    )}
                    {logoMutation.isSuccess && (
                      <p className="text-xs mt-1" style={{ color: '#4ade80' }}>Logo mis à jour.</p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </Card>

        {/* Couleur */}
        <Card>
          <div className="p-5">
            <div className="flex items-center gap-2 mb-4">
              <div
                className="w-8 h-8 rounded-xl flex items-center justify-center"
                style={{ background: 'rgba(167,139,250,0.1)' }}
              >
                <Palette size={16} style={{ color: '#a78bfa' }} />
              </div>
              <h3 className="text-sm font-semibold text-white">Couleur d'accentuation</h3>
            </div>
            <div className="flex gap-3 flex-wrap">
              {PRESET_COLORS.map(c => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className="w-9 h-9 rounded-xl transition-all duration-150 flex items-center justify-center"
                  style={{
                    background: c,
                    border: color === c ? `2px solid white` : '2px solid transparent',
                    boxShadow: color === c ? `0 0 16px ${c}60` : 'none',
                    transform: color === c ? 'scale(1.15)' : 'scale(1)',
                  }}
                />
              ))}
            </div>
          </div>
        </Card>

        <Button
          type="submit"
          variant="primary"
          loading={mutation.isPending}
          className="w-full"
        >
          <Save size={16} className="mr-2" />
          {saved ? '✓ Enregistré !' : 'Enregistrer les modifications'}
        </Button>
      </form>
    </div>
  );
}
