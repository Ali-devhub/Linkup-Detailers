const pool = require('./db');

const AccountingService = {
    // Get all accounts
    async getAccounts() {
        const res = await pool.query('SELECT * FROM accounts ORDER BY name ASC');
        return res.rows;
    },

    // Add a new transaction
    async addTransaction(accountId, amount, type, description, category) {
        const client = await pool.connect();
        try {
            await client.query('BEGIN');
            
            // Insert the transaction
            const insertQuery = `
                INSERT INTO transactions (account_id, amount, type, description, category)
                VALUES ($1, $2, $3, $4, $5) RETURNING *`;
            const res = await client.query(insertQuery, [accountId, amount, type, description, category]);

            // Update account balance (simplified logic)
            const adjustment = type === 'credit' ? amount : -amount;
            await client.query('UPDATE accounts SET balance = balance + $1 WHERE id = $2', [adjustment, accountId]);

            await client.query('COMMIT');
            return res.rows[0];
        } catch (e) {
            await client.query('ROLLBACK');
            throw e;
        } finally {
            client.release();
        }
    },

    async getTransactions() {
        const res = await pool.query('SELECT t.*, a.name as account_name FROM transactions t JOIN accounts a ON t.account_id = a.id ORDER BY transaction_date DESC');
        return res.rows;
    },

    // --- Specialized Accounting Modules ---

    async getWithdrawals(month, city) {
        let query = 'SELECT * FROM withdrawals WHERE 1=1';
        const params = [];
        if (month && month !== 'all') {
            query += ` AND TO_CHAR(date, 'YYYY-MM') = $${params.length + 1}`;
            params.push(month);
        }
        const res = await pool.query(query + ' ORDER BY date DESC', params);
        return res.rows;
    },

  async addWithdrawal(desc, amount, date, adminName, city) {
  const { data, error } = await supabase
    .from("withdrawals")
    .insert([{ description: desc, amount, date, admin_name: adminName, city }])
    .select()
    .single()
  if (error) throw error
  return data
},

    async getSalaries(month, city) {
        let query = 'SELECT * FROM salary_payments WHERE 1=1';
        const params = [];
        if (month && month !== 'all') {
            query += ` AND TO_CHAR(date, 'YYYY-MM') = $${params.length + 1}`;
            params.push(month);
        }
        if (city && city !== 'all') {
            query += ` AND city = $${params.length + 1}`;
            params.push(city);
        }
        const res = await pool.query(query + ' ORDER BY employee_name ASC', params);
        return res.rows;
    },

    async getBankReceipts(month, city) {
        let query = 'SELECT * FROM bank_receipts WHERE 1=1';
        const params = [];
        if (month && month !== 'all') {
            query += ` AND TO_CHAR(date, 'YYYY-MM') = $${params.length + 1}`;
            params.push(month);
        }
        const res = await pool.query(query + ' ORDER BY date DESC', params);
        return res.rows;
    },

    async addSalary(name, amount, date, city) {
        const res = await pool.query(
            'INSERT INTO salary_payments (employee_name, amount, date, status, city) VALUES ($1, $2, $3, $4, $5) RETURNING *',
            [name, amount, date, 'Unpaid', city]
        );
        return res.rows[0];
    },

    async createAccount(name, type) {
        const res = await pool.query(
            'INSERT INTO accounts (name, type) VALUES ($1, $2) RETURNING *',
            [name, type]
        );
        return res.rows[0];
    },

    async seedInitialData() {
        const initialAccounts = [
            ['Bank Account', 'Asset'],
            ['Cash', 'Asset'],
            ['Equity', 'Equity'],
            ['Revenue', 'Revenue'],
            ['Expense', 'Expense']
        ];
        for (const [name, type] of initialAccounts) {
            await pool.query('INSERT INTO accounts (name, type) VALUES ($1, $2) ON CONFLICT (name) DO NOTHING', [name, type]);
        }
    }
};

module.exports = AccountingService;
