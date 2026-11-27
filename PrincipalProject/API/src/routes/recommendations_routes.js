const Router = require('koa-router');
const router = new Router();

router.post("/", async (ctx) => {
  try {
    const { purchaseRequestId, recommendations } = ctx.request.body;

    if (!purchaseRequestId || !Array.isArray(recommendations)) {
      ctx.status = 400;
      ctx.body = { error: "Invalid request body" };
      return;
    }

    const purchaseRequest = await ctx.orm.PurchasingRequest.findByPk(purchaseRequestId);
    if (!purchaseRequest) {
      ctx.status = 404;
      ctx.body = { error: "Purchase request not found" };
      return;
    }

    const saved = [];
    for (let i = 0; i < recommendations.length; i++) {
      const rec = recommendations[i];
      const recommendation = await ctx.orm.Recommendation.create({
        purchasing_request_id: purchaseRequestId,
        property_id: rec.id,
        distance: parseFloat(rec.distance),
        rank: i + 1
      });
      saved.push(recommendation);
    }

    ctx.status = 201;
    ctx.body = { 
      message: "Recommendations saved successfully",
      count: saved.length
    };

  } catch (error) {
    console.error("Error saving recommendations:", error);
    ctx.status = 500;
    ctx.body = { error: error.message };
  }
});

router.get("/:purchaseRequestId", async (ctx) => {
  try {
    const { purchaseRequestId } = ctx.params;

    const recommendations = await ctx.orm.Recommendation.findAll({
      where: { purchasing_request_id: purchaseRequestId },
      include: [{
        model: ctx.orm.Propertie,
        as: 'Propertie'
      }],
      order: [['rank', 'ASC']]
    });

    if (recommendations.length === 0) {
      ctx.status = 404;
      ctx.body = { message: "No recommendations found for this purchase request" };
      return;
    }

    ctx.status = 200;
    ctx.body = recommendations.map(rec => ({
      rank: rec.rank,
      distance: rec.distance,
      property: {
        id: rec.Propertie.id,
        name: rec.Propertie.name,
        price: rec.Propertie.price,
        currency: rec.Propertie.currency,
        bedrooms: rec.Propertie.bedrooms,
        location: rec.Propertie.location,
        img: rec.Propertie.img,
        url: rec.Propertie.url
      }
    }));

  } catch (error) {
    console.error("Error fetching recommendations:", error);
    ctx.status = 500;
    ctx.body = { error: error.message };
  }
});

module.exports = router;