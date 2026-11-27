const Router = require('koa-router');
const NewRelicTraceService = require('../services/newrelic_trace_service');
const router = new Router();

router.post("/offer", async (ctx) => {
  // TRAZA 2 flujo de subasta
  const flowStartTime = Date.now();
  
  try {
    const { auction_id, url, timestamp, quantity, group_id, operation } = ctx.request.body;
    
    if (!auction_id || !url || !timestamp || !quantity || !group_id) {
      NewRelicTraceService.recordCustomEvent('AuctionFlowError', {
        phase: 'offer_creation',
        error: 'Missing required fields',
        timestamp: new Date().toISOString()
      });
      
      ctx.status = 400;
      ctx.body = { error: "Missing required fields" };
      return;
    }
    
    // Registrar inicio de flujo de subasta
    NewRelicTraceService.addCustomAttributes({
      'auction.id': auction_id,
      'auction.groupId': group_id,
      'auction.quantity': quantity,
      'auction.phase': 'offer_creation'
    });

    NewRelicTraceService.recordCustomEvent('AuctionFlowInitiated', {
      auctionId: auction_id,
      groupId: group_id,
      quantity: quantity,
      url: url,
      action: 'offer',
      timestamp: new Date().toISOString()
    });
    
    const existingAuction = await ctx.orm.Auction.findOne({
      where: { auction_id }
    });
    
    if (existingAuction) {
      NewRelicTraceService.recordCustomEvent('AuctionAlreadyExists', {
        auctionId: auction_id,
        timestamp: new Date().toISOString()
      });
      
      ctx.status = 409;
      ctx.body = { 
        message: "Auction already exists",
        auction: existingAuction 
      };
      return;
    }

    // Crear subasta en segmento personalizado
    const auction = await NewRelicTraceService.createSegment('Auction/Create', true, async () => {
      return await ctx.orm.Auction.create({
        auction_id,
        group_id: parseInt(group_id),
        url,
        timestamp: new Date(timestamp),
        quantity: parseInt(quantity),
        operation: operation || 'offer',
        status: 'active'
      });
    });
    
    console.log(`[AUCTION] Received offer from group ${group_id}: ${auction_id}`);
    
    // Registrar métricas
    const creationDuration = Date.now() - flowStartTime;
    NewRelicTraceService.recordMetric('Custom/Auction/OfferCreationTime', creationDuration);
    
    NewRelicTraceService.recordCustomEvent('AuctionOfferCreated', {
      auctionId: auction_id,
      groupId: group_id,
      quantity: quantity,
      duration: creationDuration,
      status: 'active',
      timestamp: new Date().toISOString()
    });
    
    ctx.status = 201;
    ctx.body = auction;
    
  } catch (error) {
    console.error('Error creating auction:', error);
    
    NewRelicTraceService.recordCustomEvent('AuctionFlowError', {
      phase: 'offer_creation',
      auctionId: ctx.request.body?.auction_id,
      error: error.message,
      timestamp: new Date().toISOString()
    });
    
    ctx.status = 400;
    ctx.body = { error: error.message };
  }
});

router.post("/proposal", async (ctx) => {
  try {
    const { auction_id, proposal_id, url, timestamp, quantity, group_id, operation } = ctx.request.body;
    
    if (!auction_id || !proposal_id || !url || !timestamp || !quantity || !group_id) {
      ctx.status = 400;
      ctx.body = { error: "Missing required fields" };
      return;
    }
    
    const auction = await ctx.orm.Auction.findOne({
      where: { auction_id }
    });
    
    if (!auction) {
      ctx.status = 404;
      ctx.body = { error: "Auction not found" };
      return;
    }
    
    const existingProposal = await ctx.orm.Proposal.findOne({
      where: { proposal_id }
    });
    
    if (existingProposal) {
      ctx.status = 409;
      ctx.body = { 
        message: "Proposal already exists",
        proposal: existingProposal 
      };
      return;
    }
    
    const proposal = await ctx.orm.Proposal.create({
      proposal_id,
      auction_id,
      group_id: parseInt(group_id),
      url,
      timestamp: new Date(timestamp),
      quantity: parseInt(quantity),
      operation: operation || 'proposal',
      status: 'pending'
    });
    
    console.log(`[AUCTION] Received proposal from group ${group_id}: ${proposal_id} for auction ${auction_id}`);
    
    NewRelicTraceService.recordCustomEvent('AuctionProposalReceived', {
      auctionId: auction_id,
      proposalId: proposal_id,
      groupId: group_id,
      quantity: quantity,
      timestamp: new Date().toISOString()
    });
    
    ctx.status = 201;
    ctx.body = proposal;
    
  } catch (error) {
    console.error('Error creating proposal:', error);
    ctx.status = 400;
    ctx.body = { error: error.message };
  }
});

