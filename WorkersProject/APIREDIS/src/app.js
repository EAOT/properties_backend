const Koa = require('koa');
const KoaLogger = require('koa-logger');
const { koaBody } = require('koa-body');
const cors = require('@koa/cors');
const router = require('./routes.js');
const queue = require('./queue.js');

const app = new Koa();
app.context.queue = queue;
app.use(cors());
app.use(KoaLogger());
app.use(koaBody());
app.use(router.routes());
app.use(router.allowedMethods());
module.exports = app;