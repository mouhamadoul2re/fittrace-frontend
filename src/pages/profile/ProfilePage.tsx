import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { User, Phone, Mail, Lock, Save, Building2, Eye, EyeOff, Camera, Gift, Wallet, Scale, KeyRound, Search, LogOut, ChevronRight } from 'lucide-react';
import { useAuthStore } from '../../store/auth.store';
import { PageHeader } from '../../components/ui/PageHeader';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { PhoneInput } from '../../components/ui/PhoneInput';
import { Button } from '../../components/ui/Button';
import { Avatar } from '../../components/ui/Avatar';
import { Badge } from '../../components/ui/Badge';
import { Spinner } from '../../components/ui/Spinner';
import SearchGymModal from '../../components/SearchGymModal';
import api from '../../lib/api';
import { resolveLogoUrl } from '../../lib/media';
import type { Tenant, Client } from '../../types';

/** Ligne de navigation cliquable — écran 14 de la maquette (profil client). */
function ProfileRow({ icon, label, danger, onClick }: { icon: React.ReactNode; label: string; danger?: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="w-full flex items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-[var(--surface-2)]"
    >
      <span className="flex-shrink-0" style={{ color: danger ? '#f87171' : 'var(--text-2)' }}>{icon}</span>
      <span className="flex-1 text-sm font-semibold" style={{ color: danger ? '#f87171' : 'var(--text)' }}>{label}</span>
      <ChevronRight size={16} style={{ color: danger ? '#f87171' : 'var(--text-3)' }} />
    </button>
  );
}

