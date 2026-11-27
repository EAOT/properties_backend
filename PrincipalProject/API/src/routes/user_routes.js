const Router = require('koa-router');
const router = new Router();


function getIdentity(ctx) {
  const sub = ctx.get('x-user-sub');
  const email = ctx.get('x-user-email');
  return { sub, email };
}

//User ENdpoints

// POST users/ensure 
router.post('/ensure', async (ctx) => {
  try {
    const { sub, email } = getIdentity(ctx);
    if (!sub || !email) {
      ctx.status = 400;
      ctx.body = { error: 'missing_identity' };
      return;
    }

    const [user, created] = await ctx.orm.User.findOrCreate({
      where: { externId: sub },
      defaults: { email, wallet_balance: 0 },
    });

    ctx.status = created ? 201 : 200;
    ctx.body = {
      id: user.id,
      email: user.email,
      externId: user.externId,
      wallet_balance: user.wallet_balance,
      isAdmin: user.isAdmin
    };
  } catch (err) {
    ctx.status = 500;
    ctx.body = { error: err.message };
  }
});



router.get("/wallet", async (ctx) => {
  try {
    const { sub } = getIdentity(ctx);
    if (!sub) {
      ctx.status = 401;
      ctx.body = { error: 'Unauthorized' };
      return;
    }

    const currentuser = await ctx.orm.User.findOne({ where: { externId: sub } });
        
    if (currentuser) {
      ctx.body = { wallet_balance: currentuser.wallet_balance };
      ctx.status = 200;
    } else {
      ctx.status = 404;
      ctx.body = { error: 'User not found' };
    }
  } catch (error) {
    ctx.status = 400;
    ctx.body = { error: error.message };
  }
});
router.patch("/wallet", async (ctx) => {
  try {
    const { sub } = getIdentity(ctx);
    if (!sub) {
      ctx.status = 401;
      ctx.body = { error: 'Unauthorized' };
      return;
    }

    const currentuser = await ctx.orm.User.findOne({ where: { externId: sub } });
        
    if (!currentuser) {
      ctx.status = 404;
      ctx.body = { error: 'User not found' };
      return;
    }
        
    const { amount } = ctx.request.body;
    const parsedAmount = parseFloat(amount);

    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      ctx.status = 400;
      ctx.body = { error: 'Invalid amount' };
      return;
    }

    await currentuser.update({ 
      wallet_balance: currentuser.wallet_balance + parsedAmount 
    });

    ctx.body = { wallet_balance: currentuser.wallet_balance };
    ctx.status = 200;
  } catch (error) {
    ctx.status = 400;
    ctx.body = { error: error.message };
  }
});


router.get("/visits", async (ctx) =>{
  try {
    const {sub} = getIdentity(ctx);
    if (!sub) {
      ctx.status = 401;
      ctx.body = { error: 'Unauthorized' };
      return;
    }
    const currentuser = await ctx.orm.User.findOne( {  where:{ externId : sub }  } );

    if (currentuser) {
      const requestsOfUser = await ctx.orm.PurchasingRequest.findAll({ where: { UserId: currentuser.id }, include: [{ model: ctx.orm.Propertie }]});
      ctx.body = requestsOfUser;
      ctx.status = 200;
    } else {
      ctx.status = 404;
      ctx.body = { error: 'User not found' };
    }

  } catch (error) {
    ctx.status = 400;
    ctx.body = { error: error.message };
  }
    
});

module.exports = router;