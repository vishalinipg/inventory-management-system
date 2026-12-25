const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../config/db');
require('dotenv').config();

// POST /api/auth/login
const login = async (req, res) => {
  const { username, password } = req.body;

  // Basic validation
  if (!username || !password) {
    return res.status(400).json({ success: false, message: 'Username and password are required.' });
  }
  if (password.length < 6) {
    return res.status(400).json({ success: false, message: 'Password must be at least 6 characters.' });
  }

  try {
    const [users] = await db.query('SELECT * FROM Users WHERE Username = ?', [username]);

    if (users.length === 0) {
      return res.status(401).json({ success: false, message: 'Invalid username or password.' });
    }

    const user = users[0];
    const isMatch = await bcrypt.compare(password, user.Passwords);

    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid username or password.' });
    }

    const token = jwt.sign(
      { id: user.Users_ID, username: user.Username, role: user.Roles },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '24h' }
    );

    res.json({
      success: true,
      message: 'Login successful',
      token,
      user: {
        id: user.Users_ID,
        username: user.Username,
        role: user.Roles,
      },
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ success: false, message: 'Server error during login.' });
  }
};

// GET /api/auth/me
const getMe = async (req, res) => {
  try {
    const [users] = await db.query(
      'SELECT Users_ID, Username, Roles FROM Users WHERE Users_ID = ?',
      [req.user.id]
    );
    if (users.length === 0) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }
    res.json({
      success: true,
      user: {
        id: users[0].Users_ID,
        username: users[0].Username,
        role: users[0].Roles,
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error.' });
  }
};

// POST /api/auth/register (Admin only)
const register = async (req, res) => {
  const { username, password, role } = req.body;

  if (!username || !password || !role) {
    return res.status(400).json({ success: false, message: 'All fields are required.' });
  }
  if (password.length < 6) {
    return res.status(400).json({ success: false, message: 'Password must be at least 6 characters.' });
  }
  if (!['Admin', 'Staff'].includes(role)) {
    return res.status(400).json({ success: false, message: 'Role must be Admin or Staff.' });
  }

  try {
    const [existing] = await db.query('SELECT Users_ID FROM Users WHERE Username = ?', [username]);
    if (existing.length > 0) {
      return res.status(409).json({ success: false, message: 'Username already exists.' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const [result] = await db.query(
      'INSERT INTO Users (Username, Passwords, Roles) VALUES (?, ?, ?)',
      [username, hashedPassword, role]
    );

    res.status(201).json({
      success: true,
      message: 'User created successfully',
      userId: result.insertId,
    });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ success: false, message: 'Server error during registration.' });
  }
};

// GET /api/auth/users (Admin only)
const getUsers = async (req, res) => {
  try {
    const [users] = await db.query('SELECT Users_ID, Username, Roles, Created_At FROM Users ORDER BY Users_ID');
    res.json({ success: true, data: users });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error.' });
  }
};

// DELETE /api/auth/users/:id (Admin only)
const deleteUser = async (req, res) => {
  const { id } = req.params;
  if (parseInt(id) === req.user.id) {
    return res.status(400).json({ success: false, message: 'Cannot delete your own account.' });
  }
  try {
    const [result] = await db.query('DELETE FROM Users WHERE Users_ID = ?', [id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }
    res.json({ success: true, message: 'User deleted successfully.' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error.' });
  }
};

// PUT /api/auth/users/:id (Admin only)
const updateUser = async (req, res) => {
  const { id } = req.params;
  const { username, password, role } = req.body;

  if (typeof username !== 'string' || !username.trim()) {
    return res.status(400).json({ success: false, message: 'Username is required.' });
  }
  if (!['Admin', 'Staff'].includes(role)) {
    return res.status(400).json({ success: false, message: 'Role must be Admin or Staff.' });
  }
  if (password && password.length < 6) {
    return res.status(400).json({ success: false, message: 'Password must be at least 6 characters.' });
  }

  try {
    // Check username not taken by another user
    const [existing] = await db.query(
      'SELECT Users_ID FROM Users WHERE Username = ? AND Users_ID != ?',
      [username.trim(), id]
    );
    if (existing.length > 0) {
      return res.status(409).json({ success: false, message: 'Username already taken.' });
    }

    let result;
    if (password) {
      const hashedPassword = await bcrypt.hash(password, 10);
      [result] = await db.query(
        'UPDATE Users SET Username = ?, Passwords = ?, Roles = ? WHERE Users_ID = ?',
        [username.trim(), hashedPassword, role, id]
      );
    } else {
      [result] = await db.query(
        'UPDATE Users SET Username = ?, Roles = ? WHERE Users_ID = ?',
        [username.trim(), role, id]
      );
    }

    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    res.json({ success: true, message: 'User updated successfully.' });
  } catch (err) {
    console.error('Update user error:', err);
    res.status(500).json({ success: false, message: 'Server error during update.' });
  }
};

module.exports = { login, getMe, register, getUsers, deleteUser, updateUser };
