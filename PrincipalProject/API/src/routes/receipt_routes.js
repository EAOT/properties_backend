const Router = require('koa-router');
const axios = require('axios');
const UFService = require('../services/uf_service');

const router = new Router();
const SERVICE_URL = process.env.RECEIPT_SERVICE_URL;

// POST /receipts/generate 
router.post('/', async (ctx) => {
  const { request_id } = ctx.request.body || {};
  if (!request_id) ctx.throw(400, 'request_id is required');
  if (!SERVICE_URL) ctx.throw(500, 'RECEIPT_SERVICE_URL not configured');

  const pr = await ctx.orm.PurchasingRequest.findByPk(request_id, {
    include: [
      { model: ctx.orm.Propertie},
      { model: ctx.orm.User },
    ],
  });
  if (!pr) ctx.throw(404, 'Purchase request not found');

  let visitPriceInCLP;
  
  if (pr.Propertie.currency === 'UF') {
    const priceInCLP = await UFService.convertUFToCLP(pr.Propertie.price);
    visitPriceInCLP = UFService.calculateVisitPrice(priceInCLP, 'CLP');
  } else if (pr.Propertie.currency === '$') {
    visitPriceInCLP = UFService.calculateVisitPrice(pr.Propertie.price, 'CLP');
  } else {
    visitPriceInCLP = pr.Propertie.price;
  }

  const payload = {
    group_id: String(process.env.GROUP_ID || '16'),
    user: {
      id: pr.UserId || null,
      name: pr.User?.name || null,
      email: pr.User?.email || null,
    },
    purchase: {
      request_id,
      status: pr.status || 'OK',
      amount: visitPriceInCLP || pr.Propertie?.price || null,
      currency: 'CLP',
      created_at: new Date(pr.createdAt || pr.timestamp || Date.now()).toISOString(),
    },
    property: {
      id: pr.PropertieId || null,
      name: pr.Propertie?.name || null,
      location: pr.Propertie?.location || null,
      url: pr.Propertie?.url || null,
    },
  };

  try {
    const { data } = await axios.post(SERVICE_URL, payload, { timeout: 10000 });
    const receipt_url = data?.receipt_url;
    if (!receipt_url) ctx.throw(502, 'Receipt service did not return a URL');

    // No guardamos en BD: devolvemos directo al front
    ctx.status = 200;
    ctx.body = { receipt_url };
  } catch (err) {
    console.error('Receipt generation error:', err?.response?.data || err.message);
    ctx.throw(502, 'Failed to generate receipt');
  }
});


module.exports = router;
