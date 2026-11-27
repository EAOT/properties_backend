const Router = require('koa-router');
const {publish} = require("../services/publish_service");
const ufService = require("../services/uf_service");
const router = new Router();
const {validate} = require("uuid"); 
const JobMasterService = require("../services/jobmaster_service");

function getIdentity(ctx) {
  const sub = ctx.get('x-user-sub');
  const email = ctx.get('x-user-email');
  return { sub, email };
}

//PurchaseRequest

router.post("/", async (ctx) => {
  try {
    const {request_id, group_id, timestamp, url, origin, operation} = ctx.request.body;

    /* POst de otro grupo */
    if (request_id && url && group_id && operation && timestamp && origin !== undefined) {
      /* Ignoramos los propios */
      if (group_id == "16"){
        ctx.status = 400;
        ctx.body = { error: "Owned Request" };
        return;
      }
        
      if (!(validate(request_id))) {
        ctx.status = 400;
        ctx.body = { error: "Invalid request_id format" };
        return;
      }

      const purchaseRequest = await ctx.orm.PurchasingRequest.findByPk(request_id);

      if (purchaseRequest) {
        ctx.status = 409;
        ctx.body = { error: "Purchase request already exists" };
        return;
      }
        
      const currentProperty = await ctx.orm.Propertie.findOne({ where: { url: url } });

      if (!currentProperty) {
        ctx.status = 404;
        ctx.body = { error: "Property not found" };
        return;
      }

      
      if (currentProperty.visits <= 0) {
        ctx.status = 400;
        ctx.body = { error: "No visits available for this property" };
        return;
      }

      //UPDATE PROPERTIE VISITS
      await currentProperty.update({visits: currentProperty.visits - 1, timestamp: new Date()});

      // CREATE PURCHASE REQUEST
      const newPurchaseRequest = await ctx.orm.PurchasingRequest.create({
        id: request_id,
        group_id: group_id,
        timestamp: timestamp,
        url: currentProperty.url,
        origin: origin,
        operation: operation,
        status: "PENDING",
        PropertyId: currentProperty.id,
        attempts: 1
      });

      //EVENT LOG
      await ctx.orm.EventLog.create({
        event_type: "REQUEST",
        timestamp: new Date(),
        message: "New Visit Request For Propertie",
        PropertyId: currentProperty.id
      });
          
      ctx.body = newPurchaseRequest;
      ctx.status = 201;
    }
  } catch (error) {
    ctx.status = 400;
    ctx.body = { error: error.message };
  }  
});

router.patch("/", async (ctx) => {
  try {
    /* {
      "request_id": string,
      "timestamp": string, //ISO 8601
      "status": enum("ACCEPTED","OK","error","REJECTED"),
      "reason": string
    } */

    /* Recibo request id (uuid) y  status  */
    const {request_id, timestamp, status, reason} = ctx.request.body;

    if (!(validate(request_id) && timestamp && status && reason)) {
      ctx.status = 400;
      ctx.body = { error: "Parameter on body it doesnt exists" };
      return;
    }

    //deshabilitar logging de sequelize para esta query y evitar spam
    const purchaseRequestToPatch = await ctx.orm.PurchasingRequest.findByPk(request_id, {
      logging: false
    });
      
    if (!purchaseRequestToPatch) {
      ctx.status = 404;
      ctx.body = { error: "Purchase request not found" };
      return;
    }

    const propertyIdFromRequest = purchaseRequestToPatch.PropertyId;
    const currentProperty = await ctx.orm.Propertie.findByPk(propertyIdFromRequest);

    if (!currentProperty) {
      ctx.status = 404;
      ctx.body = { error: "Property not found" };
      return;
    }
    //EVENT LOG
    await ctx.orm.EventLog.create({
      event_type: "VALIDATION FOR REQUEST",
      timestamp: new Date(),
      message: `Visit Request Status is ${status} with reason ${reason}`,
      PropertyId: currentProperty.id
    });

    if (status == "ACCEPTED" || status == "OK") {
      //UPDATE STATUS
      await purchaseRequestToPatch.update({timestamp: timestamp, status: status, reason: reason});
      
    } 
    
    else if (status == "error" || status == "REJECTED") {
      //UPDATE STATUS
      await purchaseRequestToPatch.update({timestamp: timestamp, status: status, reason: reason});
              
      // RETURN VISIT TO PROPERTY    
      await currentProperty.update({visits: currentProperty.visits + 1, timestamp: new Date()});
         
    }
    
    // Respuesta exitosa
    ctx.status = 200;
    ctx.body = {
      message: "Purchase request updated successfully",
      request_id: request_id,
      status: status
    };
        
  } catch (error) {
    ctx.status = 400;
    ctx.body = { error: error.message };
  }  
});


