const router = require('express').Router();

router.get('/health', (req, res) => res.json({ success: true, message: 'Ghorbari API is running' }));
router.use('/auth', require('./auth.routes'));

// Next modules plug in here, one line each:
// router.use('/properties', require('./property.routes'));
// router.use('/documents', require('./document.routes'));
// router.use('/admin', require('./admin.routes'));

module.exports = router;
