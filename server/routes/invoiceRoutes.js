const express = require("express");
const router = express.Router();

const {
  getInvoices,
  getInvoiceById,
  createInvoice,
  updateInvoice,
  toggleInvoiceStatus,
  deleteInvoice,
  deleteInvoiceCascade
} = require("../controllers/invoiceController");

router.get("/", getInvoices);
router.get("/:id", getInvoiceById);
router.post("/", createInvoice);
router.put("/:id", updateInvoice);
router.patch("/:id/status", toggleInvoiceStatus);
router.delete("/:id", deleteInvoice);
router.delete("/:id/cascade", deleteInvoiceCascade);

module.exports = router;