export default function ProfilePage() {
  const { user, refreshSession, logout } = useAuthStore();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const isOwner  = user?.role === 'GYM_OWNER';
  const isClient = user?.role === 'CLIENT';
  // Un employé ne gère pas son propre compte (identité, mot de passe) — seul le propriétaire
  // de la salle peut le faire pour lui (cf. écran "Mon équipe").
  const canEditOwnAccount = user?.role !== 'STAFF';

  const tenantId = user?.tenantId ?? '';
  const [showSearchGym, setShowSearchGym] = useState(false);

  const { data: clientProfile } = useQuery<Client>({
    queryKey: ['my-client-profile', user?.id, tenantId],
    queryFn: () => api.get<Client>(`/clients/api/v1/clients/by-user?userId=${user?.id}&tenantId=${tenantId}`).then(r => r.data),
    enabled: isClient && !!user?.id && !!tenantId,
    retry: false,
  });
  const myClientId = clientProfile?.id ?? '';

  function handleLogout() {
    logout();
    navigate('/login');
  }

  const photoMutation = useMutation({
    mutationFn: (file: File) => {
      const formData = new FormData();
      formData.append('file', file);
      return api.post(`/clients/api/v1/clients/${myClientId}/photo`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['my-client-profile', user?.id, tenantId] }),
  });

  function handlePhotoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) photoMutation.mutate(file);
    e.target.value = '';
  }

  // Password change
  const [currentPwd, setCurrentPwd] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [pwdLoading, setPwdLoading] = useState(false);
  const [pwdMsg, setPwdMsg] = useState('');
  const [pwdError, setPwdError] = useState('');

  // Tenant branding
  const [tenantForm, setTenantForm] = useState({
    name: '', description: '', address: '', phone: '', email: '',
    openingHours: '', welcomeMessage: '', primaryColor: '#6366f1', secondaryColor: '#8b5cf6',
  });
  const [tenantMsg, setTenantMsg] = useState('');

  const { data: tenant, isLoading: tenantLoading, error: tenantError } = useQuery({
    queryKey: ['tenant', tenantId],
    queryFn: () => api.get<Tenant>(`/tenants/api/v1/tenants/${tenantId}`).then(r => r.data),
    enabled: isOwner && !!tenantId,
    retry: 1,
  });

  useEffect(() => {
    if (!tenant) return;
    setTenantForm({
      name: tenant.name,
      description: tenant.description ?? '',
      address: tenant.address ?? '',
      phone: tenant.phone ?? '',
      email: tenant.email ?? '',
      openingHours: tenant.openingHours,
      welcomeMessage: tenant.welcomeMessage ?? '',
      primaryColor: tenant.primaryColor,
      secondaryColor: tenant.secondaryColor,
    });
  }, [tenant]);

  // Profil nom/prénom/email
  const [profileForm, setProfileForm] = useState({
    firstName: user?.firstName ?? '',
    lastName: user?.lastName ?? '',
    email: user?.email ?? '',
  });
  const [profileMsg, setProfileMsg] = useState('');
  const [profileError, setProfileError] = useState('');
  const profileMutation = useMutation({
    mutationFn: () => api.patch('/auth/api/v1/auth/me', profileForm),
    onSuccess: async () => {
      qc.invalidateQueries({ queryKey: ['me'] });
      await refreshSession();
      setProfileError('');
      setProfileMsg('Profil mis à jour !');
      setTimeout(() => setProfileMsg(''), 3000);
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } }).response?.data?.message;
      setProfileError(msg ?? 'Erreur lors de la mise à jour du profil.');
    },
  });

  const tenantMutation = useMutation({
    mutationFn: (data: typeof tenantForm) =>
      api.put<Tenant>(`/tenants/api/v1/tenants/${tenantId}/branding`, data).then(r => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['tenant', tenantId] });
      setTenantMsg('Modifications enregistrées !');
      setTimeout(() => setTenantMsg(''), 3000);
    },
  });

  async function requestOtp() {
    if (!currentPwd) { setPwdError('Entrez votre mot de passe actuel.'); return; }
    setPwdLoading(true);
    setPwdError('');
    try {
      await api.post('/auth/api/v1/auth/password/otp-request', { currentPassword: currentPwd });
      setOtpSent(true);
      setPwdMsg('Code OTP envoyé sur votre téléphone.');
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } }).response?.data?.message;
      setPwdError(msg ?? 'Erreur lors de l\'envoi du code.');
    } finally {
      setPwdLoading(false);
    }
  }

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    if (!otpCode || !newPwd) { setPwdError('Remplissez tous les champs.'); return; }
    if (!/^\d{4}$/.test(newPwd)) { setPwdError('Le nouveau code doit comporter exactement 4 chiffres.'); return; }
    setPwdLoading(true);
    setPwdError('');
    try {
      await api.put('/auth/api/v1/auth/password', { currentPassword: currentPwd, otpCode, newPassword: newPwd });
      setPwdMsg('Mot de passe modifié avec succès !');
      setCurrentPwd(''); setOtpCode(''); setNewPwd(''); setOtpSent(false);
      setTimeout(() => setPwdMsg(''), 3000);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } }).response?.data?.message;
      setPwdError(msg ?? 'Erreur lors du changement de mot de passe.');
    } finally {
      setPwdLoading(false);
    }
  }

  function setTenantField(k: keyof typeof tenantForm) {
    return (e: React.ChangeEvent<HTMLInputElement>) =>
      setTenantForm(f => ({ ...f, [k]: e.target.value }));
  }

  return (
    <div className="animate-in space-y-5 max-w-2xl">
      {showSearchGym && <SearchGymModal onClose={() => setShowSearchGym(false)} />}

      <PageHeader title="Profil" subtitle="Gérez vos informations et paramètres" />

      {!canEditOwnAccount && (
        <div className="flex items-start gap-3 p-4 rounded-2xl" style={{ background: 'rgba(167,139,250,0.08)', border: '1px solid rgba(167,139,250,0.2)' }}>
          <User size={16} className="flex-shrink-0 mt-0.5" style={{ color: '#a78bfa' }} />
          <p className="text-xs" style={{ color: 'var(--text-2)' }}>
            Votre identité et votre mot de passe sont gérés par le propriétaire de la salle
            (écran "Mon équipe"). Contactez-le si vous devez changer une information.
          </p>
        </div>
      )}

      {/* Account card */}
      <Card padding="md">
        <div className="flex items-center gap-4 mb-5">
          {isClient && myClientId ? (
            <label className="relative cursor-pointer group flex-shrink-0" title="Changer la photo">
              <Avatar name={user?.email ?? user?.phone ?? ''} size="lg" src={resolveLogoUrl(clientProfile?.photoUrl)} />
              <span
                className="absolute inset-0 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                style={{ background: 'rgba(0,0,0,0.5)' }}
              >
                {photoMutation.isPending ? <Spinner size="sm" /> : <Camera size={16} className="text-white" />}
              </span>
              <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={handlePhotoChange} />
            </label>
          ) : (
            <Avatar name={user?.email ?? user?.phone ?? ''} size="lg" />
          )}
          <div className="flex-1 min-w-0">
            <p className="text-base font-bold text-[var(--text)] truncate">{user?.email ?? user?.phone}</p>
            <p className="text-sm text-[var(--text-2)] truncate">{user?.phone}</p>
            <Badge variant={user?.role === 'GYM_OWNER' ? 'active' : 'pending'} className="mt-1">
              {user?.role?.replace('_', ' ')}
            </Badge>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 text-sm">
          <div className="bg-[var(--surface-2)] rounded-xl p-3 min-w-0">
            <div className="flex items-center gap-1.5 text-[var(--text-3)] text-xs mb-1">
              <Phone size={11} /> Téléphone
            </div>
            <p className="text-[var(--text)] font-medium truncate">{user?.phone}</p>
          </div>
          <div className="bg-[var(--surface-2)] rounded-xl p-3 min-w-0">
            <div className="flex items-center gap-1.5 text-[var(--text-3)] text-xs mb-1">
              <Mail size={11} /> Email
            </div>
            <p className="text-[var(--text)] font-medium truncate">{user?.email ?? '—'}</p>
          </div>
        </div>
      </Card>

      {/* Navigation rapide (écran 14 de la maquette) — accès secondaires client uniquement.
          "Rejoindre une salle" retrouve sa place ici (constat n°6) : l'onglet du bas devient
          "Séries", utile au quotidien, plutôt qu'une action ponctuelle. */}
      {isClient && (
        <Card padding="none" className="overflow-hidden divide-y" style={{ borderColor: 'var(--border)' }}>
          <ProfileRow icon={<Wallet size={16} />} label="Mes paiements" onClick={() => navigate('/client/payments')} />
          <ProfileRow icon={<Scale size={16} />} label="Mon suivi" onClick={() => navigate('/client/progress')} />
          <ProfileRow icon={<Gift size={16} />} label="Programme de parrainage" onClick={() => navigate('/profile/referral')} />
          <ProfileRow icon={<KeyRound size={16} />} label="Changer mon code" onClick={() => navigate('/login/pin/setup?from=profile')} />
          <ProfileRow icon={<Search size={16} />} label="Rejoindre une salle" onClick={() => setShowSearchGym(true)} />
          <ProfileRow icon={<LogOut size={16} />} label="Se déconnecter" danger onClick={handleLogout} />
        </Card>
      )}

      {/* Prénom / Nom — pas pour STAFF, géré par le propriétaire */}
      {canEditOwnAccount && (
      <Card padding="md">
        <h3 className="text-sm font-semibold text-[var(--text)] mb-4 flex items-center gap-2">
          <User size={15} className="text-[var(--text-2)]" />
          Identité
        </h3>
        <form onSubmit={e => { e.preventDefault(); profileMutation.mutate(); }} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Prénom"
              value={profileForm.firstName}
              onChange={e => setProfileForm(f => ({ ...f, firstName: e.target.value }))}
              placeholder="Votre prénom"
            />
            <Input
              label="Nom"
              value={profileForm.lastName}
              onChange={e => setProfileForm(f => ({ ...f, lastName: e.target.value }))}
              placeholder="Votre nom"
            />
          </div>
          <Input
            label="Email"
            type="email"
            value={profileForm.email}
            onChange={e => setProfileForm(f => ({ ...f, email: e.target.value }))}
            placeholder="votre@email.com"
            leftIcon={<Mail size={14} />}
          />
          {profileError && (
            <p className="text-xs text-[#f87171] bg-[rgba(239,68,68,0.08)] border border-[rgba(239,68,68,0.2)] rounded-lg px-3 py-2">
              {profileError}
            </p>
          )}
          {profileMsg && <p className="text-xs text-green-400">{profileMsg}</p>}
          <Button type="submit" variant="primary" size="sm" loading={profileMutation.isPending}>
            <Save size={13} className="mr-1.5" /> Enregistrer
          </Button>
        </form>
      </Card>
      )}

      {/* Password change — pas pour STAFF, géré par le propriétaire */}
      {canEditOwnAccount && (
      <Card padding="md">
        <h3 className="text-sm font-semibold text-[var(--text)] mb-4 flex items-center gap-2">
          <Lock size={15} className="text-[var(--text-2)]" />
          Changer le mot de passe
        </h3>
        <form onSubmit={otpSent ? changePassword : (e) => { e.preventDefault(); requestOtp(); }} className="space-y-3">
          <Input
            label="Mot de passe actuel"
            type="password"
            placeholder="••••••••"
            value={currentPwd}
            onChange={(e) => setCurrentPwd(e.target.value.replace(/\D/g, '').slice(0, 4))}
            inputMode="numeric"
            maxLength={4}
            leftIcon={<Lock size={14} />}
            disabled={otpSent}
          />
          {otpSent && (
            <>
              <Input
                label="Code OTP"
                type="text"
                inputMode="numeric"
                placeholder="123456"
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value)}
              />
              <Input
                label="Nouveau mot de passe"
                type={showNew ? 'text' : 'password'}
                placeholder="Minimum 6 caractères"
                value={newPwd}
                onChange={(e) => setNewPwd(e.target.value.replace(/\D/g, '').slice(0, 4))}
                inputMode="numeric"
                maxLength={4}
                leftIcon={<Lock size={14} />}
                rightIcon={
                  <button type="button" onClick={() => setShowNew(v => !v)} className="text-[var(--text-3)] hover:text-[var(--text-2)]">
                    {showNew ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                }
              />
            </>
          )}
          {pwdError && (
            <p className="text-xs text-[#f87171] bg-[rgba(239,68,68,0.08)] border border-[rgba(239,68,68,0.2)] rounded-lg px-3 py-2">
              {pwdError}
            </p>
          )}
          {pwdMsg && (
            <p className="text-xs text-[#6ee7b7] bg-[rgba(16,185,129,0.08)] border border-[rgba(16,185,129,0.2)] rounded-lg px-3 py-2">
              {pwdMsg}
            </p>
          )}
          <Button type="submit" size="sm" loading={pwdLoading} icon={<Lock size={13} />}>
            {otpSent ? 'Confirmer' : 'Envoyer le code OTP'}
          </Button>
        </form>
      </Card>
      )}

      {/* Tenant branding — only for GYM_OWNER */}
      {isOwner && tenantLoading && (
        <Card padding="md">
          <div className="flex items-center gap-3">
            <div className="w-5 h-5 border-2 border-[#22d3ee] border-t-transparent rounded-full animate-spin" />
            <span className="text-sm text-[var(--text-2)]">Chargement des infos de la salle…</span>
          </div>
        </Card>
      )}
      {isOwner && !tenantLoading && tenantError && (
        <Card padding="md">
          <p className="text-sm text-[#f87171]">
            Impossible de charger les informations de la salle. Vérifiez votre connexion.
          </p>
          <p className="text-xs text-[var(--text-3)] mt-1">tenantId: {tenantId || 'non défini'}</p>
        </Card>
      )}
      {isOwner && !tenantLoading && !tenantError && !tenant && !tenantId && (
        <Card padding="md">
          <p className="text-sm text-[var(--text-2)]">Aucune salle associée à votre compte.</p>
        </Card>
      )}
      {isOwner && tenant && (
        <Card padding="md">
          <h3 className="text-sm font-semibold text-[var(--text)] mb-4 flex items-center gap-2">
            <Building2 size={15} className="text-[var(--text-2)]" />
            Informations de la salle
          </h3>
          <form
            onSubmit={(e) => { e.preventDefault(); tenantMutation.mutate(tenantForm); }}
            className="space-y-3"
          >
            <Input label="Nom de la salle" placeholder="FitZone Dakar" value={tenantForm.name} onChange={setTenantField('name')} leftIcon={<Building2 size={14} />} />
            <Input label="Description" placeholder="La meilleure salle de sport..." value={tenantForm.description} onChange={setTenantField('description')} />
            <div className="grid grid-cols-2 gap-3">
              <PhoneInput label="Téléphone" value={tenantForm.phone} onChange={(phone) => setTenantForm(f => ({ ...f, phone }))} />
              <Input label="Email" type="email" placeholder="contact@salle.com" value={tenantForm.email} onChange={setTenantField('email')} leftIcon={<Mail size={14} />} />
            </div>
            <Input label="Adresse" placeholder="Rue 10, Dakar" value={tenantForm.address} onChange={setTenantField('address')} />
            <Input label="Horaires d'ouverture" placeholder="Lun-Sam 06h-22h" value={tenantForm.openingHours} onChange={setTenantField('openingHours')} />
            <Input label="Message de bienvenue" placeholder="Bienvenue !" value={tenantForm.welcomeMessage} onChange={setTenantField('welcomeMessage')} />
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-[var(--text-2)] uppercase tracking-wide block mb-1.5">Couleur principale</label>
                <div className="flex items-center gap-2">
                  <input type="color" value={tenantForm.primaryColor} onChange={setTenantField('primaryColor')} className="w-9 h-9 rounded-lg border-0 bg-transparent cursor-pointer" />
                  <span className="text-sm text-[var(--text)]">{tenantForm.primaryColor}</span>
                </div>
              </div>
              <div>
                <label className="text-xs font-medium text-[var(--text-2)] uppercase tracking-wide block mb-1.5">Couleur secondaire</label>
                <div className="flex items-center gap-2">
                  <input type="color" value={tenantForm.secondaryColor} onChange={setTenantField('secondaryColor')} className="w-9 h-9 rounded-lg border-0 bg-transparent cursor-pointer" />
                  <span className="text-sm text-[var(--text)]">{tenantForm.secondaryColor}</span>
                </div>
              </div>
            </div>
            {tenantMsg && (
              <p className="text-xs text-[#6ee7b7] bg-[rgba(16,185,129,0.08)] border border-[rgba(16,185,129,0.2)] rounded-lg px-3 py-2">
                {tenantMsg}
              </p>
            )}
            <Button type="submit" size="sm" loading={tenantMutation.isPending} icon={<Save size={13} />}>
              Enregistrer
            </Button>
          </form>
        </Card>
      )}

      {/* Account info */}
      <Card padding="md">
        <h3 className="text-sm font-semibold text-[var(--text)] mb-3 flex items-center gap-2">
          <User size={15} className="text-[var(--text-2)]" />
          Informations du compte
        </h3>
        <div className="space-y-2 text-xs text-[var(--text-2)]">
          <div className="flex justify-between">
            <span>ID utilisateur</span>
            <span className="font-mono text-[var(--text-3)]">{user?.id?.slice(0, 20)}…</span>
          </div>
          <div className="flex justify-between">
            <span>Rôle</span>
            <span className="text-[var(--text)]">{user?.role}</span>
          </div>
          {tenantId && (
            <div className="flex justify-between">
              <span>ID Salle</span>
              <span className="font-mono text-[var(--text-3)]">{tenantId?.slice(0, 20)}…</span>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
