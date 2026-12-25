import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import {
  IconBrand, IconDashboard, IconBox, IconTag, IconTruck,
  IconUsers, IconCart, IconDollar, IconUserCog, IconLogOut,
} from '../Icons';

const navItems = [
  { path: '/dashboard', icon: IconDashboard, label: 'Dashboard', exact: true },
  { path: '/dashboard/products', icon: IconBox, label: 'Products' },
  { path: '/dashboard/categories', icon: IconTag, label: 'Categories', adminOnly: true },
  { path: '/dashboard/suppliers', icon: IconTruck, label: 'Suppliers' },
  { path: '/dashboard/customers', icon: IconUsers, label: 'Customers' },
  { path: '/dashboard/purchases', icon: IconCart, label: 'Purchases' },
  { path: '/dashboard/sales', icon: IconDollar, label: 'Sales' },
  { path: '/dashboard/users', icon: IconUserCog, label: 'Users', adminOnly: true },
];

const Sidebar = ({ isOpen, onClose }) => {
  const { user, isAdmin, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const filteredNav = navItems.filter(item => !item.adminOnly || isAdmin);

  return (
    <>
      {/* Overlay for mobile */}
      {isOpen && <div className="sidebar-overlay" onClick={onClose} />}

      <aside className={`sidebar ${isOpen ? 'sidebar-open' : 'sidebar-closed'}`}>
        {/* Logo */}
        <div className="sidebar-logo">
          <div className="sidebar-logo-icon"><IconBrand size={22} /></div>
          <div>
            <div className="sidebar-logo-text">IMS</div>
            <div className="sidebar-logo-sub">Inventory System</div>
          </div>
        </div>

        {/* User Info */}
        <div className="sidebar-user">
          <div className="sidebar-user-avatar">
            {user?.username?.charAt(0).toUpperCase()}
          </div>
          <div className="sidebar-user-info">
            <div className="sidebar-user-name">{user?.username}</div>
            <div className={`badge badge-${isAdmin ? 'primary' : 'info'}`}>{user?.role}</div>
          </div>
        </div>

        {/* Navigation */}
        <nav className="sidebar-nav">
          <div className="sidebar-nav-label">MENU</div>
          {filteredNav.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.exact === true}
                className={({ isActive }) => `sidebar-nav-item ${isActive ? 'active' : ''}`}
                onClick={() => window.innerWidth <= 768 && onClose()}
              >
                <span className="sidebar-nav-icon"><Icon size={17} /></span>
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        {/* Logout */}
        <div className="sidebar-footer">
          <button className="sidebar-logout-btn" onClick={handleLogout}>
            <IconLogOut size={16} />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      <style>{`
        .sidebar {
          position: fixed;
          top: 0; left: 0;
          width: var(--sidebar-width);
          height: 100vh;
          background: var(--bg-sidebar);
          border-right: 1px solid var(--border);
          display: flex;
          flex-direction: column;
          z-index: 200;
          transition: transform 0.25s ease;
          overflow-y: auto;
          overflow-x: hidden;
        }
        .sidebar-closed { transform: translateX(-100%); }
        .sidebar-open { transform: translateX(0); }

        .sidebar-overlay {
          display: none;
          position: fixed; inset: 0;
          background: rgba(0,0,0,0.5);
          z-index: 199;
        }

        .sidebar-logo {
          display: flex; align-items: center; gap: 12px;
          padding: 20px 16px;
          border-bottom: 1px solid var(--border);
        }
        .sidebar-logo-icon { font-size: 1.75rem; }
        .sidebar-logo-text { font-size: 1.25rem; font-weight: 800; background: linear-gradient(135deg, var(--primary-light), var(--secondary)); -webkit-background-clip: text; -webkit-text-fill-color: transparent; }
        .sidebar-logo-sub { font-size: 0.7rem; color: var(--text-muted); text-transform: uppercase; letter-spacing: 1px; }

        .sidebar-user {
          display: flex; align-items: center; gap: 10px;
          padding: 16px;
          margin: 8px;
          background: rgba(99,102,241,0.08);
          border: 1px solid rgba(99,102,241,0.2);
          border-radius: var(--radius-sm);
        }
        .sidebar-user-avatar {
          width: 36px; height: 36px;
          background: linear-gradient(135deg, var(--primary), var(--secondary));
          border-radius: 50%;
          display: flex; align-items: center; justify-content: center;
          font-weight: 700; font-size: 0.9rem;
          flex-shrink: 0;
        }
        .sidebar-user-name { font-size: 0.875rem; font-weight: 600; margin-bottom: 2px; }

        .sidebar-nav { flex: 1; padding: 8px; }
        .sidebar-nav-label { font-size: 0.65rem; font-weight: 700; color: var(--text-muted); text-transform: uppercase; letter-spacing: 1px; padding: 8px 8px 4px; }

        .sidebar-nav-item {
          display: flex; align-items: center; gap: 10px;
          padding: 10px 12px;
          border-radius: var(--radius-sm);
          color: var(--text-secondary);
          text-decoration: none;
          font-size: 0.875rem;
          font-weight: 500;
          transition: var(--transition);
          margin-bottom: 2px;
        }
        .sidebar-nav-item:hover { background: rgba(255,255,255,0.05); color: var(--text-primary); }
        .sidebar-nav-item.active { background: rgba(99,102,241,0.15); color: var(--primary-light); border-left: 3px solid var(--primary); }
        .sidebar-nav-icon { width: 20px; text-align: center; font-size: 1rem; }

        .sidebar-footer { padding: 12px; border-top: 1px solid var(--border); }
        .sidebar-logout-btn {
          display: flex; align-items: center; gap: 10px;
          width: 100%; padding: 10px 12px;
          border-radius: var(--radius-sm);
          background: transparent;
          border: 1px solid var(--border);
          color: var(--text-secondary);
          font-family: inherit; font-size: 0.875rem; font-weight: 500;
          cursor: pointer;
          transition: var(--transition);
        }
        .sidebar-logout-btn:hover { background: rgba(239,68,68,0.1); border-color: var(--danger); color: var(--danger); }

        @media (max-width: 768px) {
          .sidebar-overlay { display: block; }
        }
      `}</style>
    </>
  );
};

export default Sidebar;
