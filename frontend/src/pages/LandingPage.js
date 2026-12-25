import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  IconBrand, IconBox, IconBarChart, IconCart, IconDollar,
  IconShield, IconDatabase, IconLock, IconTrendingUp, IconArrowRight,
} from '../components/Icons';

/* ── Animated counter hook ── */
const useCounter = (target, duration = 2000, start = false) => {
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (!start) return;
    let startTime = null;
    const step = (timestamp) => {
      if (!startTime) startTime = timestamp;
      const progress = Math.min((timestamp - startTime) / duration, 1);
      const ease = 1 - Math.pow(1 - progress, 3);
      setCount(Math.floor(ease * target));
      if (progress < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }, [target, duration, start]);
  return count;
};

/* ── Intersection observer hook ── */
const useInView = (threshold = 0.2) => {
  const ref = useRef(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) setInView(true); },
      { threshold }
    );
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, [threshold]);
  return [ref, inView];
};

/* ── Stat counter card ── */
const StatCard = ({ value, suffix, label, icon, color, inView }) => {
  const count = useCounter(value, 2200, inView);
  return (
    <div className="lp-stat-card" style={{ '--accent': color }}>
      <div className="lp-stat-icon">{icon}</div>
      <div className="lp-stat-number">
        {count.toLocaleString()}{suffix}
      </div>
      <div className="lp-stat-label">{label}</div>
    </div>
  );
};

/* ── Feature card ── */
const FeatureCard = ({ icon, title, desc, delay }) => (
  <div className="lp-feature-card" style={{ animationDelay: `${delay}ms` }}>
    <div className="lp-feature-icon">{icon}</div>
    <h3 className="lp-feature-title">{title}</h3>
    <p className="lp-feature-desc">{desc}</p>
  </div>
);

/* ── Floating orb background ── */
const Orbs = () => (
  <div className="lp-orbs" aria-hidden="true">
    <div className="lp-orb lp-orb-1" />
    <div className="lp-orb lp-orb-2" />
    <div className="lp-orb lp-orb-3" />
  </div>
);

/* ── Grid noise texture ── */
const GridBg = () => <div className="lp-grid-bg" aria-hidden="true" />;

