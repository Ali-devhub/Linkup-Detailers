const express = require('express');
const cors = require('cors');
const accountingRoutes = require('./routes/accountingRoutes');
const appRoutes = require('./routes/appRoutes');
const authRoutes = require('./routes/authRoutes');
const employeeRoutes = require('./routes/employeeRoutes');
const userRoutes = require('./routes/userRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5000; // Change to 5000 to match app.js

app.use(cors());
app.use(express.json());

// API Routes
app.use('/api/accounting', accountingRoutes); // Add 'accounting' prefix
app.use('/api', appRoutes); // Handles /api/cities, /api/technicians, etc.
app.use('/api/auth', authRoutes);
app.use('/api/employees', employeeRoutes);
app.use('/api/users', userRoutes);
app.use('/api/notifications', notificationRoutes);

// 404 Handler for API routes (Must be BEFORE general error handler)
app.use('/api', (req, res) => {
  res.status(404).json({
    error: true,
    message: `API Route ${req.originalUrl} not found`,
  });
});

// Global Error Handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(err.status || 500).json({
    error: true,
    message: err.message || 'Internal Server Error',
  });
});

app.listen(PORT, () => {
    console.log(`Accounting Server running on http://localhost:${PORT}`);
});
