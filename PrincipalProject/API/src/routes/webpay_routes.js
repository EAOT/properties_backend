const Router = require('koa-router');
const { v4: uuidv4 } = require('uuid');
const { publish } = require('../services/publish_service');
const {
  WebpayPlus,
  Options,
  IntegrationApiKeys,
  IntegrationCommerceCodes,
  Environment,
} = require('transbank-sdk');
const NewRelicTraceService = require('../services/newrelic_trace_service');

const router = new Router();

const axios = require('axios');
const LAMBDA_ENDPOINT = process.env.RECEIPT_SERVICE_URL;
const JobMasterService = require('../services/jobmaster_service');
const { notifyPurchaseUpdate } = require('../services/websocket_service');

// -------- Helpers --------
const TBK_ENV = (process.env.TBK_ENV || 'integration').toLowerCase() === 'integration'
  ? Environment.Integration
  : Environment.Production;

function tbkOptions() {
  return new Options(
    IntegrationCommerceCodes.WEBPAY_PLUS,
    IntegrationApiKeys.WEBPAY,
    TBK_ENV
  );
}

const returnUrl = process.env.WEBPAY_RETURN_URL;
const TOPIC_REQ = process.env.BROKER_TOPIC_REQUEST;
const TOPIC_VAL = process.env.BROKER_TOPIC_VALIDATION;

const { sendPaymentConfirmationEmail } = require('../services/email_service');

const buyOrderToRequestId = new Map();

