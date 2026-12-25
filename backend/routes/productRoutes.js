const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/productController');
const { authenticate, authorizeAdmin } = require('../middleware/auth');

router.get('/', authenticate, ctrl.getAll);
router.get('/low-stock', authenticate, ctrl.getLowStock);
router.get('/:id', authenticate, ctrl.getById);
router.post('/', authenticate, authorizeAdmin, ctrl.create);
router.put('/:id', authenticate, authorizeAdmin, ctrl.update);
router.delete('/:id', authenticate, authorizeAdmin, ctrl.remove);

module.exports = router;
