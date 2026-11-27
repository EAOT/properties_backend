const Router = require('koa-router');
const { v4: uuidv4 } = require('uuid');
const { publish } = require('../services/publish_service');
const router = new Router();

const GROUP_ID = parseInt(process.env.GROUP_ID || '16');
const TOPIC_AUCTIONS = process.env.BROKER_TOPIC_AUCTIONS;

async function requireAdmin(ctx, next) {
  const sub = ctx.get('x-user-sub');
  if (!sub) {
    ctx.status = 401;
    ctx.body = { error: "Unauthorized: missing user identity" };
    return;
  }
  const user = await ctx.orm.User.findOne({ where: { externId: sub } });
  if (!user || !user.isAdmin) {
    ctx.status = 403;
    ctx.body = { error: "Forbidden: admin access required" };
    return;
  }
  ctx.state.user = user;
  await next();
}

router.post("/offer", requireAdmin, async (ctx) => {
  try {

    const { PropertyId, quantity } = ctx.request.body;
    const reservation = await ctx.orm.AdminReservedProperty.findOne({
      where: { PropertyId }
    });
    
    if (!PropertyId || !quantity) {
      ctx.status = 400;
      ctx.body = { error: "PropertyId and quantity are required" };
      return;
    }
    
    const property = await ctx.orm.Propertie.findByPk(PropertyId);
    if (!property) {
      ctx.status = 404;
      ctx.body = { error: "Property not found" };
      return;
    }
    
    if (reservation.visits < quantity) {
      ctx.status = 400;
      ctx.body = { error: `Not enough visits. Available: ${reservation.visits}` };
      return;
    }
    
    //generar auction_id
    const auction_id = uuidv4();
    
    const auction = await ctx.orm.Auction.create({
      auction_id,
      group_id: GROUP_ID,
      url: property.url,
      timestamp: property.timestamp,
      quantity: parseInt(quantity),
      operation: 'offer',
      status: 'active'
    });
    
    //publicamos en el broker
    const message = {
      auction_id,
      proposal_id: "",
      url: property.url,
      timestamp: new Date(property.timestamp).toISOString(),
      quantity: parseInt(quantity),
      group_id: GROUP_ID,
      operation: "offer"
    };
    
    publish(TOPIC_AUCTIONS, message);
    
    console.log(`[ADMIN AUCTION] Created offer ${auction_id} for property ${PropertyId}`);
    
    ctx.status = 201;
    ctx.body = {
      message: "Offer created and published",
      auction
    };

    reservation.visits -= quantity;
    await reservation.save();
    
  } catch (error) {
    console.error('Error creating offer:', error);
    ctx.status = 400;
    ctx.body = { error: error.message };
  }
});

//crear y publicar una propuesta
router.post("/proposal", requireAdmin, async (ctx) => {
  try {
    const { auction_id, PropertyId, quantity } = ctx.request.body;
    
    if (!auction_id || !PropertyId || !quantity) {
      ctx.status = 400;
      ctx.body = { error: "auction_id, PropertyId and quantity are required" };
      return;
    }
    
    const auction = await ctx.orm.Auction.findOne({
      where: { auction_id }
    });

    const reservation = await ctx.orm.AdminReservedProperty.findOne({
      where: { PropertyId }
    });
    
    if (!auction) {
      ctx.status = 404;
      ctx.body = { error: "Auction not found" };
      return;
    }
    
    if (auction.group_id === GROUP_ID) {
      ctx.status = 400;
      ctx.body = { error: "Cannot propose to your own auction" };
      return;
    }
    
    const property = await ctx.orm.Propertie.findByPk(PropertyId);
    if (!property) {
      ctx.status = 404;
      ctx.body = { error: "Property not found" };
      return;
    }
    
    if (reservation.visits < quantity) {
      ctx.status = 400;
      ctx.body = { error: `Not enough visits. Available: ${reservation.visits}` };
      return;
    }
    
    const proposal_id = uuidv4();
    
    const proposal = await ctx.orm.Proposal.create({
      proposal_id,
      auction_id,
      group_id: GROUP_ID,
      url: property.url,
      timestamp: property.timestamp,
      quantity: parseInt(quantity),
      operation: 'proposal',
      status: 'pending'
    });
    
    //publicamo en el broker
    const message = {
      auction_id,
      proposal_id,
      url: property.url,
      timestamp: new Date(property.timestamp).toISOString(),
      quantity: parseInt(quantity),
      group_id: GROUP_ID,
      operation: "proposal"
    };
    
    publish(TOPIC_AUCTIONS, message);
    
    console.log(`[ADMIN AUCTION] Created proposal ${proposal_id} for auction ${auction_id}`);
    
    ctx.status = 201;
    ctx.body = {
      message: "Proposal created and published",
      proposal
    };
    
  } catch (error) {
    console.error('Error creating proposal:', error);
    ctx.status = 400;
    ctx.body = { error: error.message };
  }
});