function genBuyOrder() {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

router.post('/create', async (ctx) => {
  // TRAZA FUNCIONAL 1: Inicio del flujo de compra
  const flowStartTime = Date.now();
  
  try {
    const {
      amount,
      group_id = "16",
      origin = 0,
      buy_order,
      session_id,
      property_id,
      propertyId,
    } = ctx.request.body || {};

    const amt = Number.isFinite(Number(amount)) ? Math.trunc(Number(amount)) : NaN;
    if (!amt) ctx.throw(400, 'amount es requerido');
    if (!Number.isInteger(amt)) ctx.throw(400, 'amount debe ser entero');

    const requestId = uuidv4();

    const buyOrder = (buy_order && String(buy_order).slice(0, 26)) || genBuyOrder();
    buyOrderToRequestId.set(buyOrder, requestId);

    const sessionId = session_id || uuidv4();

    const propId = property_id || propertyId;
    if (!propId) ctx.throw(400, 'property_id es requerido');

    const property = await ctx.orm.Propertie.findByPk(propId);
    if (!property){

      ctx.throw(404, 'Propiedad no encontrada');
    }

    if (!Number.isInteger(property.visits) || property.visits <= 0) {
      ctx.status = 400;
      ctx.body = { error: 'No visits available for this property' };
      return;
    }

    //Usuario: MIS VISITAS
    let userId = ctx.state?.user?.id || null;
    let isAdmin = false;
    if (!userId) {
      const sub = ctx.get('x-user-sub');
      if (sub) {
        const user = await ctx.orm.User.findOne({ where: { externId: sub } });
        if (user) {
          userId = user.id;
          isAdmin = user.isAdmin || false;
        }
      }
    } else {
      const user = await ctx.orm.User.findByPk(userId);
      if (user) isAdmin = user.isAdmin || false;
    }

    // Registrar inicio de flujo en New Relic
    NewRelicTraceService.recordCustomEvent('PurchaseFlowInitiated', {
      requestId: requestId,
      propertyId: propId,
      userId: userId || 'anonymous',
      amount: amt,
      operation: 'BUY',
      timestamp: new Date().toISOString()
    });

    NewRelicTraceService.addCustomAttributes({
      'purchase.requestId': requestId,
      'purchase.propertyId': propId,
      'purchase.amount': amt,
      'purchase.userId': userId || 'anonymous',
      'purchase.phase': 'creation'
    });

    await ctx.orm.PurchasingRequest.create({
      id: requestId,
      group_id: group_id,
      timestamp: new Date().toISOString(),
      url: property.url,
      origin: origin,
      operation: 'BUY',
      status: 'PENDING',
      attempts: 0,
      reason: null,
      UserId: userId,
      PropertyId: property.id
    });

    // Transaccion en Webpay con segmento personalizado
    const createResp = await NewRelicTraceService.createSegment('Webpay/CreateTransaction', true, async () => {
      const tx = new WebpayPlus.Transaction(tbkOptions());
      return await tx.create(buyOrder, sessionId, amt, returnUrl);
    });

    publish(TOPIC_REQ, {
      request_id: requestId, 
      deposit_token: createResp.token,
      group_id,
      timestamp: new Date().toISOString(),
      url: property.url,
      origin,
      operation: 'BUY',
    });

    // Registrar duración de creación
    const creationDuration = Date.now() - flowStartTime;
    NewRelicTraceService.recordMetric('Custom/Purchase/CreationTime', creationDuration);

    ctx.status = 200;
    ctx.body = { token: createResp.token, url: createResp.url };
  } catch (error) {
    console.error('Error en /webpay/create:', error);
    
    // Registrar error en New Relic
    NewRelicTraceService.recordCustomEvent('PurchaseFlowError', {
      phase: 'creation',
      error: error.message,
      timestamp: new Date().toISOString()
    });
    
    ctx.status = 500;
    ctx.body = { error: error.message || 'Error interno del servidor' };
  }
});


router.all('/return', async (ctx) => {
  // TRAZA FUNCIONAL 1: Confirmación del flujo de compra
  const returnStartTime = Date.now();
  
  const token_ws = ctx.request.body?.token_ws || ctx.query?.token_ws;
  const front = process.env.FRONT_URL || 'http://localhost:5173';

  if (!token_ws) {
    NewRelicTraceService.recordCustomEvent('PurchaseFlowAborted', {
      reason: 'USER_ABORTED',
      timestamp: new Date().toISOString()
    });
    
    publish(TOPIC_VAL, { 
      request_id: null,
      group_id: "16",
      timestamp: new Date().toISOString(),
      status: 'REJECTED',
      reason: 'USER_ABORTED',
    });
    ctx.status = 303;
    ctx.redirect(`${front}#/payments/result?status=aborted`);
    return;
  }

  // Validar pago con Webpay en segmento personalizado
  const resp = await NewRelicTraceService.tracePaymentValidation(async () => {
    const tx = new WebpayPlus.Transaction(tbkOptions());
    return await tx.commit(token_ws);
  });
  
  const approved = resp.response_code === 0;

  let purchaseRequest = null;

  const requestId = buyOrderToRequestId.get(resp.buy_order);

  // Registrar validación en New Relic
  NewRelicTraceService.addCustomAttributes({
    'purchase.requestId': requestId,
    'purchase.approved': approved,
    'purchase.responseCode': resp.response_code,
    'purchase.amount': resp.amount,
    'purchase.phase': 'validation'
  });

  NewRelicTraceService.recordCustomEvent('PurchasePaymentValidated', {
    requestId: requestId,
    approved: approved,
    responseCode: resp.response_code,
    amount: resp.amount,
    timestamp: new Date().toISOString()
  });

  publish(TOPIC_VAL, {
    request_id: requestId,
    group_id: "16",
    timestamp: new Date().toISOString(),
    status:  'OK',
    reason: 'Received Request',
  });
  // Si el pago fue aprobado, actualizar la propiedad y el usuario
  if (approved && requestId) {
    try {
      const purchaseRequest = await ctx.orm.PurchasingRequest.findByPk(requestId);

      if (purchaseRequest && purchaseRequest.PropertyId) {
        const property = await ctx.orm.Propertie.findByPk(purchaseRequest.PropertyId);

        const isBuyFromAdmin = purchaseRequest.operation === 'BUY_FROM_ADMIN';

        if (isBuyFromAdmin) {
          // Actualizar propiedad admin con segmento personalizado
          await NewRelicTraceService.tracePropertyUpdate(async () => {
            const adminProperty = await ctx.orm.AdminReservedProperty.findOne({
              where: { PropertyId: property.id }
            });

            if (adminProperty && adminProperty.visits > 0) {
              await adminProperty.update({
                visits: adminProperty.visits - 1,
                reservedAt: new Date()
              });

              await purchaseRequest.update({ status: 'OK' });

              NewRelicTraceService.recordCustomEvent('AdminPropertyVisitPurchased', {
                requestId: requestId,
                propertyId: property.id,
                remainingVisits: adminProperty.visits - 1,
                timestamp: new Date().toISOString()
              });
            }
          });

          // Crear job de recomendaciones con segmento
          if (purchaseRequest.UserId) {
            await NewRelicTraceService.traceJobCreation(async () => {
              try {
                const jobResult = await JobMasterService.createJob(
                  purchaseRequest.PropertyId,
                  purchaseRequest.UserId,
                  requestId
                );

                console.log('[WEBPAY RETURN BUY_FROM_ADMIN] jobResult:', jobResult);

                if (jobResult.success) {
                  await purchaseRequest.update({ job_id: jobResult.jobId });
                  console.log(`[WEBPAY RETURN BUY_FROM_ADMIN] Job created with ID: ${jobResult.jobId}`);
                  
                  NewRelicTraceService.recordCustomEvent('RecommendationJobCreated', {
                    requestId: requestId,
                    jobId: jobResult.jobId,
                    propertyId: purchaseRequest.PropertyId,
                    userId: purchaseRequest.UserId,
                    timestamp: new Date().toISOString()
                  });
                } else {
                  console.error(
                    `[WEBPAY RETURN BUY_FROM_ADMIN] Error creando job para request ${requestId}:`,
                    jobResult.error
                  );
                }
              } catch (jobError) {
                console.error(
                  '[WEBPAY RETURN BUY_FROM_ADMIN] Error al crear job de recomendaciones:',
                  jobError.message
                );
              }
            });
          }

          await ctx.orm.EventLog.create({
            event_type: 'REQUEST',
            timestamp: new Date(),
            message: 'Visit purchased from Admin via Webpay',
            PropertyId: property.id
          });

          if (purchaseRequest.UserId) {
            const user = await ctx.orm.User.findByPk(purchaseRequest.UserId);
            if (user && user.email) {
              await NewRelicTraceService.traceEmailSend(async () => {
                try {
                  await sendPaymentConfirmationEmail({
                    to: user.email,
                    propertyName: property.name,
                  });
                } catch (err) {
                  console.error(
                    'No se pudo enviar correo de confirmación (return BUY_FROM_ADMIN):',
                    err.message
                  );
                }
              });
            }

            // Notificar vía WebSocket
            try {
              notifyPurchaseUpdate(purchaseRequest.UserId, {
                requestId: purchaseRequest.id,
                propertyId: property.id,
                propertyName: property.name,
                status: 'OK',
                operation: 'BUY_FROM_ADMIN',
                timestamp: new Date().toISOString()
              });
            } catch (wsErr) {
              console.error('[WebSocket] Error enviando notificación:', wsErr.message);
            }
          }
        } else {
          // compra normal (incluye compras del admin) con segmento
          await NewRelicTraceService.tracePropertyUpdate(async () => {
            if (property && Number.isInteger(property.visits) && property.visits > 0) {
              await property.update({
                visits: property.visits - 1,
                timestamp: new Date()
              });

              NewRelicTraceService.recordCustomEvent('PropertyVisitPurchased', {
                requestId: requestId,
                propertyId: property.id,
                remainingVisits: property.visits - 1,
                timestamp: new Date().toISOString()
              });
            }

            await purchaseRequest.update({ status: 'OK' });

            // Si quien compra es admin, mover el cupo a AdminReservedProperty
            if (purchaseRequest.UserId) {
              const user = await ctx.orm.User.findByPk(purchaseRequest.UserId);
              if (user && user.isAdmin) {
                const existingReservation = await ctx.orm.AdminReservedProperty.findOne({
                  where: { PropertyId: property.id }
                });

                if (existingReservation) {
                  await existingReservation.update({
                    visits: existingReservation.visits + 1,
                    reservedAt: new Date()
                  });
                  console.log(
                    `[WEBPAY ADMIN] Added visit to admin property ${property.id}. Total: ${
                      existingReservation.visits + 1
                    }`
                  );
                } else {
                  await ctx.orm.AdminReservedProperty.create({
                    PropertyId: property.id,
                    reservedAt: new Date(),
                    visits: 1
                  });
                  console.log(
                    `[WEBPAY ADMIN] New admin property created for ${property.id} with 1 visit`
                  );
                }
              }
            }
          });

          if (purchaseRequest.UserId && purchaseRequest.PropertyId) {
            await NewRelicTraceService.traceJobCreation(async () => {
              try {
                const jobResult = await JobMasterService.createJob(
                  purchaseRequest.PropertyId,
                  purchaseRequest.UserId,
                  requestId
                );

                console.log('[WEBPAY RETURN] jobResult:', jobResult);

                if (jobResult.success) {
                  await purchaseRequest.update({ job_id: jobResult.jobId });
                  console.log(`[WEBPAY RETURN] Job created with ID: ${jobResult.jobId}`);
                  
                  NewRelicTraceService.recordCustomEvent('RecommendationJobCreated', {
                    requestId: requestId,
                    jobId: jobResult.jobId,
                    propertyId: purchaseRequest.PropertyId,
                    userId: purchaseRequest.UserId,
                    timestamp: new Date().toISOString()
                  });
                } else {
                  console.error(
                    `[WEBPAY RETURN] Error creando job para request ${requestId}:`,
                    jobResult.error
                  );
                }
              } catch (jobError) {
                console.error(
                  '[WEBPAY RETURN] Error al crear job de recomendaciones:',
                  jobError.message
                );
              }
            });
          } else {
            console.log('[WEBPAY RETURN] NO se creó job. UserId o PropertyId faltante.');
          }

          await ctx.orm.EventLog.create({
            event_type: 'REQUEST',
            timestamp: new Date(),
            message: 'Visit purchased via Webpay',
            PropertyId: property.id
          });

          if (purchaseRequest.UserId) {
            const user = await ctx.orm.User.findByPk(purchaseRequest.UserId);
            if (user && user.email) {
              await NewRelicTraceService.traceEmailSend(async () => {
                try {
                  await sendPaymentConfirmationEmail({
                    to: user.email,
                    propertyName: property.name,
                  });
                } catch (err) {
                  console.error(
                    'No se pudo enviar correo de confirmación (return):',
                    err.message
                  );
                }
              });
            }

            // Notificar vía WebSocket
            try {
              notifyPurchaseUpdate(purchaseRequest.UserId, {
                requestId: purchaseRequest.id,
                propertyId: property.id,
                propertyName: property.name,
                status: 'OK',
                operation: user.isAdmin ? 'BUY_AS_ADMIN' : 'BUY',
                timestamp: new Date().toISOString()
              });
            } catch (wsErr) {
              console.error('[WebSocket] Error enviando notificación:', wsErr.message);
            }
          }
        }
      }
    } catch (error) {
      console.error('Error actualizando después de pago:', error);
      
      // Registrar error en New Relic
      NewRelicTraceService.recordCustomEvent('PurchaseFlowError', {
        phase: 'confirmation',
        requestId: requestId,
        error: error.message,
        timestamp: new Date().toISOString()
      });
    }
  }
  
  // Registrar métricas finales del flujo de compra
  if (approved && requestId) {
    const totalDuration = Date.now() - returnStartTime;
    NewRelicTraceService.recordMetric('Custom/Purchase/ReturnTime', totalDuration);
    
    NewRelicTraceService.recordCustomEvent('PurchaseFlowCompleted', {
      requestId: requestId,
      totalDuration: totalDuration,
      status: 'success',
      timestamp: new Date().toISOString()
    });
  }
  
  // generar boleta vía lambda
  if (approved) {
    try {
      const prId = buyOrderToRequestId.get(resp.buy_order) || resp.buy_order;
      const pr = await ctx.orm.PurchasingRequest.findByPk(prId, {
        include: [{ model: ctx.orm.Propertie, as: 'Property' }, { model: ctx.orm.User }]
      });

      const payload = {
        group_id: String(process.env.GROUP_ID || '16'),
        user: {
          id: pr?.UserId || null,
          name: pr?.User?.name || null,
          email: pr?.User?.email || null,
        },
        purchase: {
          request_id: prId,
          status: 'OK',
          amount: resp.amount,
          currency: 'CLP',
          created_at: new Date().toISOString()
        },
        property: {
          id: pr?.PropertyId || null,
          name: pr?.Property?.name || null,
          location: pr?.Property?.location || null,
          url: pr?.url || pr?.Property?.url || null
        }
      };

      if (LAMBDA_ENDPOINT) {
        const { data } = await axios.post(LAMBDA_ENDPOINT, payload, { timeout: 8000 });
        const receipt_url = data?.receipt_url || null;

        if (receipt_url) {
          await ctx.orm.PurchasingRequest.update({ receipt_url }, { where: { id: prId } });
        }
      }
    } catch (e) {
      console.error('receipt generation failed', e?.message || e);
    }
  }

  publish(TOPIC_VAL, {
    request_id: requestId || resp.buy_order,
    group_id: "16",
    timestamp: new Date().toISOString(),
    status: approved ? 'OK' : 'REJECTED',
    reason: approved ? 'APPROVED' : `RESPONSE_CODE_${resp.response_code}`,
  });

  const status = approved ? 'ok' : 'rejected';
  ctx.status = 303;
  const rid = requestId || resp.buy_order;

  let sourceParam = '';
  if (purchaseRequest && purchaseRequest.operation === 'BUY_FROM_ADMIN') {
    sourceParam = '&source=admin';
  }

  ctx.redirect(
    `${front}#/payments/result?status=${status}&request_id=${encodeURIComponent(
      rid
    )}${sourceParam}`
  );
});


// Opcional
router.get('/status/:token', async (ctx) => {
  const tx = new WebpayPlus.Transaction(tbkOptions());
  ctx.body = await tx.status(ctx.params.token);
});

router.post('/refund', async (ctx) => {
  const { token, amount } = ctx.request.body || {};
  if (!token || !amount) ctx.throw(400, 'token y amount son requeridos');
  const tx = new WebpayPlus.Transaction(tbkOptions());
  ctx.body = await tx.refund(token, amount);
});

router.post('/create-admin', async (ctx) => {
  try {
    const {
      group_id = "16",
      buy_order,
      session_id,
      admin_property_id,
    } = ctx.request.body || {};

    if (!admin_property_id) ctx.throw(400, 'admin_property_id es requerido');

    const adminProperty = await ctx.orm.AdminReservedProperty.findByPk(admin_property_id, {
      include: [{ model: ctx.orm.Propertie, as: 'Property' }]
    });

    if (!adminProperty) ctx.throw(404, 'Propiedad admin no encontrada');
    if (adminProperty.visits <= 0) ctx.throw(400, 'No hay visitas disponibles para esta propiedad');

    const property = adminProperty.Property;
    if (!property) ctx.throw(404, 'Propiedad no encontrada');

    const UFService = require('../services/uf_service');

    let visitPriceInCLP;
    if (property.currency === 'UF') {
      const priceInCLP = await UFService.convertUFToCLP(property.price);
      visitPriceInCLP = UFService.calculateVisitPrice(priceInCLP, 'CLP');
    } else if (property.currency === '$') {
      visitPriceInCLP = UFService.calculateVisitPrice(property.price, 'CLP');
    } else {
      ctx.throw(400, 'Moneda no soportada. Solo UF y CLP.');
    }

    let finalAmount = Math.round(visitPriceInCLP);
    if (adminProperty.discountActive && adminProperty.discount > 0) {
      finalAmount = Math.round(visitPriceInCLP * (1 - adminProperty.discount));
    }

    if (!Number.isInteger(finalAmount) || finalAmount <= 0) {
      ctx.throw(500, 'No se pudo calcular el monto de la visita');
    }

    let userId = ctx.state?.user?.id || null;
    if (!userId) {
      const sub = ctx.get('x-user-sub');
      if (sub) {
        const user = await ctx.orm.User.findOne({ where: { externId: sub } });
        if (user) {
          userId = user.id;
          if (user.isAdmin) ctx.throw(400, 'Admin no puede comprar sus propias propiedades');
        }
      }
    } else {
      const user = await ctx.orm.User.findByPk(userId);
      if (user && user.isAdmin) ctx.throw(400, 'Admin no puede comprar sus propias propiedades');
    }

    const requestId = uuidv4();
    const buyOrder = (buy_order && String(buy_order).slice(0, 26)) || genBuyOrder();
    buyOrderToRequestId.set(buyOrder, requestId);
    const sessionId = session_id || uuidv4();

    await ctx.orm.PurchasingRequest.create({
      id: requestId,
      group_id: group_id,
      timestamp: new Date().toISOString(),
      url: property.url,
      origin: 1,
      operation: 'BUY_FROM_ADMIN',
      status: 'PENDING',
      attempts: 0,
      reason: null,
      UserId: userId,
      PropertyId: property.id
    });

    const tx = new WebpayPlus.Transaction(tbkOptions());
    const createResp = await tx.create(buyOrder, sessionId, finalAmount, returnUrl);

    ctx.status = 200;
    ctx.body = { 
      token: createResp.token, 
      url: createResp.url,
      admin_property_id 
    };
  } catch (error) {
    console.error('Error en /webpay/create-admin:', error);
    ctx.status = error.status || 500;
    ctx.body = { error: error.message || 'Error interno del servidor' };
  }
});

module.exports = router;