/* ══════════════════════════════════════════
   MAIN LANDING PAGE
══════════════════════════════════════════ */
const LandingPage = () => {
  const navigate = useNavigate();
  const [statsRef, statsInView] = useInView(0.3);
  const [featuresRef, featuresInView] = useInView(0.1);

  const features = [
    { icon: <IconBox size={22} />, title: 'Inventory Control', desc: 'Track stock levels, unit pricing, and reorder thresholds with automatic low-stock alerts.', delay: 0 },
    { icon: <IconBarChart size={22} />, title: 'Sales & Purchase Insights', desc: 'Monthly revenue and purchase charts, top-selling products, and summary metrics at a glance.', delay: 80 },
    { icon: <IconCart size={22} />, title: 'Purchase Management', desc: 'Record multi-item supplier orders with automatic stock increments and easy order editing.', delay: 160 },
    { icon: <IconDollar size={22} />, title: 'Sales Tracking', desc: 'Process customer orders with automatic stock checks that prevent accidental overselling.', delay: 240 },
    { icon: <IconShield size={22} />, title: 'Role-Based Access', desc: 'Separate Admin and Staff permissions so every team member sees only what they need.', delay: 320 },
    { icon: <IconDatabase size={22} />, title: 'Reliable Records', desc: 'Every purchase, sale, and edit updates your stock consistently without partial entries.', delay: 400 },
  ];

  const stats = [
    { value: 6, suffix: '+', label: 'Core Modules', icon: <IconBox size={22} />, color: '#6366f1' },
    { value: 2, suffix: '', label: 'Team Roles (Admin / Staff)', icon: <IconShield size={22} />, color: '#10b981' },
    { value: 6, suffix: ' mo', label: 'Trend Reporting Window', icon: <IconBarChart size={22} />, color: '#0ea5e9' },
    { value: 100, suffix: '%', label: 'Stock-Checked Orders', icon: <IconLock size={22} />, color: '#f59e0b' },
  ];

  return (
    <>
      <style>{landingCSS}</style>

      <div className="lp-root">
        <Orbs />
        <GridBg />

        {/* ── NAV ── */}
        <nav className="lp-nav">
          <div className="lp-nav-inner">
            <div className="lp-logo">
              <div className="lp-logo-icon" style={{ color: '#818cf8', display: 'flex', alignItems: 'center' }}><IconBrand size={22} /></div>
              <span className="lp-logo-text">IMS</span>
            </div>
            <div className="lp-nav-links">
              <a href="#features" className="lp-nav-link">Features</a>
              <a href="#stats" className="lp-nav-link">Stats</a>
              <button className="lp-btn-outline" onClick={() => navigate('/login')}>Sign In</button>
            </div>
          </div>
        </nav>

        {/* ── HERO ── */}
        <section className="lp-hero">
          <div className="lp-hero-badge">
            <span className="lp-badge-dot" />
            Stock · Orders · Analytics
          </div>

          <h1 className="lp-hero-title">
            Inventory Management<br />
            <span className="lp-gradient-text">Built for Reliability</span>
          </h1>

          <p className="lp-hero-subtitle">
            Full-stack inventory tracking with role-based access control, transactional purchase
            and sales workflows, and live dashboard analytics.
          </p>

          <div className="lp-hero-cta">
            <button className="lp-btn-primary" onClick={() => navigate('/login')}>
              <span>Open Dashboard</span>
              <span className="lp-btn-arrow"><IconArrowRight size={16} /></span>
            </button>
            <a href="#features" className="lp-btn-ghost">
              Explore Features
            </a>
          </div>

          {/* Dashboard preview mockup */}
          <div className="lp-mockup">
            <div className="lp-mockup-bar">
              <span className="lp-dot red" /><span className="lp-dot yellow" /><span className="lp-dot green" />
              <span className="lp-mockup-url">localhost:3000/dashboard</span>
            </div>
            <div className="lp-mockup-body">
              <div className="lp-mock-sidebar">
                {['Dashboard', 'Products', 'Categories', 'Suppliers', 'Customers', 'Purchases', 'Sales', 'Users'].map((item, i) => (
                  <div key={i} className={`lp-mock-link ${i === 0 ? 'active' : ''}`}>{item}</div>
                ))}
              </div>
              <div className="lp-mock-content">
                <div className="lp-mock-header">
                  <div>
                    <div className="lp-mock-title">Dashboard</div>
                    <div className="lp-mock-sub">Live overview</div>
                  </div>
                </div>
                <div className="lp-mock-stats">
                  {[
                    { label: 'Products', val: '10', color: '#6366f1' },
                    { label: 'Sales', val: '5', color: '#10b981' },
                    { label: 'Revenue', val: '₹3.2L', color: '#0ea5e9' },
                    { label: 'Low Stock', val: '2', color: '#f59e0b' },
                  ].map((s, i) => (
                    <div className="lp-mock-stat" key={i}>
                      <div className="lp-mock-stat-bar" style={{ background: s.color }} />
                      <div className="lp-mock-stat-val" style={{ color: s.color }}>{s.val}</div>
                      <div className="lp-mock-stat-lbl">{s.label}</div>
                    </div>
                  ))}
                </div>
                <div className="lp-mock-chart">
                  {[40, 65, 45, 80, 55, 90, 70].map((h, i) => (
                    <div key={i} className="lp-mock-bar-wrap">
                      <div className="lp-mock-bar" style={{ height: `${h}%`, animationDelay: `${i * 0.1}s` }} />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ── FEATURES ── */}
        <section id="features" className="lp-section" ref={featuresRef}>
          <div className="lp-section-label">Capabilities</div>
          <h2 className="lp-section-title">Core Inventory<br /><span className="lp-gradient-text">Workflows</span></h2>
          <p className="lp-section-sub">Everything your team needs to manage products, suppliers, customers, and daily stock movements.</p>
          <div className={`lp-features-grid ${featuresInView ? 'lp-animate-in' : ''}`}>
            {features.map((f, i) => <FeatureCard key={i} {...f} />)}
          </div>
        </section>

        {/* ── STATS ── */}
        <section id="stats" className="lp-stats-section" ref={statsRef}>
          <div className="lp-stats-inner">
            <div className="lp-section-label" style={{ color: '#818cf8' }}>At a Glance</div>
            <h2 className="lp-section-title">Designed for Daily<br /><span className="lp-gradient-text">Inventory Operations</span></h2>
            <div className="lp-stats-grid">
              {stats.map((s, i) => <StatCard key={i} {...s} inView={statsInView} />)}
            </div>
          </div>
        </section>

        {/* ── HOW IT WORKS ── */}
        <section className="lp-section">
          <div className="lp-section-label">Workflow</div>
          <h2 className="lp-section-title">How It<br /><span className="lp-gradient-text">Works</span></h2>
          <div className="lp-steps">
            {[
              { n: '01', title: 'Authenticate', desc: 'JWT-authenticated sign-in with role-based permissions for Admin and Staff.', icon: <IconLock size={22} /> },
              { n: '02', title: 'Configure Catalog', desc: 'Manage categories, suppliers, and products with unit prices and reorder levels.', icon: <IconBox size={22} /> },
              { n: '03', title: 'Record Orders', desc: 'Log multi-item purchases and sales with transactional stock updates.', icon: <IconCart size={22} /> },
              { n: '04', title: 'Monitor Stock', desc: 'Review sales vs. purchase trends, top products, and low-stock alerts.', icon: <IconTrendingUp size={22} /> },
            ].map((step, i) => (
              <div key={i} className="lp-step">
                <div className="lp-step-num">{step.n}</div>
                <div className="lp-step-icon" style={{ display: 'flex', justifyContent: 'center', color: '#818cf8' }}>{step.icon}</div>
                <h3 className="lp-step-title">{step.title}</h3>
                <p className="lp-step-desc">{step.desc}</p>
                {i < 3 && <div className="lp-step-connector" />}
              </div>
            ))}
          </div>
        </section>

        {/* ── CTA BANNER ── */}
        <section className="lp-cta-banner">
          <div className="lp-cta-glow" />
          <h2 className="lp-cta-title">Open the Dashboard</h2>
          <p className="lp-cta-sub">Sign in with an Admin or Staff account to manage products, orders, and stock levels.</p>
          <button className="lp-btn-primary lp-btn-xl" onClick={() => navigate('/login')}>
            <span>Sign In</span>
            <IconArrowRight size={18} />
          </button>
        </section>

        {/* ── FOOTER ── */}
        <footer className="lp-footer">
          <div className="lp-footer-inner">
            <div className="lp-logo">
              <div className="lp-logo-icon" style={{ color: '#818cf8', display: 'flex', alignItems: 'center' }}><IconBrand size={20} /></div>
              <span className="lp-logo-text">IMS</span>
            </div>
            <p className="lp-footer-copy">© {new Date().getFullYear()} IMS — Inventory Management System.</p>
            <div className="lp-footer-links">
              <span className="lp-tech-badge">React 18</span>
              <span className="lp-tech-badge">Node.js</span>
              <span className="lp-tech-badge">MySQL</span>
              <span className="lp-tech-badge">JWT Auth</span>
            </div>
          </div>
        </footer>
      </div>
    </>
  );
};

/* ══════════════════════════════════════════
   SCOPED CSS
══════════════════════════════════════════ */
const landingCSS = `
/* Root */
.lp-root {
  min-height: 100vh;
  background: #080d1a;
  color: #f1f5f9;
  font-family: 'Inter', sans-serif;
  overflow-x: hidden;
  position: relative;
}

/* Orbs */
.lp-orbs { position: fixed; inset: 0; pointer-events: none; z-index: 0; }
.lp-orb {
  position: absolute;
  border-radius: 50%;
  filter: blur(120px);
  opacity: 0.18;
  animation: orbFloat 12s ease-in-out infinite alternate;
}
.lp-orb-1 { width: 600px; height: 600px; background: #6366f1; top: -200px; left: -200px; animation-duration: 14s; }
.lp-orb-2 { width: 500px; height: 500px; background: #0ea5e9; top: 40%; right: -150px; animation-duration: 10s; animation-delay: 2s; }
.lp-orb-3 { width: 400px; height: 400px; background: #10b981; bottom: 10%; left: 30%; animation-duration: 16s; animation-delay: 4s; }

@keyframes orbFloat {
  from { transform: translate(0, 0) scale(1); }
  to   { transform: translate(40px, 30px) scale(1.08); }
}

/* Grid */
.lp-grid-bg {
  position: fixed; inset: 0; z-index: 0; pointer-events: none;
  background-image:
    linear-gradient(rgba(99,102,241,0.04) 1px, transparent 1px),
    linear-gradient(90deg, rgba(99,102,241,0.04) 1px, transparent 1px);
  background-size: 48px 48px;
}

/* Nav */
.lp-nav {
  position: fixed; top: 0; left: 0; right: 0; z-index: 100;
  background: rgba(8,13,26,0.85);
  backdrop-filter: blur(20px);
  border-bottom: 1px solid rgba(99,102,241,0.15);
}
.lp-nav-inner {
  max-width: 1200px; margin: 0 auto; padding: 0 32px;
  height: 68px; display: flex; align-items: center; justify-content: space-between;
}
.lp-nav-links { display: flex; align-items: center; gap: 32px; }
.lp-nav-link {
  color: #94a3b8; text-decoration: none; font-size: 0.9rem; font-weight: 500;
  transition: color 0.2s;
}
.lp-nav-link:hover { color: #f1f5f9; }

/* Logo */
.lp-logo { display: flex; align-items: center; gap: 10px; }
.lp-logo-icon { font-size: 1.5rem; }
.lp-logo-text { font-size: 1.25rem; font-weight: 800; color: #f1f5f9; letter-spacing: -0.5px; }
.lp-logo-pro { color: #6366f1; margin-left: 1px; }

/* Buttons */
.lp-btn-primary {
  display: inline-flex; align-items: center; gap: 10px;
  padding: 14px 32px; border-radius: 12px;
  background: linear-gradient(135deg, #6366f1, #0ea5e9);
  color: #fff; font-size: 1rem; font-weight: 600;
  border: none; cursor: pointer;
  box-shadow: 0 0 30px rgba(99,102,241,0.35);
  transition: all 0.25s ease;
  position: relative; overflow: hidden;
}
.lp-btn-primary::before {
  content: ''; position: absolute; inset: 0;
  background: linear-gradient(135deg, #818cf8, #38bdf8);
  opacity: 0; transition: opacity 0.25s;
}
.lp-btn-primary:hover::before { opacity: 1; }
.lp-btn-primary:hover { transform: translateY(-2px); box-shadow: 0 8px 40px rgba(99,102,241,0.5); }
.lp-btn-primary:active { transform: translateY(0); }
.lp-btn-primary > * { position: relative; z-index: 1; }
.lp-btn-arrow { font-size: 1.1rem; transition: transform 0.2s; }
.lp-btn-primary:hover .lp-btn-arrow { transform: translateX(4px); }

.lp-btn-xl { padding: 18px 48px; font-size: 1.1rem; border-radius: 14px; }

.lp-btn-outline {
  padding: 9px 22px; border-radius: 8px;
  background: transparent; color: #c7d2fe;
  border: 1px solid rgba(99,102,241,0.4);
  font-size: 0.9rem; font-weight: 500; cursor: pointer;
  transition: all 0.2s;
}
.lp-btn-outline:hover { background: rgba(99,102,241,0.12); border-color: #6366f1; color: #fff; }

.lp-btn-ghost {
  display: inline-flex; align-items: center;
  padding: 14px 28px; color: #94a3b8;
  text-decoration: none; font-weight: 500; font-size: 0.95rem;
  border-radius: 10px; border: 1px solid rgba(255,255,255,0.08);
  transition: all 0.2s; background: rgba(255,255,255,0.03);
}
.lp-btn-ghost:hover { color: #f1f5f9; background: rgba(255,255,255,0.06); }

/* Hero */
.lp-hero {
  position: relative; z-index: 1;
  min-height: 100vh; display: flex; flex-direction: column;
  align-items: center; justify-content: center;
  text-align: center; padding: 120px 32px 80px;
}
.lp-hero-badge {
  display: inline-flex; align-items: center; gap: 8px;
  padding: 8px 20px; border-radius: 100px;
  background: rgba(99,102,241,0.12);
  border: 1px solid rgba(99,102,241,0.3);
  color: #a5b4fc; font-size: 0.8rem; font-weight: 600;
  letter-spacing: 0.5px; text-transform: uppercase;
  margin-bottom: 32px;
  animation: fadeSlideDown 0.6s ease both;
}
.lp-badge-dot {
  width: 7px; height: 7px; border-radius: 50%; background: #6366f1;
  animation: pulse 2s ease infinite;
}
.lp-hero-title {
  font-size: clamp(2.8rem, 7vw, 5.5rem);
  font-weight: 900; line-height: 1.08;
  letter-spacing: -2px; color: #f8fafc;
  margin-bottom: 28px;
  animation: fadeSlideDown 0.6s 0.1s ease both;
}
.lp-gradient-text {
  background: linear-gradient(135deg, #6366f1 0%, #0ea5e9 50%, #10b981 100%);
  -webkit-background-clip: text; -webkit-text-fill-color: transparent;
  background-clip: text;
}
.lp-hero-subtitle {
  max-width: 600px; font-size: 1.15rem; line-height: 1.75;
  color: #94a3b8; margin-bottom: 44px;
  animation: fadeSlideDown 0.6s 0.2s ease both;
}
.lp-hero-cta {
  display: flex; align-items: center; gap: 16px; flex-wrap: wrap; justify-content: center;
  margin-bottom: 80px;
  animation: fadeSlideDown 0.6s 0.3s ease both;
}

/* Mockup */
.lp-mockup {
  width: 100%; max-width: 900px;
  border-radius: 16px; overflow: hidden;
  border: 1px solid rgba(99,102,241,0.25);
  box-shadow: 0 32px 100px rgba(0,0,0,0.6), 0 0 60px rgba(99,102,241,0.1);
  animation: fadeSlideDown 0.7s 0.4s ease both;
  position: relative;
}
.lp-mockup::before {
  content: ''; position: absolute; inset: 0;
  background: linear-gradient(180deg, transparent 70%, #080d1a 100%);
  pointer-events: none; z-index: 2;
}
.lp-mockup-bar {
  background: #1a2235; padding: 12px 20px;
  display: flex; align-items: center; gap: 8px;
  border-bottom: 1px solid rgba(255,255,255,0.06);
}
.lp-dot { width: 12px; height: 12px; border-radius: 50%; }
.lp-dot.red { background: #ef4444; }
.lp-dot.yellow { background: #f59e0b; }
.lp-dot.green { background: #10b981; }
.lp-mockup-url {
  margin-left: 12px; flex: 1;
  background: rgba(255,255,255,0.05); padding: 4px 12px;
  border-radius: 6px; font-size: 0.75rem; color: #64748b;
}
.lp-mockup-body { display: flex; background: #0f172a; }
.lp-mock-sidebar {
  width: 200px; padding: 16px 12px;
  background: #0a1120; border-right: 1px solid rgba(255,255,255,0.05);
  display: flex; flex-direction: column; gap: 4px; flex-shrink: 0;
}
.lp-mock-link {
  padding: 8px 12px; border-radius: 8px;
  font-size: 0.72rem; color: #64748b; cursor: default;
  transition: background 0.2s;
}
.lp-mock-link.active { background: rgba(99,102,241,0.15); color: #a5b4fc; }
.lp-mock-content { flex: 1; padding: 20px; }
.lp-mock-header { margin-bottom: 16px; }
.lp-mock-title { font-size: 0.95rem; font-weight: 700; color: #f1f5f9; }
.lp-mock-sub { font-size: 0.72rem; color: #64748b; margin-top: 2px; }
.lp-mock-stats { display: grid; grid-template-columns: repeat(4,1fr); gap: 10px; margin-bottom: 16px; }
.lp-mock-stat {
  background: #1e293b; border-radius: 8px; padding: 12px 10px;
  border: 1px solid rgba(255,255,255,0.06);
  position: relative; overflow: hidden;
}
.lp-mock-stat-bar { position: absolute; top: 0; left: 0; right: 0; height: 3px; border-radius: 1px; }
.lp-mock-stat-val { font-size: 1rem; font-weight: 700; margin-top: 4px; }
.lp-mock-stat-lbl { font-size: 0.65rem; color: #64748b; margin-top: 2px; }
.lp-mock-chart {
  height: 80px; background: #1e293b; border-radius: 8px; padding: 12px;
  display: flex; align-items: flex-end; gap: 6px;
}
.lp-mock-bar-wrap { flex: 1; height: 100%; display: flex; align-items: flex-end; }
.lp-mock-bar {
  width: 100%; background: linear-gradient(to top, #6366f1, #a5b4fc);
  border-radius: 4px 4px 0 0; opacity: 0.8;
  animation: barGrow 1s ease both;
}
@keyframes barGrow { from { height: 0 !important; } to { } }

/* Section */
.lp-section {
  position: relative; z-index: 1;
  max-width: 1200px; margin: 0 auto;
  padding: 100px 32px;
  text-align: center;
}
.lp-section-label {
  font-size: 0.78rem; font-weight: 700; letter-spacing: 2px;
  text-transform: uppercase; color: #6366f1; margin-bottom: 16px;
}
.lp-section-title {
  font-size: clamp(2rem, 4vw, 3rem); font-weight: 800;
  line-height: 1.15; letter-spacing: -1px; margin-bottom: 16px;
}
.lp-section-sub {
  max-width: 560px; margin: 0 auto 60px;
  color: #64748b; font-size: 1.05rem; line-height: 1.7;
}

/* Features grid */
.lp-features-grid {
  display: grid; grid-template-columns: repeat(3,1fr); gap: 20px;
  opacity: 0; transform: translateY(30px);
  transition: opacity 0.6s ease, transform 0.6s ease;
}
.lp-features-grid.lp-animate-in { opacity: 1; transform: translateY(0); }

.lp-feature-card {
  background: rgba(30,41,59,0.6); border: 1px solid rgba(99,102,241,0.12);
  border-radius: 16px; padding: 32px 28px; text-align: left;
  backdrop-filter: blur(8px);
  transition: all 0.3s ease;
  animation: none;
}
.lp-feature-card:hover {
  transform: translateY(-6px);
  border-color: rgba(99,102,241,0.4);
  box-shadow: 0 20px 60px rgba(99,102,241,0.1);
  background: rgba(30,41,59,0.9);
}
.lp-feature-icon {
  font-size: 2rem; margin-bottom: 16px;
  width: 56px; height: 56px; border-radius: 14px;
  background: rgba(99,102,241,0.12);
  display: flex; align-items: center; justify-content: center;
}
.lp-feature-title { font-size: 1.05rem; font-weight: 700; color: #f1f5f9; margin-bottom: 10px; }
.lp-feature-desc { font-size: 0.875rem; color: #64748b; line-height: 1.65; }

/* Stats section */
.lp-stats-section {
  position: relative; z-index: 1;
  background: linear-gradient(135deg, rgba(99,102,241,0.07) 0%, rgba(14,165,233,0.07) 100%);
  border-top: 1px solid rgba(99,102,241,0.12);
  border-bottom: 1px solid rgba(99,102,241,0.12);
  padding: 100px 32px;
}
.lp-stats-inner { max-width: 1100px; margin: 0 auto; text-align: center; }
.lp-stats-grid { display: grid; grid-template-columns: repeat(4,1fr); gap: 20px; margin-top: 60px; }

.lp-stat-card {
  background: rgba(15,23,42,0.8); border: 1px solid rgba(255,255,255,0.06);
  border-radius: 16px; padding: 32px 24px;
  transition: all 0.3s ease; position: relative; overflow: hidden;
}
.lp-stat-card::before {
  content: ''; position: absolute; bottom: 0; left: 0; right: 0; height: 3px;
  background: var(--accent); opacity: 0.7;
}
.lp-stat-card:hover { transform: translateY(-4px); border-color: var(--accent); box-shadow: 0 12px 40px rgba(0,0,0,0.3); }
.lp-stat-icon { font-size: 2rem; margin-bottom: 12px; }
.lp-stat-number { font-size: 2.5rem; font-weight: 900; color: var(--accent); line-height: 1; margin-bottom: 8px; }
.lp-stat-label { font-size: 0.85rem; color: #64748b; font-weight: 500; }

/* Steps */
.lp-steps {
  display: grid; grid-template-columns: repeat(4,1fr); gap: 0;
  margin-top: 60px; position: relative;
}
.lp-step {
  text-align: center; padding: 32px 24px;
  position: relative;
  background: rgba(15,23,42,0.5); border: 1px solid rgba(255,255,255,0.06);
  border-radius: 16px; margin: 0 8px;
  transition: all 0.3s;
}
.lp-step:hover { background: rgba(30,41,59,0.8); border-color: rgba(99,102,241,0.3); }
.lp-step-num {
  font-size: 0.7rem; font-weight: 800; letter-spacing: 2px; text-transform: uppercase;
  color: #6366f1; margin-bottom: 16px;
  background: rgba(99,102,241,0.12); display: inline-block;
  padding: 4px 10px; border-radius: 20px;
}
.lp-step-icon { font-size: 2.5rem; margin-bottom: 16px; display: block; }
.lp-step-title { font-size: 1rem; font-weight: 700; color: #f1f5f9; margin-bottom: 10px; }
.lp-step-desc { font-size: 0.85rem; color: #64748b; line-height: 1.6; }
.lp-step-connector {
  position: absolute; top: 50%; right: -24px;
  width: 24px; height: 2px;
  background: linear-gradient(90deg, rgba(99,102,241,0.4), transparent);
  z-index: 2;
}

/* CTA Banner */
.lp-cta-banner {
  position: relative; z-index: 1;
  text-align: center; padding: 120px 32px;
  background: radial-gradient(ellipse at center, rgba(99,102,241,0.12) 0%, transparent 70%);
}
.lp-cta-glow {
  position: absolute; top: 50%; left: 50%; transform: translate(-50%,-50%);
  width: 400px; height: 200px;
  background: radial-gradient(ellipse, rgba(99,102,241,0.2), transparent);
  filter: blur(60px); pointer-events: none;
}
.lp-cta-title { font-size: clamp(2rem, 4vw, 3.5rem); font-weight: 900; letter-spacing: -1.5px; margin-bottom: 16px; }
.lp-cta-sub { color: #64748b; font-size: 1.1rem; margin-bottom: 44px; line-height: 1.7; }

/* Footer */
.lp-footer {
  position: relative; z-index: 1;
  border-top: 1px solid rgba(255,255,255,0.06);
  padding: 40px 32px;
  background: rgba(8,13,26,0.9);
}
.lp-footer-inner {
  max-width: 1200px; margin: 0 auto;
  display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 20px;
}
.lp-footer-copy { color: #475569; font-size: 0.85rem; }
.lp-footer-links { display: flex; gap: 8px; flex-wrap: wrap; }
.lp-tech-badge {
  padding: 4px 12px; border-radius: 20px; font-size: 0.72rem; font-weight: 600;
  background: rgba(99,102,241,0.1); border: 1px solid rgba(99,102,241,0.2); color: #818cf8;
}

/* Animations */
@keyframes fadeSlideDown {
  from { opacity: 0; transform: translateY(-20px); }
  to   { opacity: 1; transform: translateY(0); }
}
@keyframes pulse {
  0%,100% { opacity: 1; box-shadow: 0 0 0 0 rgba(99,102,241,0.6); }
  50% { opacity: 0.8; box-shadow: 0 0 0 6px rgba(99,102,241,0); }
}

/* Responsive */
@media (max-width: 900px) {
  .lp-features-grid { grid-template-columns: repeat(2,1fr); }
  .lp-stats-grid { grid-template-columns: repeat(2,1fr); }
  .lp-steps { grid-template-columns: repeat(2,1fr); gap: 16px; }
  .lp-step-connector { display: none; }
  .lp-mock-sidebar { display: none; }
  .lp-mock-stats { grid-template-columns: repeat(2,1fr); }
}
@media (max-width: 600px) {
  .lp-hero-title { letter-spacing: -1px; }
  .lp-features-grid, .lp-stats-grid, .lp-steps { grid-template-columns: 1fr; }
  .lp-hero-cta { flex-direction: column; width: 100%; }
  .lp-btn-primary, .lp-btn-ghost { width: 100%; justify-content: center; }
  .lp-footer-inner { flex-direction: column; text-align: center; }
  .lp-nav-links .lp-nav-link { display: none; }
}
`;

export default LandingPage;