//aceptar propuesta
router.post("/accept", requireAdmin, async (ctx) => {
  try {
    const { proposal_id } = ctx.request.body;
    
    if (!proposal_id) {
      ctx.status = 400;
      ctx.body = { error: "proposal_id is required" };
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
    
    const auction = await ctx.orm.Auction.findOne({
      where: { auction_id: proposal.auction_id }
    });
    
    if (!auction || auction.group_id !== GROUP_ID) {
      ctx.status = 400;
      ctx.body = { error: "Can only accept proposals to your own auctions" };
      return;
    }
    
    await proposal.update({ status: 'accepted' });
    await auction.update({ status: 'completed' });
    const message = {
      auction_id: proposal.auction_id,
      proposal_id,
      url: proposal.url,
      timestamp: new Date(proposal.timestamp).toISOString(),
      quantity: proposal.quantity,
      group_id: GROUP_ID,
      operation: "acceptance"
    };
    
    publish(TOPIC_AUCTIONS, message);
    console.log(`[ADMIN AUCTION] Accepted proposal ${proposal_id}`);
    
    ctx.status = 200;
    ctx.body = {
      message: "Proposal accepted and published",
      proposal
    };
    
  } catch (error) {
    console.error('Error accepting proposal:', error);
    ctx.status = 400;
    ctx.body = { error: error.message };
  }
});

//rechazar una propuesta
router.post("/reject", requireAdmin, async (ctx) => {
  try {
    const { proposal_id } = ctx.request.body;
    
    if (!proposal_id) {
      ctx.status = 400;
      ctx.body = { error: "proposal_id is required" };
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
    
    const auction = await ctx.orm.Auction.findOne({
      where: { auction_id: proposal.auction_id }
    });
    
    if (!auction || auction.group_id !== GROUP_ID) {
      ctx.status = 400;
      ctx.body = { error: "You can only reject proposals to your own auctions" };
      return;
    }
    
    await proposal.update({ status: 'rejected' });
    const message = {
      auction_id: proposal.auction_id,
      proposal_id,
      url: proposal.url,
      timestamp: new Date(proposal.timestamp).toISOString(),
      quantity: proposal.quantity,
      group_id: GROUP_ID,
      operation: "rejection"
    };
    
    publish(TOPIC_AUCTIONS, message);
    
    console.log(`[ADMIN AUCTION] Rejected proposal ${proposal_id}`);
    
    ctx.status = 200;
    ctx.body = {
      message: "Proposal rejected and published",
      proposal
    };
    
  } catch (error) {
    console.error('Error rejecting proposal:', error);
    ctx.status = 400;
    ctx.body = { error: error.message };
  }
});

//ver nuestras ofertas propias
router.get("/my-offers", requireAdmin, async (ctx) => {
  try {
    const auctions = await ctx.orm.Auction.findAll({
      where: { group_id: GROUP_ID },
      include: [{
        model: ctx.orm.Proposal,
        as: 'proposals',
        required: false
      }],
      order: [['createdAt', 'DESC']]
    });
    
    ctx.status = 200;
    ctx.body = { auctions };
    
  } catch (error) {
    console.error('Error fetching my offers:', error);
    ctx.status = 400;
    ctx.body = { error: error.message };
  }
});

//ver nuestras propuestas propias
router.get("/my-proposals", requireAdmin, async (ctx) => {
  try {
    const proposals = await ctx.orm.Proposal.findAll({
      where: { group_id: GROUP_ID },
      include: [{
        model: ctx.orm.Auction,
        as: 'auction',
        required: false
      }],
      order: [['createdAt', 'DESC']]
    });
    
    ctx.status = 200;
    ctx.body = { proposals };
    
  } catch (error) {
    console.error('Error fetching my proposals:', error);
    ctx.status = 400;
    ctx.body = { error: error.message };
  }
});

//ver propuestas recibidas en nuestras ofertas
router.get("/received-proposals", requireAdmin, async (ctx) => {
  try {
    const myAuctions = await ctx.orm.Auction.findAll({
      where: { group_id: GROUP_ID },
      attributes: ['auction_id']
    });
    
    const auctionIds = myAuctions.map(a => a.auction_id);
    const proposals = await ctx.orm.Proposal.findAll({
      where: { 
        auction_id: auctionIds
      },
      include: [{
        model: ctx.orm.Auction,
        as: 'auction',
        required: true
      }],
      order: [['createdAt', 'DESC']]
    });
    
    ctx.status = 200;
    ctx.body = { proposals };
    
  } catch (error) {
    console.error('Error fetching received proposals:', error);
    ctx.status = 400;
    ctx.body = { error: error.message };
  }
});

module.exports = router;
