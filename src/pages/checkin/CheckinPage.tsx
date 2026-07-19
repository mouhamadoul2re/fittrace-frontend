import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { QrCode, Search, CheckCircle2, XCircle, Users, Send, Download, Share2, Printer, Copy, ExternalLink } from 'lucide-react';
import { useAuthStore } from '../../store/auth.store';
import { PageHeader } from '../../components/ui/PageHeader';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Avatar } from '../../components/ui/Avatar';
import { Badge, statusVariant } from '../../components/ui/Badge';
import { EmptyState } from '../../components/ui/EmptyState';
import api from '../../lib/api';
import { resolveLogoUrl } from '../../lib/media';
import type { Client, CheckInResponse, Tenant } from '../../types';

type Mode = 'qr' | 'manual';

interface CheckinResult extends CheckInResponse {
  timestamp: Date;
}

export default function CheckinPage() {
  const { user } = useAuthStore();
  const tenantId = user?.tenantId ?? '';
  const qc = useQueryClient();

  const [mode, setMode] = useState<Mode>('qr');
  const [qrInput, setQrInput] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<CheckinResult | null>(null);
  const [error, setError] = useState('');
  const [shareState, setShareState] = useState<'idle' | 'working' | 'done'>('idle');
  const [copied, setCopied] = useState(false);

  const { data: tenant } = useQuery<Tenant>({
    queryKey: ['tenant', tenantId],
    queryFn: () => api.get<Tenant>(`/tenants/api/v1/tenants/${tenantId}`).then(r => r.data),
    enabled: !!tenantId && mode === 'qr',
  });

  const { data: clients } = useQuery({
    queryKey: ['clients', tenantId],
    queryFn: () => api.get<Client[]>(`/clients/api/v1/tenants/${tenantId}/clients`).then(r => r.data),
    enabled: mode === 'manual' && !!tenantId,
  });

  const joinUrl = tenant ? `${window.location.origin}/join/${tenant.qrCodeToken}` : '';
  const qrUrl = joinUrl
    ? `https://api.qrserver.com/v1/create-qr-code/?size=280x280&data=${encodeURIComponent(joinUrl)}&bgcolor=030407&color=22d3ee&format=png`
    : '';

  async function processCheckin(clientId: string) {
    if (!clientId || !tenantId) return;
    setLoading(true);
    setError('');
    setResult(null);
    try {
      const { data } = await api.post<CheckInResponse>('/checkins/api/v1/checkins', { clientId, tenantId });
      setResult({ ...data, timestamp: new Date() });
      setQrInput('');
      qc.invalidateQueries({ queryKey: ['today-checkins', tenantId] });
      qc.invalidateQueries({ queryKey: ['client-checkins', clientId, tenantId] });
      qc.invalidateQueries({ queryKey: ['my-checkins', clientId, tenantId] });
      qc.invalidateQueries({ queryKey: ['client-streak', clientId, tenantId] });
      qc.invalidateQueries({ queryKey: ['week-activity', tenantId] });
      qc.invalidateQueries({ queryKey: ['peak-hours', tenantId] });
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } }).response?.data?.message;
      setError(msg ?? 'Erreur lors du check-in.');
    } finally {
      setLoading(false);
    }
  }

  async function handleQrSubmit(e: React.FormEvent) {
    e.preventDefault();
    await processCheckin(qrInput.trim());
  }

  const qrFileName = `qr-code-${(tenant?.name ?? 'salle').replace(/\s+/g, '-').toLowerCase()}.png`;

  async function fetchQrFile(): Promise<File> {
    const res = await fetch(qrUrl);
    const blob = await res.blob();
    return new File([blob], qrFileName, { type: 'image/png' });
  }

  async function downloadQr() {
    if (!qrUrl) return;
    setShareState('working');
    try {
      const file = await fetchQrFile();
      const url = URL.createObjectURL(file);
      const a = document.createElement('a');
      a.href = url;
      a.download = qrFileName;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setShareState('idle');
    }
  }

  async function shareQr() {
    if (!qrUrl) return;
    setShareState('working');
    try {
      const file = await fetchQrFile();
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: tenant?.name ?? 'QR Code salle',
          text: `Scannez pour rejoindre ${tenant?.name ?? 'la salle'} ou badger votre entrée`,
        });
      } else {
        await downloadQr();
        return;
      }
    } catch (err) {
      if ((err as Error)?.name !== 'AbortError') await downloadQr();
    } finally {
      setShareState('idle');
    }
  }

  function copyLink() {
    if (!joinUrl) return;
    navigator.clipboard.writeText(joinUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function printQr() {
    if (!qrUrl) return;
    const win = window.open('', '_blank');
    if (!win) return;
    win.document.write(`
      <html><head><title>QR Code — ${tenant?.name ?? 'Salle'}</title></head>
      <body style="display:flex;flex-direction:column;align-items:center;justify-content:center;height:100vh;margin:0;font-family:sans-serif;">
        <img src="${qrUrl}" width="320" height="320" />
        <p style="font-size:20px;font-weight:700;margin-top:16px;">${tenant?.name ?? ''}</p>
        <p style="font-size:14px;color:#555;">Scannez pour rejoindre ou badger votre entrée</p>
      </body></html>
    `);
    win.document.close();
    win.focus();
    win.print();
  }

  const filteredClients = (clients ?? []).filter(c => {
    if (!search) return true;
    const name = `${c.firstName} ${c.lastName} ${c.phone}`.toLowerCase();
    return name.includes(search.toLowerCase());
  });

  return (
    <div className="animate-in space-y-5">
      <PageHeader
        title="Contrôle d'accès"
        subtitle="Affichez le QR de la salle ou sélectionnez un client manuellement"
      />

      {/* Mode switcher */}
      <div className="flex gap-2">
        <button
          onClick={() => { setMode('qr'); setResult(null); setError(''); }}
          className={[
            'flex items-center gap-2 px-4 h-9 rounded-xl text-sm font-medium transition-all duration-150',
            mode === 'qr'
              ? 'bg-[var(--accent)] text-white'
              : 'bg-[rgba(var(--ink-rgb),0.04)] border border-[var(--border)] text-[var(--text-2)] hover:text-[var(--text)]',
          ].join(' ')}
        >
          <QrCode size={15} /> QR Code salle
        </button>
        <button
          onClick={() => { setMode('manual'); setResult(null); setError(''); }}
          className={[
            'flex items-center gap-2 px-4 h-9 rounded-xl text-sm font-medium transition-all duration-150',
            mode === 'manual'
              ? 'bg-[var(--accent)] text-white'
              : 'bg-[rgba(var(--ink-rgb),0.04)] border border-[var(--border)] text-[var(--text-2)] hover:text-[var(--text)]',
          ].join(' ')}
        >
          <Users size={15} /> Manuel
        </button>
      </div>

      {/* Result card */}
      {result && (
        <div className={[
          'rounded-2xl border p-5 flex items-center gap-4 scale-in',
          result.accessGranted
            ? 'border-[rgba(16,185,129,0.3)] bg-[rgba(16,185,129,0.06)]'
            : 'border-[rgba(239,68,68,0.3)] bg-[rgba(239,68,68,0.06)]',
        ].join(' ')}>
          <div className={`w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0 ${result.accessGranted ? 'bg-[rgba(16,185,129,0.15)]' : 'bg-[rgba(239,68,68,0.15)]'}`}>
            {result.accessGranted
              ? <CheckCircle2 size={24} className="text-[#10b981]" />
              : <XCircle size={24} className="text-[#ef4444]" />}
          </div>
          <div>
            <p className={`text-base font-bold ${result.accessGranted ? 'text-[#6ee7b7]' : 'text-[#fca5a5]'}`}>
              {result.accessGranted ? 'Accès autorisé' : 'Accès refusé'}
            </p>
            {result.clientName && (
              <p className="text-sm text-[var(--text)]">{result.clientName}</p>
            )}
            {result.denialReason && (
              <p className="text-xs text-[#fca5a5] mt-0.5">{result.denialReason}</p>
            )}
            <p className="text-xs text-[var(--text-3)] mt-0.5">
              {result.timestamp.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
            </p>
          </div>
        </div>
      )}

      {error && (
        <p className="text-xs text-[#f87171] bg-[rgba(239,68,68,0.08)] border border-[rgba(239,68,68,0.2)] rounded-lg px-4 py-3">
          {error}
        </p>
      )}

      {/* QR mode — le QR de la salle s'affiche ici (écran/tablette à l'accueil) ; chaque client le scanne avec son propre téléphone pour badger. */}
      {mode === 'qr' && (
        <Card padding="lg">
          <div className="flex flex-col items-center gap-5">
            {qrUrl ? (
              <div
                className="rounded-2xl p-4"
                style={{ background: 'rgba(34,211,238,0.05)', border: '1px solid rgba(34,211,238,0.15)' }}
              >
                <img
                  src={qrUrl}
                  alt="QR Code de la salle"
                  width={220}
                  height={220}
                  className="rounded-xl"
                  style={{ imageRendering: 'pixelated' }}
                />
              </div>
            ) : (
              <div className="w-20 h-20 rounded-3xl bg-[rgba(99,102,241,0.08)] border-2 border-dashed border-[rgba(99,102,241,0.3)] flex items-center justify-center">
                <QrCode size={36} className="text-[var(--accent)]" />
              </div>
            )}
            <div className="text-center">
              <p className="text-sm font-medium text-[var(--text)]">Faites scanner ce QR code par vos clients</p>
              <p className="text-xs text-[var(--text-2)] mt-0.5">
                Chaque client le scanne avec son propre téléphone pour badger son entrée — aucune action de votre part n'est nécessaire
              </p>
            </div>

            {qrUrl && (
              <div className="flex gap-2 w-full max-w-md">
                <Button
                  variant="secondary"
                  size="sm"
                  className="flex-1"
                  loading={shareState === 'working'}
                  icon={<Share2 size={13} />}
                  onClick={shareQr}
                >
                  Partager
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  className="flex-1"
                  loading={shareState === 'working'}
                  icon={<Download size={13} />}
                  onClick={downloadQr}
                >
                  Télécharger
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  className="flex-1"
                  icon={<Printer size={13} />}
                  onClick={printQr}
                >
                  Imprimer
                </Button>
              </div>
            )}

            {joinUrl && (
              <div className="w-full max-w-md">
                <div
                  className="w-full rounded-xl px-4 py-3 flex items-center gap-2"
                  style={{ background: 'rgba(var(--ink-rgb),0.04)', border: '1px solid rgba(var(--ink-rgb),0.08)' }}
                >
                  <code className="text-xs flex-1 truncate" style={{ color: '#22d3ee' }}>{joinUrl}</code>
                  <button onClick={copyLink} className="flex-shrink-0 text-white/40 hover:text-white/80 transition-colors">
                    <Copy size={14} />
                  </button>
                  <a href={joinUrl} target="_blank" rel="noopener noreferrer" className="flex-shrink-0 text-white/40 hover:text-white/80 transition-colors">
                    <ExternalLink size={14} />
                  </a>
                </div>
                {copied && (
                  <p className="text-xs mt-2 font-semibold text-center" style={{ color: '#4ade80' }}>✓ Lien copié !</p>
                )}
              </div>
            )}

            <p className="text-xs text-[var(--text-3)]">Ou enregistrez une entrée manuellement ci-dessous</p>
            <form onSubmit={handleQrSubmit} className="flex gap-2 w-full max-w-md">
              <Input
                placeholder="ID client (saisie manuelle)..."
                value={qrInput}
                onChange={(e) => setQrInput(e.target.value)}
                leftIcon={<QrCode size={15} />}
                className="flex-1"
              />
              <Button
                type="submit"
                loading={loading}
                disabled={!qrInput.trim()}
                icon={<Send size={14} />}
              >
                Valider
              </Button>
            </form>
          </div>
        </Card>
      )}

      {/* Manual mode */}
      {mode === 'manual' && (
        <Card padding="none">
          <div className="px-5 py-3 border-b border-[var(--border)]">
            <Input
              placeholder="Rechercher un client..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              leftIcon={<Search size={15} />}
            />
          </div>
          <div className="divide-y divide-[var(--border)] max-h-[450px] overflow-y-auto">
            {filteredClients.length === 0 ? (
              <EmptyState icon={<Users size={20} />} title="Aucun client trouvé" />
            ) : (
              filteredClients.map(c => {
                const name = c.fullName ?? `${c.firstName} ${c.lastName}`;
                return (
                  <div
                    key={c.id}
                    className="flex items-center gap-3 px-5 py-3 hover:bg-[rgba(var(--ink-rgb),0.02)] transition-colors"
                  >
                    <Avatar name={name} size="sm" src={resolveLogoUrl(c.photoUrl)} />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-[var(--text)] truncate">{name}</p>
                      <p className="text-xs text-[var(--text-3)]">{c.phone}</p>
                    </div>
                    <Badge variant={statusVariant(c.status)}>{c.status}</Badge>
                    <Button
                      size="sm"
                      loading={loading}
                      disabled={c.status !== 'ACTIVE'}
                      onClick={() => processCheckin(c.id)}
                      icon={<CheckCircle2 size={13} />}
                    >
                      Check-in
                    </Button>
                  </div>
                );
              })
            )}
          </div>
        </Card>
      )}
    </div>
  );
}
