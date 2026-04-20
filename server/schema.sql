-- 1. Cities/Locations
CREATE TABLE IF NOT EXISTS cities (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    state VARCHAR(100),
    country VARCHAR(100)
);

-- 2. Services
CREATE TABLE IF NOT EXISTS services (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    price NUMERIC(15, 2) NOT NULL,
    city VARCHAR(100) REFERENCES cities(name) ON DELETE CASCADE
);

-- 3. Technicians (Users with 'tech' role)
CREATE TABLE IF NOT EXISTS technicians (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(100) UNIQUE,
    password VARCHAR(255),
    phone VARCHAR(20),
    address TEXT,
    city VARCHAR(100),
    service_areas TEXT,
    avatar TEXT,
    description TEXT
);

-- 4. Ad Campaigns
CREATE TABLE IF NOT EXISTS campaigns (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    type VARCHAR(50),
    spent NUMERIC(15, 2) DEFAULT 0,
    daily NUMERIC(15, 2) DEFAULT 0,
    start_date DATE,
    end_date DATE,
    city VARCHAR(100)
);

-- 5. Appointments
CREATE TABLE IF NOT EXISTS appointments (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    number VARCHAR(20),
    vehicle VARCHAR(100),
    address TEXT,
    city VARCHAR(100),
    notes TEXT,
    service_id INTEGER REFERENCES services(id), -- Legacy support
    service_ids INTEGER[], -- Array for multiple services
    customer_invoiced BOOLEAN DEFAULT FALSE, -- Prevent double invoicing
    tech_id INTEGER REFERENCES technicians(id),
    tech VARCHAR(100), -- Legacy name support
    status VARCHAR(50) DEFAULT 'Booked',
    date DATE,
    time TIME,
    price NUMERIC(15, 2),
    cut_percent NUMERIC(5, 2),
    cut_status VARCHAR(20) DEFAULT 'Pending',
    campaign_id INTEGER REFERENCES campaigns(id)
);

-- 6. Invoices
CREATE TABLE IF NOT EXISTS invoices (
    id SERIAL PRIMARY KEY,
    tech_id INTEGER REFERENCES technicians(id),
    type VARCHAR(20) DEFAULT 'tech_payout', -- 'tech_payout' or 'customer'
    date DATE DEFAULT CURRENT_DATE,
    status VARCHAR(20) DEFAULT 'Unpaid',
    total_amount NUMERIC(15, 2),
    appointment_ids INTEGER[] -- Array of linked appointment IDs
);-- Update Appointments for multiple services and customer invoicing tracking

CREATE TABLE IF NOT EXISTS invoice_appointments (
    invoice_id INTEGER REFERENCES invoices(id) ON DELETE CASCADE,
    appointment_id INTEGER REFERENCES appointments(id) ON DELETE CASCADE,
    PRIMARY KEY (invoice_id, appointment_id)
);

ALTER TABLE appointments ADD COLUMN IF NOT EXISTS service_ids INTEGER[];
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS customer_invoiced BOOLEAN DEFAULT FALSE;

-- Update Invoices to distinguish between technician payouts and customer invoices
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS type VARCHAR(20) DEFAULT 'tech_payout';


-- 7. Accounting: Withdrawals, Salaries, Receipts
CREATE TABLE IF NOT EXISTS withdrawals (id SERIAL PRIMARY KEY, description TEXT, amount NUMERIC(15, 2), date DATE, admin_name VARCHAR(100), city VARCHAR(100));
CREATE TABLE IF NOT EXISTS salary_payments (id SERIAL PRIMARY KEY, employee_name VARCHAR(100), amount NUMERIC(15, 2), date DATE, status VARCHAR(20), city VARCHAR(100));
CREATE TABLE IF NOT EXISTS bank_receipts (id SERIAL PRIMARY KEY, date DATE, amount NUMERIC(15, 2), type VARCHAR(20), invoice_id INTEGER REFERENCES invoices(id), notes TEXT, city VARCHAR(100));

-- 8. Accounts (Internal Bookkeeping)
CREATE TABLE IF NOT EXISTS accounts (id SERIAL PRIMARY KEY, name VARCHAR(100) UNIQUE, type VARCHAR(50), balance NUMERIC(15, 2) DEFAULT 0);