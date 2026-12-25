import React, { useEffect, useState, useCallback } from 'react';
import API from '../api/axios';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';

const newItem = () => ({ Product_ID: '', Quantity_Purchased: '', Purchase_Price: '' });

const validateDate = (d) => {
  if (!d) return 'Purchase date is required.';
  const dt = new Date(d);
  if (isNaN(dt.getTime())) return 'Invalid date.';
  return '';
};

const Purchases = () => {
  const { isAdmin } = useAuth();
  const [purchases, setPurchases] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  // ── Add modal state ────────────────────────────────────────
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ Purchase_Date: '', Supplier_ID: '', items: [newItem()] });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  // ── Edit modal state ───────────────────────────────────────
  const [editTarget, setEditTarget] = useState(null);   // purchase being edited (header row)
  const [editForm, setEditForm] = useState({ Purchase_Date: '', Supplier_ID: '', items: [newItem()] });
  const [editErrors, setEditErrors] = useState({});
  const [editSubmitting, setEditSubmitting] = useState(false);

  // ── Other state ────────────────────────────────────────────
  const [showDetail, setShowDetail] = useState(null);
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [search, setSearch] = useState('');

  const fetchData = useCallback(async () => {
    try {
      const [pRes, sRes, prRes] = await Promise.all([
        API.get('/purchases'), API.get('/suppliers'), API.get('/products'),
      ]);
      setPurchases(pRes.data.data);
      setSuppliers(sRes.data.data);
      setProducts(prRes.data.data);
    } catch { toast.error('Failed to load data.'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  // ── Add handlers ───────────────────────────────────────────
  const openAdd = () => {
    setForm({ Purchase_Date: new Date().toISOString().slice(0, 10), Supplier_ID: '', items: [newItem()] });
    setErrors({}); setShowModal(true);
  };
  const closeModal = () => { setShowModal(false); setErrors({}); };

  const addItem = () => setForm(f => ({ ...f, items: [...f.items, newItem()] }));
  const removeItem = (i) => setForm(f => ({ ...f, items: f.items.filter((_, idx) => idx !== i) }));
  const updateItem = (i, field, value) => {
    if (['Quantity_Purchased', 'Purchase_Price'].includes(field) && value !== '' && !/^\d*\.?\d*$/.test(value)) return;
    setForm(f => {
      const items = [...f.items];
      items[i] = { ...items[i], [field]: value };
      return { ...f, items };
    });
  };

  const validate = (f) => {
    const errs = {};
    const dateErr = validateDate(f.Purchase_Date);
    if (dateErr) errs.Purchase_Date = dateErr;
    if (!f.Supplier_ID) errs.Supplier_ID = 'Supplier is required.';
    const itemErrs = f.items.map((item) => {
      const e = {};
      if (!item.Product_ID) e.Product_ID = 'Required';
      if (!item.Quantity_Purchased || Number(item.Quantity_Purchased) <= 0 || !Number.isInteger(Number(item.Quantity_Purchased))) e.Quantity_Purchased = 'Positive integer required';
      if (item.Purchase_Price === '' || isNaN(item.Purchase_Price) || Number(item.Purchase_Price) < 0) e.Purchase_Price = 'Valid price required';
      return e;
    });
    if (itemErrs.some(e => Object.keys(e).length > 0)) errs.items = itemErrs;
    const ids = f.items.map(i => i.Product_ID).filter(Boolean);
    if (new Set(ids).size !== ids.length) errs.general = 'Duplicate products detected. Combine quantities.';
    return errs;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errs = validate(form);
    if (Object.keys(errs).length) { setErrors(errs); return; }
    setSubmitting(true);
    try {
      await API.post('/purchases', {
        Purchase_Date: form.Purchase_Date,
        Supplier_ID: form.Supplier_ID,
        items: form.items.map(i => ({ Product_ID: i.Product_ID, Quantity_Purchased: Number(i.Quantity_Purchased), Purchase_Price: Number(i.Purchase_Price) })),
      });
      toast.success('Purchase recorded. Stock updated.');
      closeModal(); fetchData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create purchase.');
    } finally { setSubmitting(false); }
  };

  // ── Edit handlers ──────────────────────────────────────────
  const openEdit = async (p) => {
    try {
      const res = await API.get(`/purchases/${p.Purchase_ID}`);
      const detail = res.data.data;
      setEditTarget(detail);
      setEditForm({
        Purchase_Date: detail.Purchase_Date,
        Supplier_ID: String(detail.Supplier_ID),
        items: detail.details.map(d => ({
          Product_ID: String(d.Product_ID),
          Quantity_Purchased: String(d.Quantity_Purchased),
          Purchase_Price: String(d.Purchase_Price),
        })),
      });
      setEditErrors({});
    } catch { toast.error('Failed to load purchase details.'); }
  };
  const closeEdit = () => { setEditTarget(null); setEditForm({ Purchase_Date: '', Supplier_ID: '', items: [newItem()] }); setEditErrors({}); };

  const addEditItem = () => setEditForm(f => ({ ...f, items: [...f.items, newItem()] }));
  const removeEditItem = (i) => setEditForm(f => ({ ...f, items: f.items.filter((_, idx) => idx !== i) }));
  const updateEditItem = (i, field, value) => {
    if (['Quantity_Purchased', 'Purchase_Price'].includes(field) && value !== '' && !/^\d*\.?\d*$/.test(value)) return;
    setEditForm(f => {
      const items = [...f.items];
      items[i] = { ...items[i], [field]: value };
      return { ...f, items };
    });
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    const errs = validate(editForm);
    if (Object.keys(errs).length) { setEditErrors(errs); return; }
    setEditSubmitting(true);
    try {
      await API.put(`/purchases/${editTarget.Purchase_ID}`, {
        Purchase_Date: editForm.Purchase_Date,
        Supplier_ID: editForm.Supplier_ID,
        Version: editTarget.Version,
        items: editForm.items.map(i => ({ Product_ID: i.Product_ID, Quantity_Purchased: Number(i.Quantity_Purchased), Purchase_Price: Number(i.Purchase_Price) })),
      });
      toast.success('Purchase updated. Stock adjusted.');
      closeEdit(); fetchData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update purchase.');
    } finally { setEditSubmitting(false); }
  };

  // ── Delete & View handlers ─────────────────────────────────
  const handleDelete = async (id) => {
    try {
      await API.delete(`/purchases/${id}`);
      toast.success('Purchase deleted. Stock reversed.');
      setDeleteConfirm(null); fetchData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Delete failed.');
      setDeleteConfirm(null);
    }
  };

  const openDetail = async (id) => {
    try {
      const res = await API.get(`/purchases/${id}`);
      setShowDetail(res.data.data);
    } catch { toast.error('Failed to load details.'); }
  };

  const filtered = purchases.filter(p =>
    (p.Supplier_Name || '').toLowerCase().includes(search.toLowerCase()) ||
    String(p.Purchase_ID).includes(search)
  );

  const totalAmt = (p) => Number(p.Total_Amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 });

  // ── Shared items editor UI (used in both modals) ───────────
  const ItemsEditor = ({ items, onAdd, onRemove, onUpdate, errItems, errGeneral }) => (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
        <label className="form-label" style={{ margin: 0 }}>Purchase Items *</label>
        <button type="button" className="btn btn-sm btn-secondary" onClick={onAdd}>+ Add Item</button>
      </div>
      {errGeneral && <div className="alert alert-danger" style={{ marginBottom: 8 }}>{errGeneral}</div>}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div className="item-row" style={{ background: 'rgba(99,102,241,0.08)', border: '1px solid rgba(99,102,241,0.2)' }}>
          <span className="form-label" style={{ margin: 0 }}>Product</span>
          <span className="form-label" style={{ margin: 0 }}>Quantity</span>
          <span className="form-label" style={{ margin: 0 }}>Purchase Price</span>
          <span></span>
        </div>
        {items.map((item, i) => (
          <div key={i} className="item-row">
            <div>
              <select className={`form-control ${errItems?.[i]?.Product_ID ? 'error' : ''}`}
                value={item.Product_ID} onChange={e => onUpdate(i, 'Product_ID', e.target.value)}>
                <option value="">— Select Product —</option>
                {products.map(p => <option key={p.Product_ID} value={p.Product_ID}>{p.Product_Name} (Stock: {p.Quantity_In_Stock})</option>)}
              </select>
              {errItems?.[i]?.Product_ID && <span className="form-error" style={{ fontSize: '0.72rem' }}>{errItems[i].Product_ID}</span>}
            </div>
            <div>
              <input className={`form-control ${errItems?.[i]?.Quantity_Purchased ? 'error' : ''}`}
                placeholder="Qty" value={item.Quantity_Purchased} onChange={e => onUpdate(i, 'Quantity_Purchased', e.target.value)} />
              {errItems?.[i]?.Quantity_Purchased && <span className="form-error" style={{ fontSize: '0.72rem' }}>{errItems[i].Quantity_Purchased}</span>}
            </div>
            <div>
              <input className={`form-control ${errItems?.[i]?.Purchase_Price ? 'error' : ''}`}
                placeholder="₹ Price" value={item.Purchase_Price} onChange={e => onUpdate(i, 'Purchase_Price', e.target.value)} />
              {errItems?.[i]?.Purchase_Price && <span className="form-error" style={{ fontSize: '0.72rem' }}>{errItems[i].Purchase_Price}</span>}
            </div>
            <button type="button" className="btn btn-sm btn-danger btn-icon"
              onClick={() => onRemove(i)} disabled={items.length === 1}>✕</button>
          </div>
        ))}
      </div>
      <div style={{ textAlign: 'right', padding: '10px 0', borderTop: '1px solid var(--border)', marginTop: 8 }}>
        <span className="text-muted" style={{ marginRight: 12 }}>Estimated Total:</span>
        <span style={{ fontSize: '1.1rem', fontWeight: 700 }}>
          ₹{items.reduce((sum, item) => sum + (Number(item.Quantity_Purchased) || 0) * (Number(item.Purchase_Price) || 0), 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
        </span>
      </div>
    </div>
  );

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-title">Purchases</h2>
          <p className="page-subtitle">{purchases.length} purchase records</p>
        </div>
        <div style={{ display: 'flex', gap: 12 }}>
          <div className="search-bar">
            
            <input placeholder="Search by supplier or ID..." value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <button className="btn btn-primary" onClick={openAdd}>+ New Purchase</button>
        </div>
      </div>

      <div className="card">
        {loading ? <div className="loading-screen"><div className="spinner"></div></div> : (
          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>ID</th><th>Date</th><th>Supplier</th><th>Items</th>
                  <th>Total Amount</th><th>Recorded By</th><th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr><td colSpan={7} className="text-center text-muted" style={{ padding: 40 }}>No purchases found.</td></tr>
                ) : filtered.map(p => (
                  <tr key={p.Purchase_ID}>
                    <td><span className="badge badge-primary">#{p.Purchase_ID}</span></td>
                    <td>{p.Purchase_Date}</td>
                    <td style={{ fontWeight: 600 }}>{p.Supplier_Name}</td>
                    <td><span className="badge badge-info">{p.Total_Items} items</span></td>
                    <td style={{ fontWeight: 600 }}>₹{totalAmt(p)}</td>
                    <td className="text-muted">{p.Username}</td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                        <button className="btn btn-sm btn-secondary" onClick={() => openDetail(p.Purchase_ID)}>View</button>
                        {isAdmin && (
                          <button className="btn btn-sm btn-secondary" onClick={() => openEdit(p)} title="Edit purchase">Edit</button>
                        )}
                        {isAdmin && (
                          <button className="btn btn-sm btn-danger" onClick={() => setDeleteConfirm(p)}>Delete</button>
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

      {/* ── Add Modal ────────────────────────────────────────── */}
      {showModal && (
        <div className="modal-overlay" onClick={closeModal}>
          <div className="modal modal-xl" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">New Purchase Entry</h3>
              <button className="btn btn-ghost btn-icon" onClick={closeModal}>✕</button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                {errors.general && <div className="alert alert-danger">{errors.general}</div>}
                <div className="form-grid form-grid-2">
                  <div className="form-group">
                    <label className="form-label">Purchase Date *</label>
                    <input type="date" className={`form-control ${errors.Purchase_Date ? 'error' : ''}`}
                      value={form.Purchase_Date} onChange={e => { setForm({ ...form, Purchase_Date: e.target.value }); setErrors({ ...errors, Purchase_Date: '' }); }} />
                    {errors.Purchase_Date && <span className="form-error">{errors.Purchase_Date}</span>}
                  </div>
                  <div className="form-group">
                    <label className="form-label">Supplier *</label>
                    <select className={`form-control ${errors.Supplier_ID ? 'error' : ''}`}
                      value={form.Supplier_ID} onChange={e => { setForm({ ...form, Supplier_ID: e.target.value }); setErrors({ ...errors, Supplier_ID: '' }); }}>
                      <option value="">— Select Supplier —</option>
                      {suppliers.map(s => <option key={s.Supplier_ID} value={s.Supplier_ID}>{s.Supplier_Name}</option>)}
                    </select>
                    {errors.Supplier_ID && <span className="form-error">{errors.Supplier_ID}</span>}
                  </div>
                </div>
                <ItemsEditor
                  items={form.items}
                  onAdd={addItem}
                  onRemove={removeItem}
                  onUpdate={updateItem}
                  errItems={errors.items}
                  errGeneral={null}
                />
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={closeModal}>Cancel</button>
                <button type="submit" className="btn btn-success" disabled={submitting}>
                  {submitting ? <><div className="spinner"></div> Saving...</> : 'Save Purchase'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Edit Modal ───────────────────────────────────────── */}
      {editTarget && (
        <div className="modal-overlay" onClick={closeEdit}>
          <div className="modal modal-xl" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">Edit Purchase #{editTarget.Purchase_ID}</h3>
              <button className="btn btn-ghost btn-icon" onClick={closeEdit}>✕</button>
            </div>
            <form onSubmit={handleEditSubmit}>
              <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div className="alert alert-warning" style={{ fontSize: '0.82rem' }}>
                  Saving will reverse the old stock changes and apply the new ones automatically.
                </div>
                {editErrors.general && <div className="alert alert-danger">{editErrors.general}</div>}
                <div className="form-grid form-grid-2">
                  <div className="form-group">
                    <label className="form-label">Purchase Date *</label>
                    <input type="date" className={`form-control ${editErrors.Purchase_Date ? 'error' : ''}`}
                      value={editForm.Purchase_Date}
                      onChange={e => { setEditForm({ ...editForm, Purchase_Date: e.target.value }); setEditErrors({ ...editErrors, Purchase_Date: '' }); }} />
                    {editErrors.Purchase_Date && <span className="form-error">{editErrors.Purchase_Date}</span>}
                  </div>
                  <div className="form-group">
                    <label className="form-label">Supplier *</label>
                    <select className={`form-control ${editErrors.Supplier_ID ? 'error' : ''}`}
                      value={editForm.Supplier_ID}
                      onChange={e => { setEditForm({ ...editForm, Supplier_ID: e.target.value }); setEditErrors({ ...editErrors, Supplier_ID: '' }); }}>
                      <option value="">— Select Supplier —</option>
                      {suppliers.map(s => <option key={s.Supplier_ID} value={s.Supplier_ID}>{s.Supplier_Name}</option>)}
                    </select>
                    {editErrors.Supplier_ID && <span className="form-error">{editErrors.Supplier_ID}</span>}
                  </div>
                </div>
                <ItemsEditor
                  items={editForm.items}
                  onAdd={addEditItem}
                  onRemove={removeEditItem}
                  onUpdate={updateEditItem}
                  errItems={editErrors.items}
                  errGeneral={null}
                />
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={closeEdit}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={editSubmitting}>
                  {editSubmitting ? <><div className="spinner"></div> Saving...</> : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Detail Modal ─────────────────────────────────────── */}
      {showDetail && (
        <div className="modal-overlay" onClick={() => setShowDetail(null)}>
          <div className="modal modal-lg" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">Purchase #{showDetail.Purchase_ID} Details</h3>
              <button className="btn btn-ghost btn-icon" onClick={() => setShowDetail(null)}>✕</button>
            </div>
            <div className="modal-body">
              <div className="form-grid form-grid-3" style={{ marginBottom: 16 }}>
                <div><div className="form-label">Date</div><div style={{ fontWeight: 600 }}>{showDetail.Purchase_Date}</div></div>
                <div><div className="form-label">Supplier</div><div style={{ fontWeight: 600 }}>{showDetail.Supplier_Name}</div></div>
                <div><div className="form-label">Recorded By</div><div style={{ fontWeight: 600 }}>{showDetail.Username}</div></div>
              </div>
              <table className="data-table">
                <thead><tr><th>Product</th><th>Qty</th><th>Unit Price</th><th>Subtotal</th></tr></thead>
                <tbody>
                  {showDetail.details?.map((d, i) => (
                    <tr key={i}>
                      <td>{d.Product_Name}</td>
                      <td>{d.Quantity_Purchased}</td>
                      <td>₹{Number(d.Purchase_Price).toLocaleString('en-IN')}</td>
                      <td style={{ fontWeight: 600 }}>₹{(Number(d.Quantity_Purchased) * Number(d.Purchase_Price)).toLocaleString('en-IN')}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <td colSpan={3} style={{ textAlign: 'right', fontWeight: 700, paddingTop: 12 }}>TOTAL</td>
                    <td style={{ fontWeight: 700, fontSize: '1.05rem' }}>
                      ₹{showDetail.details?.reduce((s, d) => s + Number(d.Quantity_Purchased) * Number(d.Purchase_Price), 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setShowDetail(null)}>Close</button>
            </div>
          </div>
        </div>
      )}

      {/* ── Delete Confirm ───────────────────────────────────── */}
      {deleteConfirm && (
        <div className="modal-overlay" onClick={() => setDeleteConfirm(null)}>
          <div className="modal" style={{ maxWidth: 420 }} onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">Delete Purchase?</h3>
              <button className="btn btn-ghost btn-icon" onClick={() => setDeleteConfirm(null)}>✕</button>
            </div>
            <div className="modal-body">
              <div className="alert alert-warning" style={{ marginBottom: 12 }}>
                Deleting this purchase will reverse the stock changes.
              </div>
              <p>Delete Purchase <strong>#{deleteConfirm.Purchase_ID}</strong> from <strong>{deleteConfirm.Supplier_Name}</strong>?</p>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setDeleteConfirm(null)}>Cancel</button>
              <button className="btn btn-danger" onClick={() => handleDelete(deleteConfirm.Purchase_ID)}>Delete</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Purchases;
