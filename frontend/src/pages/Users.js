import React, { useEffect, useState, useCallback } from 'react';
import API from '../api/axios';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';

const EMPTY_ADD = { username: '', password: '', role: 'Staff' };
const EMPTY_EDIT = { username: '', password: '', role: 'Staff' };

const validateAdd = (form) => {
  const errs = {};
  if (!form.username.trim()) errs.username = 'Username is required.';
  if (!form.password) errs.password = 'Password is required.';
  else if (form.password.length < 6) errs.password = 'Minimum 6 characters.';
  if (!['Admin', 'Staff'].includes(form.role)) errs.role = 'Invalid role.';
  return errs;
};

const validateEdit = (form) => {
  const errs = {};
  if (!form.username.trim()) errs.username = 'Username is required.';
  if (form.password && form.password.length < 6) errs.password = 'Minimum 6 characters.';
  if (!['Admin', 'Staff'].includes(form.role)) errs.role = 'Invalid role.';
  return errs;
};

const Users = () => {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  // Add modal state
  const [showAdd, setShowAdd] = useState(false);
  const [addForm, setAddForm] = useState(EMPTY_ADD);
  const [addErrors, setAddErrors] = useState({});
  const [addSubmitting, setAddSubmitting] = useState(false);

  // Edit modal state
  const [editTarget, setEditTarget] = useState(null); // user object being edited
  const [editForm, setEditForm] = useState(EMPTY_EDIT);
  const [editErrors, setEditErrors] = useState({});
  const [editSubmitting, setEditSubmitting] = useState(false);

  // Delete state
  const [deleteConfirm, setDeleteConfirm] = useState(null);

  const fetchUsers = useCallback(async () => {
    try {
      const res = await API.get('/auth/users');
      setUsers(res.data.data);
    } catch { toast.error('Failed to load users.'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { fetchUsers(); }, [fetchUsers]);

  // ── Add handlers ──────────────────────────────────────────
  const openAdd = () => { setAddForm(EMPTY_ADD); setAddErrors({}); setShowAdd(true); };
  const closeAdd = () => { setShowAdd(false); setAddForm(EMPTY_ADD); setAddErrors({}); };

  const handleAddChange = (e) => {
    setAddForm({ ...addForm, [e.target.name]: e.target.value });
    setAddErrors({ ...addErrors, [e.target.name]: '' });
  };

  const handleAddSubmit = async (e) => {
    e.preventDefault();
    const errs = validateAdd(addForm);
    if (Object.keys(errs).length) { setAddErrors(errs); return; }
    setAddSubmitting(true);
    try {
      await API.post('/auth/register', addForm);
      toast.success('User created successfully!');
      closeAdd(); fetchUsers();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create user.');
    } finally { setAddSubmitting(false); }
  };

  // ── Edit handlers ─────────────────────────────────────────
  const openEdit = (u) => {
    setEditTarget(u);
    setEditForm({ username: u.Username, password: '', role: u.Roles });
    setEditErrors({});
  };
  const closeEdit = () => { setEditTarget(null); setEditForm(EMPTY_EDIT); setEditErrors({}); };

  const handleEditChange = (e) => {
    setEditForm({ ...editForm, [e.target.name]: e.target.value });
    setEditErrors({ ...editErrors, [e.target.name]: '' });
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    const errs = validateEdit(editForm);
    if (Object.keys(errs).length) { setEditErrors(errs); return; }
    setEditSubmitting(true);
    try {
      await API.put(`/auth/users/${editTarget.Users_ID}`, editForm);
      toast.success('User updated successfully!');
      closeEdit(); fetchUsers();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update user.');
    } finally { setEditSubmitting(false); }
  };

  // ── Delete handler ────────────────────────────────────────
  const handleDelete = async (id) => {
    try {
      await API.delete(`/auth/users/${id}`);
      toast.success('User deleted.');
      setDeleteConfirm(null); fetchUsers();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Delete failed.');
      setDeleteConfirm(null);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-title">User Management</h2>
          <p className="page-subtitle">{users.length} users registered</p>
        </div>
        <button className="btn btn-primary" onClick={openAdd}>+ Add User</button>
      </div>

      <div className="card">
        {loading ? <div className="loading-screen"><div className="spinner"></div></div> : (
          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr><th>#</th><th>Username</th><th>Role</th><th>Created</th><th style={{ textAlign: 'right' }}>Actions</th></tr>
              </thead>
              <tbody>
                {users.map((u, i) => (
                  <tr key={u.Users_ID}>
                    <td className="text-muted">{i + 1}</td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <div style={{ width: 32, height: 32, background: 'linear-gradient(135deg, var(--primary), var(--secondary))', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: '0.85rem' }}>
                          {u.Username.charAt(0).toUpperCase()}
                        </div>
                        <span style={{ fontWeight: 600 }}>{u.Username}</span>
                        {u.Users_ID === currentUser?.id && <span className="badge badge-info">You</span>}
                      </div>
                    </td>
                    <td>
                      <span className={`badge ${u.Roles === 'Admin' ? 'badge-primary' : 'badge-info'}`}>
                        {u.Roles === 'Admin' ? 'Admin' : 'Staff'}
                      </span>
                    </td>
                    <td className="text-muted">{new Date(u.Created_At).toLocaleDateString()}</td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                        {/* Edit button — available for all users including self (except self-role demotion is allowed) */}
                        <button
                          className="btn btn-sm btn-secondary"
                          onClick={() => openEdit(u)}
                          title="Edit user"
                        >
                          Edit
                        </button>
                        {/* Delete button — not available for self */}
                        {u.Users_ID !== currentUser?.id && (
                          <button className="btn btn-sm btn-danger" onClick={() => setDeleteConfirm(u)}>Delete</button>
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

      {/* ── Add User Modal ────────────────────────────────── */}
      {showAdd && (
        <div className="modal-overlay" onClick={closeAdd}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">Add New User</h3>
              <button className="btn btn-ghost btn-icon" onClick={closeAdd}>✕</button>
            </div>
            <form onSubmit={handleAddSubmit}>
              <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div className="form-group">
                  <label className="form-label">Username *</label>
                  <input name="username" className={`form-control ${addErrors.username ? 'error' : ''}`}
                    placeholder="Enter username" value={addForm.username} onChange={handleAddChange} />
                  {addErrors.username && <span className="form-error">{addErrors.username}</span>}
                </div>
                <div className="form-group">
                  <label className="form-label">Password * (min 6 characters)</label>
                  <input name="password" type="password" className={`form-control ${addErrors.password ? 'error' : ''}`}
                    placeholder="Enter password" value={addForm.password} onChange={handleAddChange} />
                  {addErrors.password && <span className="form-error">{addErrors.password}</span>}
                </div>
                <div className="form-group">
                  <label className="form-label">Role *</label>
                  <select name="role" className="form-control" value={addForm.role} onChange={handleAddChange}>
                    <option value="Staff">Staff</option>
                    <option value="Admin">Admin</option>
                  </select>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={closeAdd}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={addSubmitting}>
                  {addSubmitting ? <><div className="spinner"></div> Creating...</> : 'Create User'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Edit User Modal ───────────────────────────────── */}
      {editTarget && (
        <div className="modal-overlay" onClick={closeEdit}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">Edit User — {editTarget.Username}</h3>
              <button className="btn btn-ghost btn-icon" onClick={closeEdit}>✕</button>
            </div>
            <form onSubmit={handleEditSubmit}>
              <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div className="form-group">
                  <label className="form-label">Username *</label>
                  <input name="username" className={`form-control ${editErrors.username ? 'error' : ''}`}
                    placeholder="Enter username" value={editForm.username} onChange={handleEditChange} />
                  {editErrors.username && <span className="form-error">{editErrors.username}</span>}
                </div>
                <div className="form-group">
                  <label className="form-label">New Password <span className="text-muted" style={{ fontWeight: 400 }}>(leave blank to keep current)</span></label>
                  <input name="password" type="password" className={`form-control ${editErrors.password ? 'error' : ''}`}
                    placeholder="Leave blank to keep password" value={editForm.password} onChange={handleEditChange} />
                  {editErrors.password && <span className="form-error">{editErrors.password}</span>}
                </div>
                <div className="form-group">
                  <label className="form-label">Role *</label>
                  <select name="role" className="form-control" value={editForm.role} onChange={handleEditChange}>
                    <option value="Staff">Staff</option>
                    <option value="Admin">Admin</option>
                  </select>
                </div>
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

      {/* ── Delete Confirm ────────────────────────────────── */}
      {deleteConfirm && (
        <div className="modal-overlay" onClick={() => setDeleteConfirm(null)}>
          <div className="modal" style={{ maxWidth: 400 }} onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">Delete User?</h3>
              <button className="btn btn-ghost btn-icon" onClick={() => setDeleteConfirm(null)}>✕</button>
            </div>
            <div className="modal-body">
              <p>Delete user <strong>{deleteConfirm.Username}</strong>? This cannot be undone.</p>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setDeleteConfirm(null)}>Cancel</button>
              <button className="btn btn-danger" onClick={() => handleDelete(deleteConfirm.Users_ID)}>Delete</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Users;
