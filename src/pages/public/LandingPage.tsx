import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Dumbbell, Users, CreditCard, QrCode, CalendarDays, TrendingUp,
  Bell, ShieldCheck, Smartphone, Mail, MessageCircle, ArrowRight,
  Check, Menu, X, Sun, Moon,
} from 'lucide-react';
import { Button } from '../../components/ui/Button';
import MeshBackground from '../../components/MeshBackground';
import { useThemeStore } from '../../store/theme.store';

const CONTACT_PHONE = '+221 78 230 56 07';
const CONTACT_PHONE_WA = '221782305607';
const CONTACT_EMAIL = 'fitnessappamine@gmail.com';

const features = [
  { icon: Users, title: 'Gestion des clients', desc: "Fiches membres, historique complet, mesures corporelles et suivi de progression en un seul endroit." },
  { icon: CreditCard, title: 'Abonnements & paiements', desc: 'Wave, Orange Money — suivi automatique des renouvellements, relances et reçus.' },
  { icon: QrCode, title: "Contrôle d'accès QR", desc: "Chaque membre a son QR code personnel : check-in instantané, sans papier, sans erreur." },
  { icon: CalendarDays, title: 'Cours collectifs', desc: 'Planning, réservations, liste d\'attente automatique en cas de complet.' },
  { icon: TrendingUp, title: 'Statistiques en temps réel', desc: "Revenus, taux de fréquentation, heures de pointe, taux de rétention — visibles d'un coup d'œil." },
  { icon: Bell, title: 'Notifications automatiques', desc: 'Rappels d\'expiration, confirmations de paiement, alertes envoyés sans intervention manuelle.' },
  { icon: Smartphone, title: 'Espace client dédié', desc: "Vos membres suivent leur abonnement, réservent leurs cours et voient leur progression depuis leur téléphone." },
  { icon: ShieldCheck, title: 'Multi-personnel sécurisé', desc: "Ajoutez votre équipe avec des rôles et permissions adaptés à chacun." },
];

const audiences = [
  { title: 'Propriétaires de salle', desc: "Pilotez toute votre salle — clients, paiements, accès, équipe — depuis un seul tableau de bord.", points: ['Vue d\'ensemble en temps réel', 'Facturation automatisée', 'Gestion multi-personnel'] },
  { title: 'Coachs & staff', desc: "Gérez les check-ins, les cours et le suivi des membres sans paperasse.", points: ['Check-in QR instantané', 'Planning des cours', 'Suivi des membres'] },
  { title: 'Membres', desc: "Suivez votre abonnement, réservez vos cours et votre progression, où que vous soyez.", points: ['QR code personnel', 'Réservation de cours', 'Historique de paiement'] },
];