router.patch("/retry", async (ctx) => {
  try {
    const {request_id} = ctx.request.body;

    if (!validate(request_id)) {
      ctx.status = 400;
      ctx.body = { error: "Invalid request_id format" };
      return;
    }

    const { sub } = getIdentity(ctx);
    if (!sub) {
      ctx.status = 401;
      ctx.body = { error: 'Unauthorized User' };
      return;
    }

    const currentuser = await ctx.orm.User.findOne({ where: { externId: sub } });

    const purchaseRequestToPatch = await ctx.orm.PurchasingRequest.findByPk(request_id);      

    if (!purchaseRequestToPatch) {
      ctx.status = 404;
      ctx.body = { error: "Purchase request not found" };
      return;
    }
    
    const currentProperty = await ctx.orm.Propertie.findByPk(purchaseRequestToPatch.PropertyId);

    if (!(currentuser && currentProperty)) {
      ctx.status = 404;
      ctx.body = { error: "USer Or Property not found" };
      return;
    }

    if (currentProperty.visits <= 0) {
      ctx.status = 400;
      ctx.body = { error: "No visits available for this property" };  
      return;
    }
    let amount = currentProperty.price * 0.1;
              
    if (currentProperty.currency === 'UF') {
      amount = await ufService.convertUFToCLP(amount);
    }

    // UPDATE PURCHASE REQUEST
    if(purchaseRequestToPatch.attempts > 1){
      ctx.status = 400;
      ctx.body = { error: 'Have reached the attempt limit' };
      return;
    }

    await purchaseRequestToPatch.update({attempts: purchaseRequestToPatch.attempts + 1, timestamp: Date(), status: "PENDING"});

  
    //UPDATE PROPERTIE VISITS
    await currentProperty.update({visits: currentProperty.visits - 1, timestamp: new Date()});

    //BROKER PUBLISH
    const messageForBroker = {
      request_id: purchaseRequestToPatch.id,
      group_id: purchaseRequestToPatch.group_id,
      timestamp: new Date(purchaseRequestToPatch.timestamp).toISOString(),
      url: purchaseRequestToPatch.url,
      origin: purchaseRequestToPatch.origin,
      operation: purchaseRequestToPatch.operation
    };

    const TOPIC_REQ = process.env.BROKER_TOPIC_REQUEST;
    publish(TOPIC_REQ, messageForBroker);

    //EVENT LOG
    await ctx.orm.EventLog.create({
      event_type: "REQUEST RETRY",
      timestamp: new Date(),
      message: "Retry Visit Request For Propertie",
      PropertyId: currentProperty.id
    });

    ctx.body = purchaseRequestToPatch;
    ctx.status = 201;  
        
  } catch (error) {
    ctx.status = 400;
    ctx.body = { error: error.message };
  }  
});

router.get('/:id', async (ctx) => {
  try {
    const pr = await ctx.orm.PurchasingRequest.findByPk(ctx.params.id, {
      include: [{ model: ctx.orm.Propertie }],
    });

    if (!pr) {
      ctx.status = 404;
      ctx.body = { error: 'Purchase not found' };
      return;
    }

    const canDownloadReceipt =
      pr.status === 'ACCEPTED' || pr.status === 'OK';

    ctx.body = {
      id: pr.id,
      status: pr.status,
      reason: pr.reason,
      createdAt: pr.createdAt,
      property: pr.Propertie,
      canDownloadReceipt,
      receipt_url: null,
    };
  } catch (err) {
    ctx.status = 500;
    ctx.body = { error: err.message };
  }
});

module.exports = router;