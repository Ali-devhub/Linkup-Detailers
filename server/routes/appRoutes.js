const express = require('express');
const router = express.Router();
const AppService = require('./appService');

const handle = (fn) => (req, res) => fn(req, res).catch(err => res.status(500).json({ error: err.message }));

router.get('/cities', handle(async (req, res) => res.json(await AppService.getCities())));
router.post('/cities', handle(async (req, res) => res.status(201).json(await AppService.createCity(req.body))));

router.get('/technicians', handle(async (req, res) => res.json(await AppService.getTechnicians())));
router.post('/technicians', handle(async (req, res) => res.status(201).json(await AppService.createTechnician(req.body))));

router.get('/services', handle(async (req, res) => res.json(await AppService.getServices())));
router.post('/services', handle(async (req, res) => res.status(201).json(await AppService.createService(req.body))));

router.get('/appointments', handle(async (req, res) => res.json(await AppService.getAppointments())));
router.post('/appointments', handle(async (req, res) => res.status(201).json(await AppService.createAppointment(req.body))));

router.get('/campaigns', handle(async (req, res) => res.json(await AppService.getCampaigns())));
router.post('/campaigns', handle(async (req, res) => res.status(201).json(await AppService.createCampaign(req.body))));

router.get('/invoices', handle(async (req, res) => res.json(await AppService.getInvoices())));
router.post('/invoices', handle(async (req, res) => res.status(201).json(await AppService.createInvoice(req.body))));

router.get('/salaries', handle(async (req, res) => res.json(await AppService.getSalaries())));
router.post('/salaries', handle(async (req, res) => res.status(201).json(await AppService.createSalary(req.body))));
router.patch('/salaries/:id', handle(async (req, res) => res.json(await AppService.updateSalary(req.params.id, req.body))));
router.delete('/salaries/:id', handle(async (req, res) => {
    await AppService.deleteSalary(req.params.id);
    res.status(204).end();
}));

module.exports = router;