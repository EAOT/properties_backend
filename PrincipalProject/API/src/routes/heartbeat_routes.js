const Router = require('koa-router');
const job = require('../services/jobmaster_service');

const router = new Router();

// GET /heartbeat
router.get('/', async (ctx) => {
  const result = await job.checkHeartbeat();
  if (result.success) {
    ctx.status = 200;
    ctx.body = { status: result.status };
  } else {
    ctx.status = 500;
    ctx.body = { error: result.error };
  }
});

module.exports = router;