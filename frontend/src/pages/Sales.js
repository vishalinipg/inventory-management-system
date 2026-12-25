import React, { useEffect, useState, useCallback } from 'react';
import API from '../api/axios';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';

const newItem = () => ({ Product_ID: '', Quantity_Sold: '', Selling_Price: '' });

const Sales = () => {
  const { isAdmin } = useAuth();
  const [sales, setSales] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  // ── Add modal state ────────────────────────────────────────
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ Sales_Date: '', Customer_ID: '', items: [newItem()] });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  // ── Edit modal state ───────────────────────────────────────
  const [editTarget, setEditTarget] = useState(null);
  const [editForm, setEditForm] = useState({ Sales_Date: '', Customer_ID: '', items: [newItem()] });
  const [editErrors, setEditErrors] = useState({});
  const [editSubmitting, setEditSubmitting] = useState(false);

  // ── Other state ────────────────────────────────────────────
  const [showDetail, setShowDetail] = useState(null);
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [search, setSearch] = useState('');

  const fetchData = useCallback(async () => {
    try {
      const [sRes, cRes, pRes] = await Promise.all([
        API.get('/sales'), API.get('/customers'), API.get('/products'),
      ]);
      setSales(sRes.data.data);
      setCustomers(cRes.data.data);
      setProducts(pRes.data.data);
    } catch { toast.error('Failed to load data.'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  // ── Shared helpers ─────────────────────────────────────────
  const getProductStock = (pid) => {
    const p = products.find(pr => String(pr.Product_ID) === String(pid));
    return p ? p.Quantity_In_Stock : null;
  };

  // ── Add handlers ───────────────────────────────────────────
  const openAdd = () => {
    setForm({ Sales_Date: new Date().toISOString().slice(0, 10), Customer_ID: '', items: [newItem()] });
    setErrors({}); setShowModal(true);
  };
  const closeModal = () => { setShowModal(false); setErrors({}); };

  const addItem = () => setForm(f => ({ ...f, items: [...f.items, newItem()] }));
  const removeItem = (i) => setForm(f => ({ ...f, items: f.items.filter((_, idx) => idx !== i) }));
  const updateItem = (i, field, value) => {
    if (['Quantity_Sold', 'Selling_Price'].includes(field) && value !== '' && !/^\d*\.?\d*$/.test(value)) return;
    setForm(f => {
      const items = [...f.items];
      if (field === 'Product_ID') {
        const p = products.find(pr => String(pr.Product_ID) === String(value));
        items[i] = { ...items[i], Product_ID: value, Selling_Price: p ? String(p.Unit_Price) : items[i].Selling_Price };
      } else {
        items[i] = { ...items[i], [field]: value };
      }
      return { ...f, items };
    });
  };

  const validate = (f, existingDetails = []) => {
    const errs = {};
    if (!f.Sales_Date) errs.Sales_Date = 'Sales date is required.';
    else if (isNaN(new Date(f.Sales_Date).getTime())) errs.Sales_Date = 'Invalid date.';
    if (!f.Customer_ID) errs.Customer_ID = 'Customer is required.';
    const itemErrs = f.items.map((item) => {
      const e = {};
      if (!item.Product_ID) e.Product_ID = 'Required';
      else {
        const stock = getProductStock(item.Product_ID);
        const oldDetail = existingDetails.find(d => String(d.Product_ID) === String(item.Product_ID));
        const availableStock = stock !== null ? stock + (oldDetail ? Number(oldDetail.Quantity_Sold) : 0) : null;
        if (availableStock !== null && Number(item.Quantity_Sold) > availableStock) e.Quantity_Sold = `Only ${availableStock} in stock`;
      }
      if (!item.Quantity_Sold || Number(item.Quantity_Sold) <= 0 || !Number.isInteger(Number(item.Quantity_Sold))) e.Quantity_Sold = e.Quantity_Sold || 'Positive integer required';
      if (item.Selling_Price === '' || isNaN(item.Selling_Price) || Number(item.Selling_Price) < 0) e.Selling_Price = 'Valid price required';
      return e;
    });
    if (itemErrs.some(e => Object.keys(e).length > 0)) errs.items = itemErrs;
    const ids = f.items.map(i => i.Product_ID).filter(Boolean);
    if (new Set(ids).size !== ids.length) errs.general = 'Duplicate products detected.';
    return errs;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errs = validate(form);
    if (Object.keys(errs).length) { setErrors(errs); return; }
    setSubmitting(true);
    try {
      await API.post('/sales', {
        Sales_Date: form.Sales_Date,
        Customer_ID: form.Customer_ID,
        items: form.items.map(i => ({ Product_ID: i.Product_ID, Quantity_Sold: Number(i.Quantity_Sold), Selling_Price: Number(i.Selling_Price) })),
      });
      toast.success('Sale recorded. Stock updated.');
      closeModal(); fetchData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create sale.');
    } finally { setSubmitting(false); }
  };

  // ── Edit handlers ──────────────────────────────────────────
  const openEdit = async (s) => {
    try {
      const res = await API.get(`/sales/${s.Sales_ID}`);
      const detail = res.data.data;
      setEditTarget(detail);
      setEditForm({
        Sales_Date: detail.Sales_Date,
        Customer_ID: String(detail.Customer_ID),
        items: detail.details.map(d => ({
          Product_ID: String(d.Product_ID),
          Quantity_Sold: String(d.Quantity_Sold),
          Selling_Price: String(d.Selling_Price),
        })),
      });
      setEditErrors({});
    } catch { toast.error('Failed to load sale details.'); }
  };
  const closeEdit = () => { setEditTarget(null); setEditForm({ Sales_Date: '', Customer_ID: '', items: [newItem()] }); setEditErrors({}); };

  const addEditItem = () => setEditForm(f => ({ ...f, items: [...f.items, newItem()] }));
  const removeEditItem = (i) => setEditForm(f => ({ ...f, items: f.items.filter((_, idx) => idx !== i) }));
  const updateEditItem = (i, field, value) => {
    if (['Quantity_Sold', 'Selling_Price'].includes(field) && value !== '' && !/^\d*\.?\d*$/.test(value)) return;
    setEditForm(f => {
      const items = [...f.items];
      if (field === 'Product_ID') {
        const p = products.find(pr => String(pr.Product_ID) === String(value));
        items[i] = { ...items[i], Product_ID: value, Selling_Price: p ? String(p.Unit_Price) : items[i].Selling_Price };
      } else {
        items[i] = { ...items[i], [field]: value };
      }
      return { ...f, items };
    });
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    const errs = validate(editForm, editTarget?.details || []);
    if (Object.keys(errs).length) { setEditErrors(errs); return; }
    setEditSubmitting(true);
    try {
      await API.put(`/sales/${editTarget.Sales_ID}`, {
        Sales_Date: editForm.Sales_Date,
        Customer_ID: editForm.Customer_ID,
        Version: editTarget.Version,
        items: editForm.items.map(i => ({ Product_ID: i.Product_ID, Quantity_Sold: Number(i.Quantity_Sold), Selling_Price: Number(i.Selling_Price) })),
      });
      toast.success('Sale updated. Stock adjusted.');
      closeEdit(); fetchData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update sale.');
    } finally { setEditSubmitting(false); }
  };

  // ── Delete & View handlers ─────────────────────────────────
  const handleDelete = async (id) => {
    try {
      await API.delete(`/sales/${id}`);
      toast.success('Sale deleted. Stock restored.');
      setDeleteConfirm(null); fetchData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Delete failed.');
      setDeleteConfirm(null);
    }
  };

  const openDetail = async (id) => {
    try {
      const res = await API.get(`/sales/${id}`);
      setShowDetail(res.data.data);
    } catch { toast.error('Failed to load details.'); }
  };

  const filtered = sales.filter(s =>
    (s.Customer_Name || '').toLowerCase().includes(search.toLowerCase()) ||
    String(s.Sales_ID).includes(search)
  );

  // ── Shared items editor UI ─────────────────────────────────
  const ItemsEditor = ({ items, onAdd, onRemove, onUpdate, errItems, errGeneral }) => (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
        <label className="form-label" style={{ margin: 0 }}>Sale Items *</label>
        <button type="button" className="btn btn-sm btn-secondary" onClick={onAdd}>+ Add Item</button>
      </div>
      {errGeneral && <div className="alert alert-danger" style={{ marginBottom: 8 }}>{errGeneral}</div>}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div className="item-row" style={{ background: 'rgba(16,185,129,0.08)', border: '1px solid rgba(16,185,129,0.2)' }}>
          <span className="form-label" style={{ margin: 0 }}>Product (Stock)</span>
          <span className="form-label" style={{ margin: 0 }}>Quantity</span>
          <span className="form-label" style={{ margin: 0 }}>Selling Price</span>
          <span></span>
        </div>
        {items.map((item, i) => {
          const stock = getProductStock(item.Product_ID);
          return (
            <div key={i} className="item-row">
              <div>
                <select className={`form-control ${errItems?.[i]?.Product_ID ? 'error' : ''}`}
                  value={item.Product_ID} onChange={e => onUpdate(i, 'Product_ID', e.target.value)}>
                  <option value="">— Select Product —</option>
                  {products.map(p => (
                    <option key={p.Product_ID} value={p.Product_ID} disabled={p.Quantity_In_Stock === 0}>
                      {p.Product_Name} — Stock: {p.Quantity_In_Stock}{p.Quantity_In_Stock === 0 ? ' (OUT)' : ''}
                    </option>
                  ))}
                </select>
                {errItems?.[i]?.Product_ID && <span className="form-error" style={{ fontSize: '0.72rem' }}>{errItems[i].Product_ID}</span>}
              </div>
              <div>
                <input className={`form-control ${errItems?.[i]?.Quantity_Sold ? 'error' : ''}`}
                  placeholder={stock !== null ? `Max: ${stock}` : 'Qty'}
                  value={item.Quantity_Sold} onChange={e => onUpdate(i, 'Quantity_Sold', e.target.value)} />
                {errItems?.[i]?.Quantity_Sold && <span className="form-error" style={{ fontSize: '0.72rem' }}>{errItems[i].Quantity_Sold}</span>}
              </div>
              <div>
                <input className={`form-control ${errItems?.[i]?.Selling_Price ? 'error' : ''}`}
                  placeholder="₹ Price" value={item.Selling_Price} onChange={e => onUpdate(i, 'Selling_Price', e.target.value)} />
                {errItems?.[i]?.Selling_Price && <span className="form-error" style={{ fontSize: '0.72rem' }}>{errItems[i].Selling_Price}</span>}
              </div>
              <button type="button" className="btn btn-sm btn-danger btn-icon"
                onClick={() => onRemove(i)} disabled={items.length === 1}>✕</button>
            </div>
          );
        })}
      </div>
      <div style={{ textAlign: 'right', padding: '10px 0', borderTop: '1px solid var(--border)', marginTop: 8 }}>
        <span className="text-muted" style={{ marginRight: 12 }}>Estimated Total:</span>
        <span style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--success)' }}>
          ₹{items.reduce((sum, item) => sum + (Number(item.Quantity_Sold) || 0) * (Number(item.Selling_Price) || 0), 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
        </span>
      </div>
    </div>
  );

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-title">Sales</h2>
          <p className="page-subtitle">{sales.length} sale records</p>
        </div>
        <div style={{ display: 'flex', gap: 12 }}>
          <div className="search-bar">
            
            <input placeholder="Search by customer or ID..." value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <button className="btn btn-success" onClick={openAdd}>+ New Sale</button>
        </div>
      </div>

      <div className="card">
        {loading ? <div className="loading-screen"><div className="spinner"></div></div> : (
          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>ID</th><th>Date</th><th>Customer</th><th>Items</th>
                  <th>Total Amount</th><th>Sold By</th><th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr><td colSpan={7} className="text-center text-muted" style={{ padding: 40 }}>No sales found.</td></tr>
                ) : filtered.map(s => (
                  <tr key={s.Sales_ID}>
                    <td><span className="badge badge-success">#{s.Sales_ID}</span></td>
                    <td>{s.Sales_Date}</td>
                    <td style={{ fontWeight: 600 }}>{s.Customer_Name}</td>
                    <td><span className="badge badge-info">{s.Total_Items} items</span></td>
                    <td style={{ fontWeight: 600 }}>₹{Number(s.Total_Amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                    <td className="text-muted">{s.Username}</td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                        <button className="btn btn-sm btn-secondary" onClick={() => openDetail(s.Sales_ID)}>View</button>
                        {isAdmin && (
                          <button className="btn btn-sm btn-secondary" onClick={() => openEdit(s)} title="Edit sale">Edit</button>
                        )}
                        {isAdmin && (
                          <button className="btn btn-sm btn-danger" onClick={() => setDeleteConfirm(s)}>Delete</button>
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
              <h3 className="modal-title">New Sale Entry</h3>
              <button className="btn btn-ghost btn-icon" onClick={closeModal}>✕</button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                {errors.general && <div className="alert alert-danger">{errors.general}</div>}
                <div className="form-grid form-grid-2">
                  <div className="form-group">
                    <label className="form-label">Sales Date *</label>
                    <input type="date" className={`form-control ${errors.Sales_Date ? 'error' : ''}`}
                      value={form.Sales_Date} onChange={e => { setForm({ ...form, Sales_Date: e.target.value }); setErrors({ ...errors, Sales_Date: '' }); }} />
                    {errors.Sales_Date && <span className="form-error">{errors.Sales_Date}</span>}
                  </div>
                  <div className="form-group">
                    <label className="form-label">Customer *</label>
                    <select className={`form-control ${errors.Customer_ID ? 'error' : ''}`}
                      value={form.Customer_ID} onChange={e => { setForm({ ...form, Customer_ID: e.target.value }); setErrors({ ...errors, Customer_ID: '' }); }}>
                      <option value="">— Select Customer —</option>
                      {customers.map(c => <option key={c.Customer_ID} value={c.Customer_ID}>{c.Customer_Name}</option>)}
                    </select>
                    {errors.Customer_ID && <span className="form-error">{errors.Customer_ID}</span>}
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
                  {submitting ? <><div className="spinner"></div> Saving...</> : 'Save Sale'}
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
              <h3 className="modal-title">Edit Sale #{editTarget.Sales_ID}</h3>
              <button className="btn btn-ghost btn-icon" onClick={closeEdit}>✕</button>
            </div>
            <form onSubmit={handleEditSubmit}>
              <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div className="alert alert-warning" style={{ fontSize: '0.82rem' }}>
                  Saving will restore the old stock and apply the new quantities automatically.
                </div>
                {editErrors.general && <div className="alert alert-danger">{editErrors.general}</div>}
                <div className="form-grid form-grid-2">
                  <div className="form-group">
                    <label className="form-label">Sales Date *</label>
                    <input type="date" className={`form-control ${editErrors.Sales_Date ? 'error' : ''}`}
                      value={editForm.Sales_Date}
                      onChange={e => { setEditForm({ ...editForm, Sales_Date: e.target.value }); setEditErrors({ ...editErrors, Sales_Date: '' }); }} />
                    {editErrors.Sales_Date && <span className="form-error">{editErrors.Sales_Date}</span>}
                  </div>
                  <div className="form-group">
                    <label className="form-label">Customer *</label>
                    <select className={`form-control ${editErrors.Customer_ID ? 'error' : ''}`}
                      value={editForm.Customer_ID}
                      onChange={e => { setEditForm({ ...editForm, Customer_ID: e.target.value }); setEditErrors({ ...editErrors, Customer_ID: '' }); }}>
                      <option value="">— Select Customer —</option>
                      {customers.map(c => <option key={c.Customer_ID} value={c.Customer_ID}>{c.Customer_Name}</option>)}
                    </select>
                    {editErrors.Customer_ID && <span className="form-error">{editErrors.Customer_ID}</span>}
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
              <h3 className="modal-title">Sale #{showDetail.Sales_ID} Details</h3>
              <button className="btn btn-ghost btn-icon" onClick={() => setShowDetail(null)}>✕</button>
            </div>
            <div className="modal-body">
              <div className="form-grid form-grid-3" style={{ marginBottom: 16 }}>
                <div><div className="form-label">Date</div><div style={{ fontWeight: 600 }}>{showDetail.Sales_Date}</div></div>
                <div><div className="form-label">Customer</div><div style={{ fontWeight: 600 }}>{showDetail.Customer_Name}</div></div>
                <div><div className="form-label">Sold By</div><div style={{ fontWeight: 600 }}>{showDetail.Username}</div></div>
              </div>
              <table className="data-table">
                <thead><tr><th>Product</th><th>Qty</th><th>Unit Price</th><th>Subtotal</th></tr></thead>
                <tbody>
                  {showDetail.details?.map((d, i) => (
                    <tr key={i}>
                      <td>{d.Product_Name}</td>
                      <td>{d.Quantity_Sold}</td>
                      <td>₹{Number(d.Selling_Price).toLocaleString('en-IN')}</td>
                      <td style={{ fontWeight: 600 }}>₹{(Number(d.Quantity_Sold) * Number(d.Selling_Price)).toLocaleString('en-IN')}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <td colSpan={3} style={{ textAlign: 'right', fontWeight: 700, paddingTop: 12 }}>TOTAL</td>
                    <td style={{ fontWeight: 700, fontSize: '1.05rem', color: 'var(--success)' }}>
                      ₹{showDetail.details?.reduce((s, d) => s + Number(d.Quantity_Sold) * Number(d.Selling_Price), 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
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
              <h3 className="modal-title">Delete Sale?</h3>
              <button className="btn btn-ghost btn-icon" onClick={() => setDeleteConfirm(null)}>✕</button>
            </div>
            <div className="modal-body">
              <div className="alert alert-warning" style={{ marginBottom: 12 }}>
                Deleting this sale will restore the stock.
              </div>
              <p>Delete Sale <strong>#{deleteConfirm.Sales_ID}</strong> for <strong>{deleteConfirm.Customer_Name}</strong>?</p>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setDeleteConfirm(null)}>Cancel</button>
              <button className="btn btn-danger" onClick={() => handleDelete(deleteConfirm.Sales_ID)}>Delete</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Sales;
