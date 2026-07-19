import { useState, useEffect } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, User, Phone, Mail, Save } from 'lucide-react';
import { useAuthStore } from '../../store/auth.store';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { PageHeader } from '../../components/ui/PageHeader';
import api from '../../lib/api';
import { sanitizePhoneInput } from '../../lib/phone';
import type { Client } from '../../types';

export default function ClientFormPage() {
  const { id } = useParams<{ id: string }>();
  const isEdit = !!id;
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user } = useAuthStore();
  const adminTenantId = searchParams.get('tenantId');
  const tenantId = user?.tenantId ?? '';
  const backLink = adminTenantId ? `/clients/${id}?tenantId=${adminTenantId}` : '/clients';

  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    phone: '',
    email: '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [loadingData, setLoadingData] = useState(isEdit);

  useEffect(() => {
    if (!isEdit) return;
    setLoadingData(true);
    api.get<Client>(`/clients/api/v1/clients/${id}`)
      .then(r => {
        const c = r.data;
        setForm({ firstName: c.firstName, lastName: c.lastName, phone: c.phone, email: c.email ?? '' });
      })
      .catch((err) => {
        if (err.response?.status === 404) {
          navigate(backLink);
        } else {
          setErrors({ submit: 'Impossible de charger ce client. Vérifiez votre connexion et réessayez.' });
        }
      })
      .finally(() => setLoadingData(false));
  }, [id, isEdit, navigate]);

  function validate() {
    const e: Record<string, string> = {};
    if (!form.firstName.trim()) e.firstName = 'Prénom requis';
    if (!form.lastName.trim()) e.lastName = 'Nom requis';
    if (!form.phone.trim()) e.phone = 'Téléphone requis';
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!validate()) return;
    setLoading(true);
    try {
      if (isEdit) {
        await api.put(`/clients/api/v1/clients/${id}/profile`, {
          ...form,
          ...(form.email ? {} : {}),
        });
        navigate(backLink);
      } else {
        // Le backend crée le compte du client si besoin et lui envoie ses identifiants par SMS/email.
        const { data: created } = await api.post<Client>(`/clients/api/v1/tenants/${tenantId}/clients`, form);
        navigate(`/clients/${created.id}`);
      }
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } }).response?.data?.message;
      setErrors({ submit: msg ?? 'Une erreur est survenue.' });
    } finally {
      setLoading(false);
    }
  }

  function set(field: keyof typeof form) {
    return (e: React.ChangeEvent<HTMLInputElement>) =>
      setForm(f => ({ ...f, [field]: field === 'phone' ? sanitizePhoneInput(e.target.value) : e.target.value }));
  }

  if (loadingData) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-6 h-6 border-2 border-[var(--accent)] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="animate-in space-y-5 max-w-lg">
      <button
        onClick={() => navigate(backLink)}
        className="flex items-center gap-1.5 text-sm text-[var(--text-2)] hover:text-[var(--text)] transition-colors"
      >
        <ArrowLeft size={14} /> {adminTenantId ? 'Retour au client' : 'Retour aux clients'}
      </button>

      <PageHeader
        title={isEdit ? 'Modifier le client' : 'Nouveau client'}
        subtitle={isEdit ? 'Mettre à jour les informations' : 'Ajouter un nouveau membre'}
      />

      <Card padding="lg">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Prénom *"
              placeholder="Mohamed"
              value={form.firstName}
              onChange={set('firstName')}
              leftIcon={<User size={15} />}
              error={errors.firstName}
            />
            <Input
              label="Nom *"
              placeholder="Diallo"
              value={form.lastName}
              onChange={set('lastName')}
              leftIcon={<User size={15} />}
              error={errors.lastName}
            />
          </div>
          <Input
            label="Téléphone *"
            type="tel"
            placeholder="+221 77 000 00 00"
            value={form.phone}
            onChange={set('phone')}
            leftIcon={<Phone size={15} />}
            error={errors.phone}
          />
          <Input
            label="Email (optionnel)"
            type="email"
            placeholder="client@exemple.com"
            value={form.email}
            onChange={set('email')}
            leftIcon={<Mail size={15} />}
          />

          {errors.submit && (
            <p className="text-xs text-[#f87171] bg-[rgba(239,68,68,0.08)] border border-[rgba(239,68,68,0.2)] rounded-lg px-3 py-2">
              {errors.submit}
            </p>
          )}

          <div className="flex gap-3 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => navigate(backLink)}
              className="flex-1"
            >
              Annuler
            </Button>
            <Button
              type="submit"
              loading={loading}
              icon={<Save size={14} />}
              className="flex-1"
            >
              {isEdit ? 'Enregistrer' : 'Créer le client'}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
