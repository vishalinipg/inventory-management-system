import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import API from '../api/axios';
import {
  Chart as ChartJS, CategoryScale, LinearScale, BarElement,
  LineElement, PointElement, Title, Tooltip, Legend, ArcElement,
} from 'chart.js';
import { Bar, Doughnut } from 'react-chartjs-2';
import {
  IconBox, IconDollar, IconCart, IconUsers, IconTrendingUp, IconAlertTriangle,
} from '../components/Icons';

ChartJS.register(CategoryScale, LinearScale, BarElement, LineElement, PointElement, Title, Tooltip, Legend, ArcElement);

const chartOpts = {
  responsive: true,
  plugins: { legend: { labels: { color: '#94a3b8', font: { size: 12 } } } },
  scales: {
    x: { ticks: { color: '#64748b' }, grid: { color: 'rgba(255,255,255,0.05)' } },
    y: { ticks: { color: '#64748b' }, grid: { color: 'rgba(255,255,255,0.05)' } },
  },
};

const Dashboard = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetch = async () => {
      try {
        const res = await API.get('/dashboard');
        setData(res.data.data);
      } catch (e) {
        setError('Failed to load dashboard data.');
      } finally {
        setLoading(false);
      }
    };
    fetch();
  }, []);

  if (loading) return <div className="loading-screen"><div className="spinner"></div><span>Loading dashboard...</span></div>;
  if (error) return <div className="alert alert-danger">{error}</div>;

  const { stats, monthly_sales, monthly_purchases, top_products, low_stock_items } = data;

  const salesByMonth = new Map(monthly_sales.map((m) => [m.month, Number(m.amount)]));
  const purchasesByMonth = new Map(monthly_purchases.map((m) => [m.month, Number(m.amount)]));
  const allMonths = Array.from(new Set([
    ...monthly_sales.map((m) => m.month),
    ...monthly_purchases.map((m) => m.month),
  ]));

  const barData = {
    labels: allMonths,
    datasets: [
      { label: 'Sales (₹)', data: allMonths.map((m) => salesByMonth.get(m) ?? 0), backgroundColor: 'rgba(99,102,241,0.7)', borderRadius: 6 },
      { label: 'Purchases (₹)', data: allMonths.map((m) => purchasesByMonth.get(m) ?? 0), backgroundColor: 'rgba(14,165,233,0.7)', borderRadius: 6 },
    ],
  };

  const doughnutData = {
    labels: top_products.map(p => p.Product_Name),
    datasets: [{
      data: top_products.map(p => p.total_sold),
      backgroundColor: ['#6366f1','#0ea5e9','#10b981','#f59e0b','#ef4444'],
      borderWidth: 0,
    }],
  };

  const statCards = [
    { label: 'Total Products', value: stats.total_products, Icon: IconBox, color: 'purple' },
    { label: 'Total Sales', value: stats.total_sales, Icon: IconDollar, color: 'green' },
    { label: 'Total Purchases', value: stats.total_purchases, Icon: IconCart, color: 'blue' },
    { label: 'Total Customers', value: stats.total_customers, Icon: IconUsers, color: 'cyan' },
    { label: 'Sales Revenue', value: `₹${Number(stats.total_sales_amount).toLocaleString('en-IN')}`, Icon: IconTrendingUp, color: 'green' },
    { label: 'Low Stock Items', value: stats.low_stock_count, Icon: IconAlertTriangle, color: 'red' },
  ];

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-title">Dashboard</h2>
          <p className="page-subtitle">Live overview of your inventory system</p>
        </div>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-3" style={{ marginBottom: 24 }}>
        {statCards.map((s, i) => {
          const Icon = s.Icon;
          return (
            <div key={i} className={`stat-card ${s.color}`}>
              <div className={`stat-icon ${s.color}`}><Icon size={22} /></div>
              <div className="stat-info">
                <div className="stat-value">{s.value}</div>
                <div className="stat-label">{s.label}</div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Charts Row */}
      <div className="grid grid-2" style={{ marginBottom: 24 }}>
        <div className="card">
          <div className="card-header">
            <span className="card-title">Sales vs Purchases (6 Months)</span>
          </div>
          <Bar data={barData} options={chartOpts} />
        </div>

        <div className="card">
          <div className="card-header">
            <span className="card-title">Top Selling Products</span>
          </div>
          {top_products.length > 0 ? (
            <div style={{ maxWidth: 320, margin: '0 auto' }}>
              <Doughnut
                data={doughnutData}
                options={{
                  responsive: true,
                  plugins: {
                    legend: { position: 'bottom', labels: { color: '#94a3b8', padding: 12, font: { size: 11 } } }
                  }
                }}
              />
            </div>
          ) : <p className="text-muted text-center" style={{ padding: 40 }}>No sales data yet</p>}
        </div>
      </div>

      {/* Low Stock Alert */}
      {low_stock_items.length > 0 && (
        <div className="card">
          <div className="card-header">
            <span className="card-title">Low Stock Alerts</span>
            <Link to="/dashboard/products" className="btn btn-sm btn-secondary">View All</Link>
          </div>
          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Category</th>
                  <th>In Stock</th>
                  <th>Reorder Level</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {low_stock_items.map(item => (
                  <tr key={item.Product_ID}>
                    <td style={{ fontWeight: 600 }}>{item.Product_Name}</td>
                    <td>{item.Category_Name || '—'}</td>
                    <td>
                      <span className="text-danger font-bold">{item.Quantity_In_Stock}</span>
                    </td>
                    <td>{item.Reorder_Level}</td>
                    <td>
                      {item.Quantity_In_Stock === 0
                        ? <span className="badge badge-danger">Out of Stock</span>
                        : <span className="badge badge-warning">Low Stock</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;