export default function LandingPage() {
  const [menuOpen, setMenuOpen] = useState(false);
  const waHref = `https://wa.me/${CONTACT_PHONE_WA}`;
  const { theme, toggle: toggleTheme } = useThemeStore();

  return (
    <div className="min-h-screen relative overflow-x-hidden" style={{ background: 'var(--bg)' }}>
      <MeshBackground />

      {/* ── Navbar ── */}
      <header
        className="sticky top-0 z-50 backdrop-blur-xl landing-header"
        style={{ borderBottom: '1px solid rgba(var(--ink-rgb),0.07)' }}
      >
        <div className="max-w-6xl mx-auto px-5 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center"
              style={{ background: 'linear-gradient(135deg,#22d3ee,#0ea5e9)', boxShadow: '0 0 20px rgba(34,211,238,0.35)' }}
            >
              <Dumbbell size={16} style={{ color: '#030407' }} />
            </div>
            <span className="font-black text-lg tracking-tight">FitTrace</span>
          </div>

          <nav className="hidden md:flex items-center gap-7">
            <a href="#fonctionnalites" className="text-sm font-semibold transition-opacity hover:opacity-70" style={{ color: 'rgba(var(--ink-rgb),0.65)' }}>Fonctionnalités</a>
            <a href="#pour-qui" className="text-sm font-semibold transition-opacity hover:opacity-70" style={{ color: 'rgba(var(--ink-rgb),0.65)' }}>Pour qui ?</a>
            <a href="#contact" className="text-sm font-semibold transition-opacity hover:opacity-70" style={{ color: 'rgba(var(--ink-rgb),0.65)' }}>Contact</a>
          </nav>

          <div className="hidden md:flex items-center gap-3">
            <button
              onClick={toggleTheme}
              className="w-9 h-9 rounded-xl flex items-center justify-center transition-all"
              style={{ color: 'rgba(var(--ink-rgb),0.6)', background: 'rgba(var(--ink-rgb),0.06)' }}
              title={theme === 'dark' ? 'Mode clair' : 'Mode sombre'}
              aria-label="Changer de thème"
            >
              {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            </button>
            <Link to="/login">
              <Button variant="secondary" size="md">Connexion</Button>
            </Link>
            <Link to="/register">
              <Button variant="primary" size="md" icon={<ArrowRight size={15} />}>Créer un compte</Button>
            </Link>
          </div>

          <div className="md:hidden flex items-center gap-2">
            <button
              onClick={toggleTheme}
              className="w-9 h-9 rounded-xl flex items-center justify-center transition-all"
              style={{ color: 'rgba(var(--ink-rgb),0.6)', background: 'rgba(var(--ink-rgb),0.06)' }}
              aria-label="Changer de thème"
            >
              {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            </button>
            <button
              style={{ color: 'var(--text)' }}
              onClick={() => setMenuOpen((v) => !v)}
              aria-label="Menu"
            >
              {menuOpen ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>
        </div>

        {menuOpen && (
          <div className="md:hidden px-5 pb-5 flex flex-col gap-4" style={{ borderTop: '1px solid rgba(var(--ink-rgb),0.07)' }}>
            <a href="#fonctionnalites" onClick={() => setMenuOpen(false)} className="text-sm font-semibold pt-4" style={{ color: 'rgba(var(--ink-rgb),0.65)' }}>Fonctionnalités</a>
            <a href="#pour-qui" onClick={() => setMenuOpen(false)} className="text-sm font-semibold" style={{ color: 'rgba(var(--ink-rgb),0.65)' }}>Pour qui ?</a>
            <a href="#contact" onClick={() => setMenuOpen(false)} className="text-sm font-semibold" style={{ color: 'rgba(var(--ink-rgb),0.65)' }}>Contact</a>
            <div className="flex flex-col gap-2 mt-1">
              <Link to="/login" onClick={() => setMenuOpen(false)}><Button variant="secondary" className="w-full">Connexion</Button></Link>
              <Link to="/register" onClick={() => setMenuOpen(false)}><Button variant="primary" className="w-full" icon={<ArrowRight size={15} />}>Créer un compte</Button></Link>
            </div>
          </div>
        )}
      </header>

      {/* ── Hero ── */}
      <section className="relative max-w-6xl mx-auto px-5 pt-20 pb-24 text-center">
        <div
          className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full mb-7 text-xs font-bold"
          style={{ background: 'rgba(34,211,238,0.1)', border: '1px solid rgba(34,211,238,0.25)', color: '#22d3ee' }}
        >
          <span className="w-1.5 h-1.5 rounded-full" style={{ background: '#4ade80' }} />
          Fait pour les salles de sport en Afrique de l'Ouest
        </div>

        <h1 className="font-black tracking-tight leading-[1.05] mb-6" style={{ fontSize: 'clamp(2.2rem, 6vw, 4rem)' }}>
          La gestion de salle,<br />
          <span style={{ background: 'linear-gradient(135deg,#22d3ee,#0ea5e9)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
            enfin simple.
          </span>
        </h1>

        <p className="max-w-xl mx-auto text-base md:text-lg mb-10" style={{ color: 'rgba(var(--ink-rgb),0.55)' }}>
          Clients, abonnements, paiements, accès QR et cours collectifs — tout ce qu'il faut pour piloter votre salle,
          sur une seule plateforme.
        </p>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <Link to="/register">
            <Button variant="primary" size="lg" icon={<ArrowRight size={17} />}>Créer mon compte gratuitement</Button>
          </Link>
          <a href="#contact">
            <Button variant="secondary" size="lg">Nous contacter</Button>
          </a>
        </div>

        {/* Floating stat badges */}
        <div
          className="hidden lg:flex items-center gap-2 glass-card px-4 py-2.5 animate-float"
          style={{ position: 'absolute', top: '18%', left: '2%', fontSize: '12px', fontWeight: 600, color: 'rgba(var(--ink-rgb),0.75)' }}
        >
          <span>✓</span><span>247 entrées aujourd'hui</span>
        </div>
        <div
          className="hidden lg:flex items-center gap-2 glass-card px-4 py-2.5 animate-float"
          style={{ position: 'absolute', top: '10%', right: '3%', fontSize: '12px', fontWeight: 600, color: 'rgba(var(--ink-rgb),0.75)', animationDelay: '1.2s' }}
        >
          <span>💪</span><span>124 membres actifs</span>
        </div>
        <div
          className="hidden lg:flex items-center gap-2 glass-card px-4 py-2.5 animate-float"
          style={{ position: 'absolute', bottom: '4%', right: '8%', fontSize: '12px', fontWeight: 600, color: 'rgba(var(--ink-rgb),0.75)', animationDelay: '0.6s' }}
        >
          <span>💰</span><span>450K FCFA ce mois</span>
        </div>
      </section>

      {/* ── Fonctionnalités ── */}
      <section id="fonctionnalites" className="relative max-w-6xl mx-auto px-5 py-20">
        <div className="text-center mb-14">
          <h2 className="font-black text-3xl md:text-4xl mb-3">Tout ce qu'il faut, rien de superflu</h2>
          <p style={{ color: 'rgba(var(--ink-rgb),0.5)' }}>Une seule application pour gérer toute votre salle au quotidien.</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {features.map((f, i) => (
            <div key={i} className="glass-card glass-card-hover p-6 animate-in" style={{ animationDelay: `${i * 40}ms` }}>
              <div
                className="w-11 h-11 rounded-xl flex items-center justify-center mb-4"
                style={{ background: 'rgba(34,211,238,0.1)', border: '1px solid rgba(34,211,238,0.2)' }}
              >
                <f.icon size={19} style={{ color: '#22d3ee' }} />
              </div>
              <h3 className="font-bold text-sm mb-2">{f.title}</h3>
              <p className="text-xs leading-relaxed" style={{ color: 'rgba(var(--ink-rgb),0.5)' }}>{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── Pour qui ── */}
      <section id="pour-qui" className="relative max-w-6xl mx-auto px-5 py-20">
        <div className="text-center mb-14">
          <h2 className="font-black text-3xl md:text-4xl mb-3">Pensé pour toute la salle</h2>
          <p style={{ color: 'rgba(var(--ink-rgb),0.5)' }}>Propriétaires, staff et membres — chacun a son espace.</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {audiences.map((a, i) => (
            <div key={i} className="glass-card p-7">
              <h3 className="font-black text-lg mb-2">{a.title}</h3>
              <p className="text-sm mb-5" style={{ color: 'rgba(var(--ink-rgb),0.5)' }}>{a.desc}</p>
              <ul className="space-y-2.5">
                {a.points.map((p, j) => (
                  <li key={j} className="flex items-center gap-2 text-sm" style={{ color: 'rgba(var(--ink-rgb),0.75)' }}>
                    <span
                      className="w-4 h-4 rounded-full flex items-center justify-center flex-shrink-0"
                      style={{ background: 'rgba(34,211,238,0.15)' }}
                    >
                      <Check size={10} style={{ color: '#22d3ee' }} />
                    </span>
                    {p}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      {/* ── CTA ── */}
      <section className="relative max-w-6xl mx-auto px-5 py-4">
        <div
          className="glass-card p-10 md:p-14 text-center relative overflow-hidden"
          style={{ background: 'linear-gradient(135deg, rgba(34,211,238,0.08), rgba(14,165,233,0.04))' }}
        >
          <h2 className="font-black text-2xl md:text-3xl mb-3">Prêt à moderniser votre salle ?</h2>
          <p className="mb-8 max-w-md mx-auto" style={{ color: 'rgba(var(--ink-rgb),0.55)' }}>
            Créez votre compte en quelques minutes — aucune carte bancaire requise pour démarrer.
          </p>
          <Link to="/register">
            <Button variant="primary" size="lg" icon={<ArrowRight size={17} />}>Créer mon compte gratuitement</Button>
          </Link>
        </div>
      </section>

      {/* ── Contact ── */}
      <section id="contact" className="relative max-w-6xl mx-auto px-5 py-20">
        <div className="text-center mb-12">
          <h2 className="font-black text-3xl md:text-4xl mb-3">Une question ? Parlons-en.</h2>
          <p style={{ color: 'rgba(var(--ink-rgb),0.5)' }}>Notre équipe vous répond rapidement.</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-xl mx-auto">
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            className="glass-card glass-card-hover p-6 flex flex-col items-center text-center gap-3"
          >
            <div className="w-12 h-12 rounded-full flex items-center justify-center" style={{ background: 'rgba(74,222,128,0.12)' }}>
              <MessageCircle size={20} style={{ color: '#4ade80' }} />
            </div>
            <div>
              <p className="font-bold text-sm mb-1">WhatsApp</p>
              <p className="text-xs" style={{ color: 'rgba(var(--ink-rgb),0.5)' }}>{CONTACT_PHONE}</p>
            </div>
          </a>

          <a
            href={`mailto:${CONTACT_EMAIL}`}
            className="glass-card glass-card-hover p-6 flex flex-col items-center text-center gap-3"
          >
            <div className="w-12 h-12 rounded-full flex items-center justify-center" style={{ background: 'rgba(34,211,238,0.12)' }}>
              <Mail size={20} style={{ color: '#22d3ee' }} />
            </div>
            <div>
              <p className="font-bold text-sm mb-1">Email</p>
              <p className="text-xs" style={{ color: 'rgba(var(--ink-rgb),0.5)' }}>{CONTACT_EMAIL}</p>
            </div>
          </a>
        </div>
      </section>

      {/* ── Footer ── */}
      <footer className="relative" style={{ borderTop: '1px solid rgba(var(--ink-rgb),0.07)' }}>
        <div className="max-w-6xl mx-auto px-5 py-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div
              className="w-7 h-7 rounded-lg flex items-center justify-center"
              style={{ background: 'linear-gradient(135deg,#22d3ee,#0ea5e9)' }}
            >
              <Dumbbell size={13} style={{ color: '#030407' }} />
            </div>
            <span className="font-black text-sm">FitTrace</span>
          </div>
          <p className="text-xs" style={{ color: 'rgba(var(--ink-rgb),0.35)' }}>
            © {new Date().getFullYear()} FitTrace. Tous droits réservés.
          </p>
          <div className="flex items-center gap-4">
            <Link to="/login" className="text-xs font-semibold" style={{ color: 'rgba(var(--ink-rgb),0.5)' }}>Connexion</Link>
            <Link to="/register" className="text-xs font-semibold" style={{ color: '#22d3ee' }}>Créer un compte</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
