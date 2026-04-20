const express = require('express');
const router = express.Router();
const AccountingController = require('../controllers/accountingController');

router.get('/accounts', AccountingController.getAccounts);
router.post('/accounts', AccountingController.createAccount);
router.get('/transactions', AccountingController.getTransactions);
router.post('/transactions', AccountingController.addTransaction);
router.post('/seed', AccountingController.seed);
router.get('/overview', AccountingController.getAccountingOverview);
router.post('/withdrawals', AccountingController.addWithdrawal);

module.exports = router;