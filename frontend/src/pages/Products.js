import React, { useEffect, useState, useCallback } from 'react';
import API from '../api/axios';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';

const EMPTY = { Product_Name: '', Unit_Price: '', Quantity_In_Stock: '', Reorder_Level: '10', Category_ID: '' };

const validate = (form) => {
  const errs = {};
  if (!form.Product_Name.trim()) errs.Product_Name = 'Product name is required.';
  if (form.Unit_Price === '') errs.Unit_Price = 'Unit price is required.';
  else if (isNaN(form.Unit_Price) || Number(form.Unit_Price) < 0) errs.Unit_Price = 'Must be a non-negative number.';
  if (form.Quantity_In_Stock === '') errs.Quantity_In_Stock = 'Quantity is required.';
  else if (!Number.isInteger(Number(form.Quantity_In_Stock)) || Number(form.Quantity_In_Stock) < 0) errs.Quantity_In_Stock = 'Must be a non-negative integer.';
  if (form.Reorder_Level === '') errs.Reorder_Level = 'Reorder level is required.';
  else if (!Number.isInteger(Number(form.Reorder_Level)) || Number(form.Reorder_Level) < 0) errs.Reorder_Level = 'Must be a non-negative integer.';
  return errs;
};

const Products = () => {
  const { isAdmin } = useAuth();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [search, setSearch] = useState('');
  const [filterCat, setFilterCat] = useState('');
  const [filterStock, setFilterStock] = useState('');
  const [deleteConfirm, setDeleteConfirm] = useState(null);

  const fetchData = useCallback(async () => {
    try {
      const [pRes, cRes] = await Promise.all([API.get('/products'), API.get('/categories')]);
      setProducts(pRes.data.data);
      setCategories(cRes.data.data);
    } catch { toast.error('Failed to load products.'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  const openAdd = () => { setEditing(null); setForm(EMPTY); setErrors({}); setShowModal(true); };
  const openEdit = (p) => {
    setEditing(p);
    setForm({ Product_Name: p.Product_Name, Unit_Price: p.Unit_Price, Quantity_In_Stock: p.Quantity_In_Stock, Reorder_Level: p.Reorder_Level, Category_ID: p.Category_ID || '' });
    setErrors({}); setShowModal(true);
  };
  const closeModal = () => { setShowModal(false); setEditing(null); setForm(EMPTY); setErrors({}); };

  const handleChange = (e) => {
    const { name, value } = e.target;
    if (['Unit_Price', 'Quantity_In_Stock', 'Reorder_Level'].includes(name) && value !== '' && !/^\d*\.?\d*$/.test(value)) return;
    setForm({ ...form, [name]: value });
    setErrors({ ...errors, [name]: '' });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errs = validate(form);
    if (Object.keys(errs).length) { setErrors(errs); return; }
    setSubmitting(true);
    try {
      const payload = { ...form, Unit_Price: Number(form.Unit_Price), Quantity_In_Stock: Number(form.Quantity_In_Stock), Reorder_Level: Number(form.Reorder_Level), Category_ID: form.Category_ID || null };
      if (editing) {
        await API.put(`/products/${editing.Product_ID}`, payload);
        toast.success('Product updated!');
      } else {
        await API.post('/products', payload);
        toast.success('Product created!');
      }
      closeModal(); fetchData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Operation failed.');
    } finally { setSubmitting(false); }
  };

  const handleDelete = async (id) => {
    try {
      await API.delete(`/products/${id}`);
      toast.success('Product deleted.');
      setDeleteConfirm(null); fetchData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Delete failed.');
      setDeleteConfirm(null);
    }
  };

  let filtered = products.filter(p => p.Product_Name.toLowerCase().includes(search.toLowerCase()));
  if (filterCat) filtered = filtered.filter(p => String(p.Category_ID) === filterCat);
  if (filterStock === 'low') filtered = filtered.filter(p => p.Quantity_In_Stock <= p.Reorder_Level);
  if (filterStock === 'ok') filtered = filtered.filter(p => p.Quantity_In_Stock > p.Reorder_Level);

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-title">Products</h2>
          <p className="page-subtitle">{products.length} products · {products.filter(p => p.Low_Stock).length} low stock</p>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <div className="search-bar">
            
            <input placeholder="Search products..." value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <select className="form-control" style={{ width: 160 }} value={filterCat} onChange={e => setFilterCat(e.target.value)}>
            <option value="">All Categories</option>
            {categories.map(c => <option key={c.Category_ID} value={c.Category_ID}>{c.Category_Name}</option>)}
          </select>
          <select className="form-control" style={{ width: 140 }} value={filterStock} onChange={e => setFilterStock(e.target.value)}>
            <option value="">All Stock</option>
            <option value="low">Low Stock</option>
            <option value="ok">In Stock</option>
          </select>
          {isAdmin && <button className="btn btn-primary" onClick={openAdd}>+ Add Product</button>}
        </div>
      </div>

      <div className="card">
        {loading ? <div className="loading-screen"><div className="spinner"></div></div> : (
          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>#</th><th>Product Name</th><th>Category</th>
                  <th>Unit Price</th><th>In Stock</th><th>Reorder Level</th><th>Status</th>
                  {isAdmin && <th style={{ textAlign: 'right' }}>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr><td colSpan={8} className="text-center text-muted" style={{ padding: 40 }}>No products found.</td></tr>
                ) : filtered.map((p, i) => (
                  <tr key={p.Product_ID}>
                    <td className="text-muted">{i + 1}</td>
                    <td style={{ fontWeight: 600 }}>
                      {p.Quantity_In_Stock <= p.Reorder_Level && <span className="low-stock-dot" style={{ marginRight: 6 }}></span>}
                      {p.Product_Name}
                    </td>
                    <td>{p.Category_Name ? <span className="badge badge-primary">{p.Category_Name}</span> : '—'}</td>
                    <td style={{ fontWeight: 600 }}>₹{Number(p.Unit_Price).toLocaleString('en-IN')}</td>
                    <td>
                      <span style={{ color: p.Quantity_In_Stock === 0 ? 'var(--danger)' : p.Quantity_In_Stock <= p.Reorder_Level ? 'var(--warning)' : 'var(--success)', fontWeight: 600 }}>
                        {p.Quantity_In_Stock}
                      </span>
                    </td>
                    <td className="text-muted">{p.Reorder_Level}</td>
                    <td>
                      {p.Quantity_In_Stock === 0
                        ? <span className="badge badge-danger">Out of Stock</span>
                        : p.Quantity_In_Stock <= p.Reorder_Level
                          ? <span className="badge badge-warning">Low Stock</span>
                          : <span className="badge badge-success">In Stock</span>}
                    </td>
                    {isAdmin && (
                      <td style={{ textAlign: 'right' }}>
                        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                          <button className="btn btn-sm btn-secondary" onClick={() => openEdit(p)}>Edit</button>
                          <button className="btn btn-sm btn-danger" onClick={() => setDeleteConfirm(p)}>Delete</button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showModal && (
        <div className="modal-overlay" onClick={closeModal}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">{editing ? 'Edit Product' : '+ New Product'}</h3>
              <button className="btn btn-ghost btn-icon" onClick={closeModal}>✕</button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div className="form-group">
                  <label className="form-label">Product Name *</label>
                  <input name="Product_Name" className={`form-control ${errors.Product_Name ? 'error' : ''}`}
                    placeholder="e.g. Laptop HP 15" value={form.Product_Name} onChange={handleChange} />
                  {errors.Product_Name && <span className="form-error">{errors.Product_Name}</span>}
                </div>
                <div className="form-grid form-grid-2">
                  <div className="form-group">
                    <label className="form-label">Unit Price (₹) *</label>
                    <input name="Unit_Price" className={`form-control ${errors.Unit_Price ? 'error' : ''}`}
                      placeholder="0.00" value={form.Unit_Price} onChange={handleChange} />
                    {errors.Unit_Price && <span className="form-error">{errors.Unit_Price}</span>}
                  </div>
                  <div className="form-group">
                    <label className="form-label">Quantity In Stock *</label>
                    <input name="Quantity_In_Stock" className={`form-control ${errors.Quantity_In_Stock ? 'error' : ''}`}
                      placeholder="0" value={form.Quantity_In_Stock} onChange={handleChange} />
                    {errors.Quantity_In_Stock && <span className="form-error">{errors.Quantity_In_Stock}</span>}
                  </div>
                  <div className="form-group">
                    <label className="form-label">Reorder Level *</label>
                    <input name="Reorder_Level" className={`form-control ${errors.Reorder_Level ? 'error' : ''}`}
                      placeholder="10" value={form.Reorder_Level} onChange={handleChange} />
                    {errors.Reorder_Level && <span className="form-error">{errors.Reorder_Level}</span>}
                  </div>
                  <div className="form-group">
                    <label className="form-label">Category</label>
                    <select name="Category_ID" className="form-control" value={form.Category_ID} onChange={handleChange}>
                      <option value="">— No Category —</option>
                      {categories.map(c => <option key={c.Category_ID} value={c.Category_ID}>{c.Category_Name}</option>)}
                    </select>
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={closeModal}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? <><div className="spinner"></div> Saving...</> : editing ? 'Update' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deleteConfirm && (
        <div className="modal-overlay" onClick={() => setDeleteConfirm(null)}>
          <div className="modal" style={{ maxWidth: 400 }} onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">Confirm Delete</h3>
              <button className="btn btn-ghost btn-icon" onClick={() => setDeleteConfirm(null)}>✕</button>
            </div>
            <div className="modal-body">
              <p>Delete product <strong>{deleteConfirm.Product_Name}</strong>?</p>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setDeleteConfirm(null)}>Cancel</button>
              <button className="btn btn-danger" onClick={() => handleDelete(deleteConfirm.Product_ID)}>Delete</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Products;
