import React, { useEffect, useState, useCallback } from 'react';
import API from '../api/axios';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';

const EMPTY = { Category_Name: '' };

const Categories = () => {
  const { isAdmin } = useAuth();
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [search, setSearch] = useState('');
  const [deleteConfirm, setDeleteConfirm] = useState(null);

  const fetchCategories = useCallback(async () => {
    try {
      const res = await API.get('/categories');
      setCategories(res.data.data);
    } catch { toast.error('Failed to load categories.'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { fetchCategories(); }, [fetchCategories]);

  const validate = () => {
    const errs = {};
    if (!form.Category_Name.trim()) errs.Category_Name = 'Category name is required.';
    else if (!/^[a-zA-Z0-9 &-]+$/.test(form.Category_Name.trim())) errs.Category_Name = 'No special characters allowed.';
    return errs;
  };

  const openAdd = () => { setEditing(null); setForm(EMPTY); setErrors({}); setShowModal(true); };
  const openEdit = (cat) => { setEditing(cat); setForm({ Category_Name: cat.Category_Name }); setErrors({}); setShowModal(true); };
  const closeModal = () => { setShowModal(false); setEditing(null); setForm(EMPTY); setErrors({}); };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length) { setErrors(errs); return; }
    setSubmitting(true);
    try {
      if (editing) {
        await API.put(`/categories/${editing.Category_ID}`, form);
        toast.success('Category updated successfully!');
      } else {
        await API.post('/categories', form);
        toast.success('Category created successfully!');
      }
      closeModal();
      fetchCategories();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Operation failed.');
    } finally { setSubmitting(false); }
  };

  const handleDelete = async (id) => {
    try {
      await API.delete(`/categories/${id}`);
      toast.success('Category deleted.');
      setDeleteConfirm(null);
      fetchCategories();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Delete failed.');
      setDeleteConfirm(null);
    }
  };

  const filtered = categories.filter(c => c.Category_Name.toLowerCase().includes(search.toLowerCase()));

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-title">Categories</h2>
          <p className="page-subtitle">{categories.length} categories total</p>
        </div>
        <div style={{ display: 'flex', gap: 12 }}>
          <div className="search-bar">
            
            <input placeholder="Search categories..." value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          {isAdmin && <button className="btn btn-primary" onClick={openAdd}>+ Add Category</button>}
        </div>
      </div>

      <div className="card">
        {loading ? (
          <div className="loading-screen"><div className="spinner"></div></div>
        ) : (
          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Category Name</th>
                  <th>Created At</th>
                  {isAdmin && <th style={{ textAlign: 'right' }}>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr><td colSpan={4} className="text-center text-muted" style={{ padding: 40 }}>No categories found.</td></tr>
                ) : filtered.map((cat, i) => (
                  <tr key={cat.Category_ID}>
                    <td className="text-muted">{i + 1}</td>
                    <td style={{ fontWeight: 600 }}>{cat.Category_Name}</td>
                    <td className="text-muted">{new Date(cat.Created_At).toLocaleDateString()}</td>
                    {isAdmin && (
                      <td style={{ textAlign: 'right' }}>
                        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                          <button className="btn btn-sm btn-secondary" onClick={() => openEdit(cat)}>Edit</button>
                          <button className="btn btn-sm btn-danger" onClick={() => setDeleteConfirm(cat)}>Delete</button>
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

      {/* Add/Edit Modal */}
      {showModal && (
        <div className="modal-overlay" onClick={closeModal}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">{editing ? 'Edit Category' : '+ New Category'}</h3>
              <button className="btn btn-ghost btn-icon" onClick={closeModal}>✕</button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="modal-body">
                <div className="form-group">
                  <label className="form-label">Category Name *</label>
                  <input
                    className={`form-control ${errors.Category_Name ? 'error' : ''}`}
                    placeholder="e.g. Electronics"
                    value={form.Category_Name}
                    onChange={e => { setForm({ ...form, Category_Name: e.target.value }); setErrors({}); }}
                  />
                  {errors.Category_Name && <span className="form-error">{errors.Category_Name}</span>}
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

      {/* Delete Confirm */}
      {deleteConfirm && (
        <div className="modal-overlay" onClick={() => setDeleteConfirm(null)}>
          <div className="modal" style={{ maxWidth: 400 }} onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">Confirm Delete</h3>
              <button className="btn btn-ghost btn-icon" onClick={() => setDeleteConfirm(null)}>✕</button>
            </div>
            <div className="modal-body">
              <p>Are you sure you want to delete <strong>{deleteConfirm.Category_Name}</strong>? This action cannot be undone.</p>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setDeleteConfirm(null)}>Cancel</button>
              <button className="btn btn-danger" onClick={() => handleDelete(deleteConfirm.Category_ID)}>Delete</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Categories;