router.post("/acceptance", async (ctx) => {
  // TRAZA 2 termino del del flujo de subasta
  const flowStartTime = Date.now();
  
  try {
    const { auction_id, proposal_id, url, timestamp, quantity, group_id } = ctx.request.body;
    
    if (!auction_id || !proposal_id) {
      NewRelicTraceService.recordCustomEvent('AuctionFlowError', {
        phase: 'acceptance',
        error: 'Missing required fields',
        timestamp: new Date().toISOString()
      });
      
      ctx.status = 400;
      ctx.body = { error: "auction_id and proposal_id are required" };
      return;
    }
    
    // Registrar contexto de aceptación
    NewRelicTraceService.addCustomAttributes({
      'auction.id': auction_id,
      'auction.proposalId': proposal_id,
      'auction.phase': 'acceptance'
    });

    NewRelicTraceService.recordCustomEvent('AuctionAcceptanceInitiated', {
      auctionId: auction_id,
      proposalId: proposal_id,
      timestamp: new Date().toISOString()
    });
    
    const proposal = await ctx.orm.Proposal.findOne({
      where: { proposal_id }
    });
    
    if (!proposal) {
      NewRelicTraceService.recordCustomEvent('ProposalNotFound', {
        proposalId: proposal_id,
        auctionId: auction_id,
        timestamp: new Date().toISOString()
      });
      
      ctx.status = 404;
      ctx.body = { error: "Proposal not found" };
      return;
    }
    
    // Procesar aceptación en segmento personalizado
    await NewRelicTraceService.createSegment('Auction/ProcessAcceptance', true, async () => {
      await proposal.update({ status: 'accepted' });
      
      const auction = await ctx.orm.Auction.findOne({
        where: { auction_id }
      });
      
      if (auction) {
        await auction.update({ status: 'completed' });
        
        NewRelicTraceService.recordCustomEvent('AuctionCompleted', {
          auctionId: auction_id,
          proposalId: proposal_id,
          timestamp: new Date().toISOString()
        });
      }
      
      // Rechazar otras propuestas pendientes
      const rejectedCount = await ctx.orm.Proposal.update(
        { status: 'rejected' },
        { 
          where: { 
            auction_id,
            proposal_id: { [require('sequelize').Op.ne]: proposal_id },
            status: 'pending'
          }
        }
      );
      
      if (rejectedCount[0] > 0) {
        NewRelicTraceService.recordCustomEvent('AuctionProposalsRejected', {
          auctionId: auction_id,
          acceptedProposalId: proposal_id,
          rejectedCount: rejectedCount[0],
          timestamp: new Date().toISOString()
        });
      }
    });
    
    console.log(`[AUCTION] Proposal ${proposal_id} accepted for auction ${auction_id}`);
    
    // Registrar métricas finales
    const processingDuration = Date.now() - flowStartTime;
    NewRelicTraceService.recordMetric('Custom/Auction/AcceptanceTime', processingDuration);
    
    NewRelicTraceService.recordCustomEvent('AuctionFlowCompleted', {
      auctionId: auction_id,
      proposalId: proposal_id,
      duration: processingDuration,
      status: 'success',
      timestamp: new Date().toISOString()
    });
    
    ctx.status = 200;
    ctx.body = { message: "Acceptance processed", proposal };
    
  } catch (error) {
    console.error('Error processing acceptance:', error);
    
    NewRelicTraceService.recordCustomEvent('AuctionFlowError', {
      phase: 'acceptance',
      auctionId: ctx.request.body?.auction_id,
      proposalId: ctx.request.body?.proposal_id,
      error: error.message,
      timestamp: new Date().toISOString()
    });
    
    ctx.status = 400;
    ctx.body = { error: error.message };
  }
});

router.post("/rejection", async (ctx) => {
  try {
    const { auction_id, proposal_id } = ctx.request.body;
    
    if (!auction_id || !proposal_id) {
      ctx.status = 400;
      ctx.body = { error: "auction_id and proposal_id are required" };
      return;
    }
    
    const proposal = await ctx.orm.Proposal.findOne({
      where: { proposal_id }
    });
    
    if (!proposal) {
      ctx.status = 404;
      ctx.body = { error: "Proposal not found" };
      return;
    }
    
    await proposal.update({ status: 'rejected' });
    
    console.log(`[AUCTION] Proposal ${proposal_id} rejected for auction ${auction_id}`);
    
    ctx.status = 200;
    ctx.body = { message: "Rejection processed", proposal };
    
  } catch (error) {
    console.error('Error processing rejection:', error);
    ctx.status = 400;
    ctx.body = { error: error.message };
  }
});

module.exports = router;
