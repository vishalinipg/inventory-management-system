import React, { useEffect, useState, useCallback } from 'react';
import API from '../api/axios';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';

const EMPTY = { Customer_Name: '', Contact_Number: '' };

const validate = (form) => {
  const errs = {};
  if (!form.Customer_Name.trim()) errs.Customer_Name = 'Customer name is required.';
  if (!form.Contact_Number) errs.Contact_Number = 'Contact number is required.';
  else if (!/^\d{10}$/.test(form.Contact_Number)) errs.Contact_Number = 'Must be exactly 10 digits.';
  return errs;
};

const Customers = () => {
  const { isAdmin } = useAuth();
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);

  // ── Add / Edit modal state (admin only) ───────────────────
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  // ── View modal state (staff read-only) ────────────────────
  const [viewCustomer, setViewCustomer] = useState(null);

  const [search, setSearch] = useState('');
  const [deleteConfirm, setDeleteConfirm] = useState(null);

  const fetchCustomers = useCallback(async () => {
    try {
      const res = await API.get('/customers');
      setCustomers(res.data.data);
    } catch { toast.error('Failed to load customers.'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { fetchCustomers(); }, [fetchCustomers]);

  // ── Admin: Add / Edit handlers ────────────────────────────
  const openAdd = () => { setEditing(null); setForm(EMPTY); setErrors({}); setShowModal(true); };
  const openEdit = (c) => { setEditing(c); setForm({ Customer_Name: c.Customer_Name, Contact_Number: c.Contact_Number }); setErrors({}); setShowModal(true); };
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
        await API.put(`/customers/${editing.Customer_ID}`, form);
        toast.success('Customer updated!');
      } else {
        await API.post('/customers', form);
        toast.success('Customer added!');
      }
      closeModal(); fetchCustomers();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Operation failed.');
    } finally { setSubmitting(false); }
  };

  // ── Admin: Delete handler ─────────────────────────────────
  const handleDelete = async (id) => {
    try {
      await API.delete(`/customers/${id}`);
      toast.success('Customer deleted.');
      setDeleteConfirm(null); fetchCustomers();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Delete failed.');
      setDeleteConfirm(null);
    }
  };

  const filtered = customers.filter(c =>
    c.Customer_Name.toLowerCase().includes(search.toLowerCase()) ||
    c.Contact_Number.includes(search)
  );

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-title">Customers</h2>
          <p className="page-subtitle">{customers.length} customers registered</p>
        </div>
        <div style={{ display: 'flex', gap: 12 }}>
          <div className="search-bar">
            
            <input placeholder="Search customers..." value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <button className="btn btn-primary" onClick={openAdd}>+ Add Customer</button>
        </div>
      </div>

      <div className="card">
        {loading ? <div className="loading-screen"><div className="spinner"></div></div> : (
          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>#</th><th>Customer Name</th><th>Contact Number</th><th>Registered</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr><td colSpan={5} className="text-center text-muted" style={{ padding: 40 }}>No customers found.</td></tr>
                ) : filtered.map((c, i) => (
                  <tr key={c.Customer_ID}>
                    <td className="text-muted">{i + 1}</td>
                    <td style={{ fontWeight: 600 }}>{c.Customer_Name}</td>
                    <td>{c.Contact_Number}</td>
                    <td className="text-muted">{new Date(c.Created_At).toLocaleDateString()}</td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                        {isAdmin ? (
                          /* Admin: Edit + Delete */
                          <>
                            <button className="btn btn-sm btn-secondary" onClick={() => openEdit(c)}>Edit</button>
                            <button className="btn btn-sm btn-danger" onClick={() => setDeleteConfirm(c)}>Delete</button>
                          </>
                        ) : (
                          /* Staff: View only */
                          <button className="btn btn-sm btn-secondary" onClick={() => setViewCustomer(c)}>View</button>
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

      {/* ── Add / Edit Modal (admin only) ─────────────────── */}
      {showModal && (
        <div className="modal-overlay" onClick={closeModal}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">{editing ? 'Edit Customer' : '+ New Customer'}</h3>
              <button className="btn btn-ghost btn-icon" onClick={closeModal}>✕</button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div className="form-group">
                  <label className="form-label">Customer Name *</label>
                  <input name="Customer_Name" className={`form-control ${errors.Customer_Name ? 'error' : ''}`}
                    placeholder="e.g. Rahul Sharma" value={form.Customer_Name} onChange={handleChange} />
                  {errors.Customer_Name && <span className="form-error">{errors.Customer_Name}</span>}
                </div>
                <div className="form-group">
                  <label className="form-label">Contact Number * (10 digits)</label>
                  <input name="Contact_Number" className={`form-control ${errors.Contact_Number ? 'error' : ''}`}
                    placeholder="e.g. 9123456780" value={form.Contact_Number} onChange={handleChange} maxLength={10} />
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
      {viewCustomer && (
        <div className="modal-overlay" onClick={() => setViewCustomer(null)}>
          <div className="modal" style={{ maxWidth: 420 }} onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">Customer Details</h3>
              <button className="btn btn-ghost btn-icon" onClick={() => setViewCustomer(null)}>✕</button>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div className="form-group">
                <label className="form-label">Customer Name</label>
                <div className="form-control" style={{ background: 'rgba(255,255,255,0.03)', cursor: 'default' }}>
                  {viewCustomer.Customer_Name}
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Contact Number</label>
                <div className="form-control" style={{ background: 'rgba(255,255,255,0.03)', cursor: 'default' }}>
                  {viewCustomer.Contact_Number}
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Registered On</label>
                <div className="form-control" style={{ background: 'rgba(255,255,255,0.03)', cursor: 'default' }}>
                  {new Date(viewCustomer.Created_At).toLocaleDateString('en-IN', { day: '2-digit', month: 'long', year: 'numeric' })}
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setViewCustomer(null)}>Close</button>
            </div>
          </div>
        </div>
      )}

      {/* ── Delete Confirm (admin only) ───────────────────── */}
      {deleteConfirm && (
        <div className="modal-overlay" onClick={() => setDeleteConfirm(null)}>
          <div className="modal" style={{ maxWidth: 400 }} onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">Confirm Delete</h3>
              <button className="btn btn-ghost btn-icon" onClick={() => setDeleteConfirm(null)}>✕</button>
            </div>
            <div className="modal-body">
              <p>Delete customer <strong>{deleteConfirm.Customer_Name}</strong>?</p>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setDeleteConfirm(null)}>Cancel</button>
              <button className="btn btn-danger" onClick={() => handleDelete(deleteConfirm.Customer_ID)}>Delete</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Customers;
