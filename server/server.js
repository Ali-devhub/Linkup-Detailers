const express = require("express");
const cors = require("cors");
const path = require("path");
require("dotenv").config();

console.log('SUPABASE_URL:', process.env.SUPABASE_URL);
console.log('SUPABASE_KEY:', process.env.SUPABASE_SERVICE_ROLE_KEY ? 'loaded' : 'MISSING');

const app = express();

app.use(cors({
  origin: ['http://localhost:5173', 'http://localhost:3000'],
  credentials: true
}));
app.use(express.json());

/* ---------- API ROUTES ---------- */
const serviceRoutes = require("./routes/serviceRoutes");
app.use("/api/services", serviceRoutes);

const appointmentRoutes = require("./routes/appointmentRoutes");
app.use("/api/appointments", appointmentRoutes);

const campaignRoutes = require("./routes/campaignRoutes");
app.use("/api/campaigns", campaignRoutes);

const technicianRoutes = require("./routes/technicianRoutes");
app.use("/api/technicians", technicianRoutes);

const userRoutes = require("./routes/userRoutes");
app.use("/api/users", userRoutes);

const authRoutes = require("./routes/authRoutes");
app.use("/api/auth", authRoutes);

const notificationRoutes = require("./routes/notificationRoutes");
app.use("/api/notifications", notificationRoutes);

const invoiceRoutes = require("./routes/invoiceRoutes");
app.use("/api/invoices", invoiceRoutes);

const employeeRoutes = require("./routes/employeeRoutes");
app.use("/api/employees", employeeRoutes);

const cityRoutes = require("./routes/cityRoutes");
app.use("/api/cities", cityRoutes);

const accountingRoutes = require("./routes/accountingRoutes");
app.use("/api/accounting", accountingRoutes);

const salaryRoutes = require("./routes/salaryRoutes");
app.use("/api/salaries", salaryRoutes);

app.use('/api/settlements', require('./routes/settlementRoutes'))
const settlementCategoryRoutes = require('./routes/settlementCategoryRoutes')
app.use('/api/settlement-categories', settlementCategoryRoutes)

/* ---------- FRONTEND (production only) ---------- */
if (process.env.NODE_ENV === "production") {
  const clientBuildPath = path.join(__dirname, "../client/dist");
  app.use(express.static(clientBuildPath));
  app.get(/.*/, (req, res) => {
    res.sendFile(path.join(clientBuildPath, "index.html"));
  });
}

/* ---------- SERVER ---------- */
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});