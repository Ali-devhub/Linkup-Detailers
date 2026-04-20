const express = require('express')
const router = express.Router()
const { getSettlements, createSettlement, deleteSettlement } = require('../controllers/settlementController')

router.get('/', getSettlements)
router.post('/', createSettlement)
router.delete('/:id', deleteSettlement)

module.exports = router