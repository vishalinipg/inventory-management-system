const express = require('express');
const router = express.Router();
const { login, getMe, register, getUsers, deleteUser, updateUser } = require('../controllers/authController');
const { authenticate, authorizeAdmin } = require('../middleware/auth');

router.post('/login', login);
router.get('/me', authenticate, getMe);
router.post('/register', authenticate, authorizeAdmin, register);
router.get('/users', authenticate, authorizeAdmin, getUsers);
router.put('/users/:id', authenticate, authorizeAdmin, updateUser);
router.delete('/users/:id', authenticate, authorizeAdmin, deleteUser);

module.exports = router;
