import React, { useEffect, useState, useCallback } from 'react';
import API from '../api/axios';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';

const EMPTY = { Supplier_Name: '', Contact_Number: '' };

const validate = (form) => {
  const errs = {};
  if (!form.Supplier_Name.trim()) errs.Supplier_Name = 'Supplier name is required.';
  if (!form.Contact_Number) errs.Contact_Number = 'Contact number is required.';
  else if (!/^\d{10}$/.test(form.Contact_Number)) errs.Contact_Number = 'Must be exactly 10 digits.';
  return errs;
};

const Suppliers = () => {
  const { isAdmin } = useAuth();
  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [search, setSearch] = useState('');
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [viewSupplier, setViewSupplier] = useState(null);

  const fetchSuppliers = useCallback(async () => {
    try {
      const res = await API.get('/suppliers');
      setSuppliers(res.data.data);
    } catch { toast.error('Failed to load suppliers.'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { fetchSuppliers(); }, [fetchSuppliers]);

  const openAdd = () => { setEditing(null); setForm(EMPTY); setErrors({}); setShowModal(true); };
  const openEdit = (s) => { setEditing(s); setForm({ Supplier_Name: s.Supplier_Name, Contact_Number: s.Contact_Number }); setErrors({}); setShowModal(true); };
  const closeModal = () => { setShowModal(false); setEditing(null); setForm(EMPTY); setErrors({}); };

  const handleChange = (e) => {
    const { name, value } = e.target;
    if (name === 'Contact_Number' && !/^\d*$/.test(value)) return;
    setForm({ ...form, [name]: value });
    setErrors({ ...errors, [name]: '' });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errs = validate(form);
    if (Object.keys(errs).length) { setErrors(errs); return; }
    setSubmitting(true);
    try {
      if (editing) {
        await API.put(`/suppliers/${editing.Supplier_ID}`, form);
        toast.success('Supplier updated!');
      } else {
        await API.post('/suppliers', form);
        toast.success('Supplier added!');
      }
      closeModal(); fetchSuppliers();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Operation failed.');
    } finally { setSubmitting(false); }
  };

  const handleDelete = async (id) => {
    try {
      await API.delete(`/suppliers/${id}`);
      toast.success('Supplier deleted.');
      setDeleteConfirm(null); fetchSuppliers();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Delete failed.');
      setDeleteConfirm(null);
    }
  };

  const filtered = suppliers.filter(s =>
    s.Supplier_Name.toLowerCase().includes(search.toLowerCase()) ||
    s.Contact_Number.includes(search)
  );

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-title">Suppliers</h2>
          <p className="page-subtitle">{suppliers.length} suppliers registered</p>
        </div>
        <div style={{ display: 'flex', gap: 12 }}>
          <div className="search-bar">
            
            <input placeholder="Search suppliers..." value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          {isAdmin && <button className="btn btn-primary" onClick={openAdd}>+ Add Supplier</button>}
        </div>
      </div>

      <div className="card">
        {loading ? <div className="loading-screen"><div className="spinner"></div></div> : (
          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>#</th><th>Supplier Name</th><th>Contact Number</th><th>Created</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr><td colSpan={5} className="text-center text-muted" style={{ padding: 40 }}>No suppliers found.</td></tr>
                ) : filtered.map((s, i) => (
                  <tr key={s.Supplier_ID}>
                    <td className="text-muted">{i + 1}</td>
                    <td style={{ fontWeight: 600 }}>{s.Supplier_Name}</td>
                    <td>{s.Contact_Number}</td>
                    <td className="text-muted">{new Date(s.Created_At).toLocaleDateString()}</td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                        {isAdmin ? (
                          <>
                            <button className="btn btn-sm btn-secondary" onClick={() => openEdit(s)}>Edit</button>
                            <button className="btn btn-sm btn-danger" onClick={() => setDeleteConfirm(s)}>Delete</button>
                          </>
                        ) : (
                          <button className="btn btn-sm btn-secondary" onClick={() => setViewSupplier(s)}>View</button>
                        )}
                      </div>
                    </td>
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
              <h3 className="modal-title">{editing ? 'Edit Supplier' : '+ New Supplier'}</h3>
              <button className="btn btn-ghost btn-icon" onClick={closeModal}>✕</button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div className="form-group">
                  <label className="form-label">Supplier Name *</label>
                  <input name="Supplier_Name" className={`form-control ${errors.Supplier_Name ? 'error' : ''}`}
                    placeholder="e.g. TechWorld Pvt Ltd" value={form.Supplier_Name} onChange={handleChange} />
                  {errors.Supplier_Name && <span className="form-error">{errors.Supplier_Name}</span>}
                </div>
                <div className="form-group">
                  <label className="form-label">Contact Number * (10 digits)</label>
                  <input name="Contact_Number" className={`form-control ${errors.Contact_Number ? 'error' : ''}`}
                    placeholder="e.g. 9876543210" value={form.Contact_Number} onChange={handleChange} maxLength={10} />
                  {errors.Contact_Number && <span className="form-error">{errors.Contact_Number}</span>}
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

      {/* ── View Modal (staff read-only) ──────────────────── */}
      {viewSupplier && (
        <div className="modal-overlay" onClick={() => setViewSupplier(null)}>
          <div className="modal" style={{ maxWidth: 420 }} onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">Supplier Details</h3>
              <button className="btn btn-ghost btn-icon" onClick={() => setViewSupplier(null)}>✕</button>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div className="form-group">
                <label className="form-label">Supplier Name</label>
                <div className="form-control" style={{ background: 'rgba(255,255,255,0.03)', cursor: 'default' }}>
                  {viewSupplier.Supplier_Name}
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Contact Number</label>
                <div className="form-control" style={{ background: 'rgba(255,255,255,0.03)', cursor: 'default' }}>
                  {viewSupplier.Contact_Number}
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Created On</label>
                <div className="form-control" style={{ background: 'rgba(255,255,255,0.03)', cursor: 'default' }}>
                  {new Date(viewSupplier.Created_At).toLocaleDateString('en-IN', { day: '2-digit', month: 'long', year: 'numeric' })}
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setViewSupplier(null)}>Close</button>
            </div>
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
              <p>Delete supplier <strong>{deleteConfirm.Supplier_Name}</strong>?</p>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setDeleteConfirm(null)}>Cancel</button>
              <button className="btn btn-danger" onClick={() => handleDelete(deleteConfirm.Supplier_ID)}>Delete</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Suppliers;
