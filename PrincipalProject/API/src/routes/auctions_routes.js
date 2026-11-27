const Router = require('koa-router');
const { Op } = require('sequelize');
const router = new Router();

router.get("/", async (ctx) => {
  try {
    const { group_id, status, limit = 50, page = 1 } = ctx.request.query;
    
    const conditions = [];
    
    if (group_id) {
      conditions.push({ group_id: parseInt(group_id) });
    }
    
    if (status) {
      conditions.push({ status });
    }
    
    const offset = parseInt(limit) * (parseInt(page) - 1);
    
    const auctions = await ctx.orm.Auction.findAll({
      where: conditions.length > 0 ? { [Op.and]: conditions } : {},
      include: [{
        model: ctx.orm.Proposal,
        as: 'proposals',
        required: false
      }],
      order: [['createdAt', 'DESC']],
      limit: parseInt(limit),
      offset: offset
    });
    
    ctx.status = 200;
    ctx.body = {
      auctions,
      page: parseInt(page),
      limit: parseInt(limit),
      total: auctions.length
    };
    
  } catch (error) {
    console.error('Error fetching auctions:', error);
    ctx.status = 400;
    ctx.body = { error: error.message };
  }
});

router.get("/:auction_id", async (ctx) => {
  try {
    const auction = await ctx.orm.Auction.findOne({
      where: { auction_id: ctx.params.auction_id },
      include: [{
        model: ctx.orm.Proposal,
        as: 'proposals',
        required: false
      }]
    });
    
    if (!auction) {
      ctx.status = 404;
      ctx.body = { message: "Auction not found" };
      return;
    }
    
    ctx.status = 200;
    ctx.body = auction;
    
  } catch (error) {
    console.error('Error fetching auction:', error);
    ctx.status = 400;
    ctx.body = { error: error.message };
  }
});

router.get("/:auction_id/proposals", async (ctx) => {
  try {
    const proposals = await ctx.orm.Proposal.findAll({
      where: { auction_id: ctx.params.auction_id },
      order: [['createdAt', 'DESC']]
    });
    
    ctx.status = 200;
    ctx.body = {
      auction_id: ctx.params.auction_id,
      proposals
    };
    
  } catch (error) {
    console.error('Error fetching proposals:', error);
    ctx.status = 400;
    ctx.body = { error: error.message };
  }
});

module.exports = router;
