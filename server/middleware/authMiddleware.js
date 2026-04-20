module.exports = (req, res, next) => {
  console.log("Auth middleware running");
  next();
};
router.post("/", authMiddleware, addService);