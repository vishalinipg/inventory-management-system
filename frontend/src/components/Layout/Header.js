import React from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { IconMenu } from '../Icons';

const titles = {
  '/dashboard': 'Dashboard',
  '/dashboard/products': 'Products',
  '/dashboard/categories': 'Categories',
  '/dashboard/suppliers': 'Suppliers',
  '/dashboard/customers': 'Customers',
  '/dashboard/purchases': 'Purchases',
  '/dashboard/sales': 'Sales',
  '/dashboard/users': 'User Management',
};

const Header = ({ onMenuClick }) => {
  const location = useLocation();
  const { user } = useAuth();
  const title = titles[location.pathname] || 'IMS';

  return (
    <header className="app-header">
      <button
        onClick={onMenuClick}
        className="app-header-menu-btn"
        title="Toggle Sidebar"
        aria-label="Toggle Sidebar"
      >
        <IconMenu size={20} />
      </button>

      <div style={{ flex: 1, minWidth: 0 }}>
        <h1 className="app-header-title">{title}</h1>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexShrink: 0 }}>
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: '0.875rem', fontWeight: 600, lineHeight: 1.2 }}>{user?.username}</div>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{user?.role}</div>
        </div>
        <div className="app-header-avatar">
          {user?.username?.charAt(0).toUpperCase()}
        </div>
      </div>
    </header>
  );
};

export default Header;
