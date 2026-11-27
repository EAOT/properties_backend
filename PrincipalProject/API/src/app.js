const Koa = require('koa');
const KoaLogger = require('koa-logger');
const { koaBody } = require('koa-body');
const cors = require('@koa/cors');
const router = require('./routes.js');
const orm = require('./models');
const authMiddleware = require('./middleware/auth');


const app = new Koa();
app.context.orm = orm;
app.use(cors());

//filtrar 404 del endpoint /purchaserequest para evitar el spam de los otros grupos
app.use(async (ctx, next) => {
  const start = Date.now();
  await next();
  const ms = Date.now() - start;
  
  //no loguear 404 de PATCH /purchaserequest
  if (ctx.method === 'PATCH' && ctx.url === '/purchaserequest' && ctx.status === 404) {
    return;
  }
  
  console.log(`  ${ctx.method === 'GET' ? '<--' : '-->'} ${ctx.method} ${ctx.url} ${ctx.status} ${ms}ms ${ctx.length || 0}b`);
});

app.use(koaBody({multipart: true, urlencoded: true, json: true, formidable: { multiples: true },}));

//app.use(authMiddleware); // comentar para producción

app.use(router.routes());
module.exports = app;