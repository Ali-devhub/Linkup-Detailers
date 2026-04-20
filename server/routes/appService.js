const pool = require('../db');

const AppService = {
    // Cities
    async getCities() {
        const res = await pool.query('SELECT * FROM cities ORDER BY name ASC');
        return res.rows;
    },
    async createCity(data) {
        const res = await pool.query('INSERT INTO cities (name, state, country) VALUES ($1, $2, $3) RETURNING *', [data.name, data.state, data.country]);
        return res.rows[0];
    },
    async updateCity(id, data) {
        const client = await pool.connect();
        try {
            await client.query('BEGIN');
            // Get old name first to update related tables
            const oldCityRes = await client.query('SELECT name FROM cities WHERE id = $1', [id]);
            const oldName = oldCityRes.rows[0]?.name;
            
            const res = await client.query(
                'UPDATE cities SET name = $1, state = $2, country = $3 WHERE id = $4 RETURNING *',
                [data.name, data.state, data.country, id]
            );

            if (oldName && oldName !== data.name) {
                // Cascade name change to all related tables
                await client.query('UPDATE appointments SET city = $1 WHERE city = $2', [data.name, oldName]);
                await client.query('UPDATE technicians SET city = $1 WHERE city = $2', [data.name, oldName]);
                await client.query('UPDATE services SET city = $1 WHERE city = $2', [data.name, oldName]);
                await client.query('UPDATE campaigns SET city = $1 WHERE city = $2', [data.name, oldName]);
                await client.query('UPDATE salary_payments SET city = $1 WHERE city = $2', [data.name, oldName]);
            }

            await client.query('COMMIT');
            return res.rows[0];
        } catch (e) {
            await client.query('ROLLBACK');
            throw e;
        } finally { client.release(); }
    },

    // Technicians
    async getTechnicians() {
        const res = await pool.query('SELECT * FROM technicians ORDER BY name ASC');
        return res.rows;
    },
    async createTechnician(data) {
        const res = await pool.query(
            'INSERT INTO technicians (name, email, password, phone, address, city, service_areas, avatar, description) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING *',
            [data.name, data.email, data.password, data.phone, data.address, data.city, data.serviceAreas, data.avatar, data.description]
        );
        return res.rows[0];
    },
    async updateTechnician(id, data) {
        const client = await pool.connect();
        try {
            await client.query('BEGIN');
            const res = await client.query(
                'UPDATE technicians SET name = $1, email = $2, phone = $3, address = $4, city = $5, service_areas = $6, avatar = $7, description = $8 WHERE id = $9 RETURNING *',
                [data.name, data.email, data.phone, data.address, data.city, data.serviceAreas, data.avatar, data.description, id]
            );
            // Sync name in appointments
            await client.query('UPDATE appointments SET tech = $1 WHERE tech_id = $2', [data.name, id]);
            
            await client.query('COMMIT');
            return res.rows[0];
        } catch (e) {
            await client.query('ROLLBACK');
            throw e;
        } finally { client.release(); }
    },

    // Services
    async getServices() {
        const res = await pool.query('SELECT * FROM services ORDER BY name ASC');
        return res.rows;
    },
    async createService(data) {
        const res = await pool.query('INSERT INTO services (name, description, price, city) VALUES ($1, $2, $3, $4) RETURNING *', [data.name, data.description, data.price, data.city]);
        return res.rows[0];
    },

    // Appointments
    async getAppointments() {
        const res = await pool.query('SELECT * FROM appointments ORDER BY date DESC, time DESC');
        return res.rows;
    },
    async createAppointment(data) {
        const res = await pool.query(
            `INSERT INTO appointments (name, number, vehicle, address, city, notes, service_id, service_ids, tech_id, tech, status, date, time, price, cut_percent, cut_status, campaign_id) 
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17) RETURNING *`,
            [data.name, data.number, data.vehicle, data.address, data.city, data.notes, data.service_id, data.service_ids, data.tech_id, data.tech, data.status, data.date, data.time, data.price, data.cut_percent, data.cut_status, data.campaign_id]
        );
        return res.rows[0];
    },

    // Campaigns
    async getCampaigns() {
        const res = await pool.query('SELECT * FROM campaigns ORDER BY start_date DESC');
        return res.rows;
    },
    async createCampaign(data) {
        const res = await pool.query(
            'INSERT INTO campaigns (name, type, spent, daily, start_date, end_date, city) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *',
            [data.name, data.type, data.spent, data.daily, data.start_date, data.end_date, data.city]
        );
        return res.rows[0];
    },

    // Invoices
    async getInvoices() {
        const res = await pool.query('SELECT * FROM invoices ORDER BY date DESC');
        return res.rows;
    },
    async createInvoice(data) {
        const res = await pool.query(
            'INSERT INTO invoices (tech_id, type, date, status, total_amount, appointment_ids) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *',
            [data.tech_id, data.type || 'tech_payout', data.date, data.status, data.total_amount, data.appointment_ids]
        );

        // If it's a customer invoice, mark the appointments as customer_invoiced
        if (data.type === 'customer') {
            await pool.query(
                'UPDATE appointments SET customer_invoiced = TRUE WHERE id = ANY($1)',
                [data.appointment_ids]
            );
        }

        return res.rows[0];
    },

    // Salaries
    async getSalaries() {
        const res = await pool.query('SELECT * FROM salary_payments ORDER BY date DESC');
        return res.rows;
    },
    async createSalary(data) {
        const res = await pool.query(
            'INSERT INTO salary_payments (employee_name, amount, date, status, city) VALUES ($1, $2, $3, $4, $5) RETURNING *',
            [data.employee_name, data.amount, data.date, data.status, data.city]
        );
        return res.rows[0];
    },
    async updateEmployee(id, data) {
        const client = await pool.connect();
        try {
            await client.query('BEGIN');
            const oldEmp = await client.query('SELECT name FROM employees WHERE id = $1', [id]);
            const res = await client.query('UPDATE employees SET name=$1, email=$2, salary=$3, city=$4 WHERE id=$5 RETURNING *', [data.name, data.email, data.salary, data.city, id]);
            if (oldEmp.rows[0]) await client.query('UPDATE salary_payments SET employee_name = $1 WHERE employee_name = $2', [data.name, oldEmp.rows[0].name]);
            await client.query('COMMIT');
            return res.rows[0];
        } catch (e) { await client.query('ROLLBACK'); throw e; }
        finally { client.release(); }
    },
    async updateSalary(id, data) {
        const res = await pool.query('UPDATE salary_payments SET status = $1 WHERE id = $2 RETURNING *', [data.status, id]);
        return res.rows[0];
    },
    async deleteSalary(id) {
        await pool.query('DELETE FROM salary_payments WHERE id = $1', [id]);
        return true;
    }
};

module.exports = AppService;