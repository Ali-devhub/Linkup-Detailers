const AccountingService = require('../accountingService');

const AccountingController = {
  async getAccounts(req, res) {
    try {
      const accounts = await AccountingService.getAccounts();
      res.json(accounts);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  },

  async createAccount(req, res) {
    try {
      const { name, type } = req.body;
      const account = await AccountingService.createAccount(name, type);
      res.status(201).json(account);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  },

  async getTransactions(req, res) {
    try {
      const transactions = await AccountingService.getTransactions();
      res.json(transactions);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  },

  async addTransaction(req, res) {
    try {
      const { accountId, amount, type, description, category } = req.body;
      const transaction = await AccountingService.addTransaction(
        accountId, amount, type, description, category
      );
      res.status(201).json(transaction);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  },

  async getAccountingOverview(req, res) {
    try {
      const { month, city } = req.query;
      const [withdrawals, salaries, receipts, transactions] = await Promise.all([
        AccountingService.getWithdrawals(month, city),
        AccountingService.getSalaries(month, city),
        AccountingService.getBankReceipts(month, city),
        AccountingService.getTransactions()
      ]);
      res.json({ withdrawals, salaries, receipts, transactions });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  },

  async addWithdrawal(req, res) {
    try {
      const { desc, amount, date, adminName, city } = req.body;
      const record = await AccountingService.addWithdrawal(
        desc, amount, date, adminName, city
      );
      res.status(201).json(record);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  },

  async seed(req, res) {
    try {
      await AccountingService.seedInitialData();
      res.json({ message: "Database seeded with default accounts" });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }
};

module.exports = AccountingController;