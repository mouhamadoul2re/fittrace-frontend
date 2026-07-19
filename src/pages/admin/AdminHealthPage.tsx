import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, Heart, TrendingDown, Users } from 'lucide-react';
import { PageHeader } from '../../components/ui/PageHeader';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Spinner } from '../../components/ui/Spinner';
import api from '../../lib/api';

interface ClientHealth {
  clientId: string;
  name: string;
  email: string;
  phone: string;
  score: number; // 0-100
  risk: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  reason: string;
  lastCheckin: string;
}

const RISK_COLORS: Record<string, { bg: string; border: string; text: string }> = {
  CRITICAL: { bg: 'rgba(248,113,113,0.1)', border: 'rgba(248,113,113,0.3)', text: '#f87171' },
  HIGH: { bg: 'rgba(251,146,60,0.1)', border: 'rgba(251,146,60,0.3)', text: '#fb923c' },
  MEDIUM: { bg: 'rgba(234,179,8,0.1)', border: 'rgba(234,179,8,0.3)', text: '#eab308' },
  LOW: { bg: 'rgba(74,222,128,0.1)', border: 'rgba(74,222,128,0.3)', text: '#4ade80' },
};

export default function AdminHealthPage() {
  const navigate = useNavigate();
  const [filterRisk, setFilterRisk] = useState<string>('ALL');

  const { data: healthScores = [], isLoading } = useQuery({
    queryKey: ['client-health'],
    queryFn: () => api.get<ClientHealth[]>('/clients/api/v1/health-scores').then(r => r.data).catch(() => []),
  });

  const stats = {
    critical: healthScores.filter(h => h.risk === 'CRITICAL').length,
    high: healthScores.filter(h => h.risk === 'HIGH').length,
    total: healthScores.length,
  };

  const filtered = filterRisk === 'ALL' ? healthScores : healthScores.filter(h => h.risk === filterRisk);

  return (
    <div className="animate-in space-y-6 pb-20 md:pb-0">
      <PageHeader
        title="Client Health"
        subtitle="Qui risque de partir? Agis maintenant"
      />

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card padding="md">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-white/60">Critique</p>
              <p className="text-2xl font-bold text-[#f87171]">{stats.critical}</p>
            </div>
            <AlertTriangle size={32} className="text-[#f87171] opacity-20" />
          </div>
        </Card>
        <Card padding="md">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-white/60">À Risque</p>
              <p className="text-2xl font-bold text-[#fb923c]">{stats.high}</p>
            </div>
            <TrendingDown size={32} className="text-[#fb923c] opacity-20" />
          </div>
        </Card>
        <Card padding="md">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-white/60">Total Clients</p>
              <p className="text-2xl font-bold text-white">{stats.total}</p>
            </div>
            <Users size={32} className="text-white opacity-20" />
          </div>
        </Card>
      </div>

      {/* Filtres */}
      <div className="flex gap-2 flex-wrap">
        {(['ALL', 'CRITICAL', 'HIGH', 'MEDIUM', 'LOW'] as const).map(risk => (
          <button
            key={risk}
            onClick={() => setFilterRisk(risk)}
            className="px-4 py-2 rounded-full text-sm font-bold transition-all"
            style={{
              background: filterRisk === risk ? (RISK_COLORS[risk]?.bg || 'rgba(34,211,238,0.15)') : 'rgba(var(--ink-rgb),0.04)',
              color: filterRisk === risk ? (RISK_COLORS[risk]?.text || '#22d3ee') : 'var(--text-2)',
              border: filterRisk === risk ? `1px solid ${RISK_COLORS[risk]?.border || 'rgba(34,211,238,0.3)'}` : '1px solid rgba(var(--ink-rgb),0.08)',
            }}
          >
            {risk === 'ALL' ? 'Tous' : risk}
          </button>
        ))}
      </div>

      {/* Liste clients */}
      <Card padding="none">
        {isLoading ? (
          <div className="flex justify-center py-16">
            <Spinner size="lg" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-16 text-center">
            <Heart size={32} className="mx-auto mb-4 text-green-500" />
            <p className="text-white/60">Tous tes clients vont bien! 🎉</p>
          </div>
        ) : (
          <div className="divide-y divide-white/5">
            {filtered.map(client => {
              const colors = RISK_COLORS[client.risk];
              return (
                <div
                  key={client.clientId}
                  className="p-4 flex items-start justify-between hover:bg-white/5 transition-colors"
                  style={{ borderLeft: `4px solid ${colors.text}` }}
                >
                  <div className="flex-1">
                    <p className="font-semibold text-white">{client.name}</p>
                    <p className="text-xs text-white/60">{client.email} • {client.phone}</p>
                    <p className="text-xs mt-2" style={{ color: colors.text }}>
                      {client.reason}
                    </p>
                  </div>

                  <div className="flex items-center gap-3 ml-4">
                    <div className="text-right">
                      <div className="text-2xl font-bold" style={{ color: colors.text }}>
                        {client.score}
                      </div>
                      <div className="text-xs text-white/40">/ 100</div>
                    </div>
                    <Button size="sm" onClick={() => navigate(`/clients/${client.clientId}`)}>
                      Intervenir
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
