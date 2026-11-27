const Router = require('koa-router');
const logs_router = require("./routes/logs_routes");
const properties_router = require("./routes/properties_routes");
const purchase_request_router = require("./routes/purchaserequest_routes");
const user_router = require("./routes/user_routes");
const webpay_router = require("./routes/webpay_routes");
const receipt_router = require("./routes/receipt_routes");
const recommendations_router = require("./routes/recommendations_routes");
const heartbeat_router = require("./routes/heartbeat_routes");
const auctions_router = require("./routes/auctions_routes");
const auctions_internal_router = require("./routes/auctions_internal_routes");
const admin_properties_router = require("./routes/admin_properties_routes");
const admin_auctions_router = require("./routes/admin_auctions_routes");

const config_vars = require('./config/config')[process.env.NODE_ENV];
const axios = require('axios');

const router = new Router();


router.get("/", async (ctx) =>{
  ctx.status = 200;
  ctx.body = {message: "Bienvenido estas en la API CENTRAL"};
});

// RUTA DE PRUEBA----------------------------------------------------------------------------------
router.get("/testworkers", async (ctx) =>{
  try {
    const res = await axios.get(`${config_vars.api_workers}/heartbeat`);
    ctx.status = res.status;
    ctx.body = {message: res.data};
  } catch (error) {
    ctx.status = 400;
    ctx.body = { error: error.message };
  }
    
});
// RUTA DE PRUEBA----------------------------------------------------------------------------------



router.use("/logs", logs_router.routes());
router.use("/properties", properties_router.routes());
router.use("/purchaserequest", purchase_request_router.routes());
router.use("/users", user_router.routes());
router.use("/webpay", webpay_router.routes());
router.use("/receipts", receipt_router.routes());
router.use("/recommendations", recommendations_router.routes());
router.use("/heartbeat", heartbeat_router.routes());
router.use("/auctions", auctions_router.routes());
router.use("/auctions/internal", auctions_internal_router.routes());
router.use("/admin/properties", admin_properties_router.routes());
router.use("/admin/auctions", admin_auctions_router.routes());

module.exports = router;