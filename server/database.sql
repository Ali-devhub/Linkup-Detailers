-- Run this in your PostgreSQL database to create the employees table
-- If the table already exists, you may need to run: ALTER TABLE employees ADD COLUMN password VARCHAR(255);

CREATE TABLE IF NOT EXISTS employees (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    password VARCHAR(255),
    salary NUMERIC(10, 2) DEFAULT 0,
    custom_note TEXT,
    city VARCHAR(255) DEFAULT 'all',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
