const Router = require('koa-router');
const config = require("../config/config");
const axios = require('axios');
const router = new Router();

router.get("/", async (ctx) =>{
  ctx.status = 200;
  ctx.body = {message: "Bienvenido ESTAS EN LA API WORKERS"};
});

// RUTA DE PRUEBA----------------------------------------------------------------------------------
router.get("/testingprincipalapp", async (ctx) =>{
  try {
    const res = await axios.get(`${config.api_principal.url}`);
    ctx.status = res.status;
    ctx.body = {message: res.data};
  } catch (error) {
    ctx.status = 400;
    ctx.body = { error: error.message };
  }
});
// RUTA DE PRUEBA----------------------------------------------------------------------------------

router.get("/heartbeat", async (ctx) =>{
  ctx.status = 200;
  ctx.body = {status: "ok", service: "JobMaster"};
});

router.post("/job", async (ctx) =>{
  const { propertyId, userId, purchaseRequestId } = ctx.request.body;
  const job = await ctx.queue.add({ propertyId, userId, purchaseRequestId });
  ctx.status = 201;
  ctx.body = { jobId: job.id };
});

router.get("/job/:id", async (ctx) =>{
  const jobId = ctx.params.id;
  const job = await ctx.queue.getJob(jobId);
  if (!job) {
    ctx.status = 404;
    ctx.body = { error: "Job not found" };
    return;
  }
  const state = await job.getState();
  const result = job.returnvalue;
  ctx.status = 200;
  ctx.body = { id: job.id, state, result };
    
});

module.exports = router;