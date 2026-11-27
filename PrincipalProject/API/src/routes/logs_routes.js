const Router = require('koa-router');
const { where, Op, fn, col } = require('sequelize');
const router = new Router();


//Logs Endpoints
router.get("/", async (ctx) =>{
  try {
    const logs = await ctx.orm.EventLog.findAll();
    ctx.body = logs;
    ctx.status = 200;
        
  } catch (error) {
    ctx.status = 400;
    ctx.body = { error: error.message };
  }
    
});
router.get("/:id", async (ctx) =>{
  try {
    const log = await ctx.orm.EventLog.findByPk(ctx.params.id);
    ctx.body = log;
    ctx.status = 200;
  } catch (error) {
    ctx.status = 400;
    ctx.body = { error: error.message };
  }
    
});

module.exports = router;