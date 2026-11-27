const Router = require('koa-router');
const { where, Op, fn, col } = require('sequelize');
const UFService = require('../services/uf_service');
const router = new Router();

// Endpoints : /properties
router.get("/", async (ctx) =>{

  try {
    let {page, limit, price, location, date, available } = ctx.request.query;
    
    if (limit) {
      if (parseInt(limit)>0) {
        limit = parseInt(limit);
      }
    }
    else{
      limit = 25;
    }
        
    if (page) {
      if(parseInt(page) >= 1){
        page = parseInt(page);
      }
    }
    else{
      page = 1;
    }

    const offset = limit * (page - 1);
            
    const conditions = [];

    if(date){
      const date_from_string = new Date(date + "T00:00:00.000Z");
      const next_day = new Date(date_from_string.getTime() + 24  * 60 * 60 * 1000);
      conditions.push({timestamp: {[Op.gte]: date_from_string, [Op.lt]:next_day}});
    }

    if (location) {
      conditions.push(where(fn('unaccent', col('location')), {[Op.iLike]:`%${location}%`}));
    }

    // Filtrar por propiedades con visitas disponibles
    if (available === 'true') {
      conditions.push({ visits: { [Op.gt]: 0 } });
    }

    const all = await ctx.orm.Propertie.findAll({ where: { [Op.and]: conditions } });

    let list = all;

    if (price) {
      const maxPrice = parseFloat(price);
      const ufPrice = await UFService.convertUFToCLP(1);
      list = all.filter(p => {
        if (p.currency === 'UF') {
          return Number(p.price) <= maxPrice / ufPrice;
        } else if (p.currency === '$') {
          return Number(p.price) <= maxPrice;
        }
        return false;
      });
    }

    //console.log(page, limit, price, location, date, offset)

    const properties = list.slice(offset, offset + limit);

    ctx.response.status = 200;
    ctx.body = properties;
        
  } catch (error) {
    ctx.status = 400;
    ctx.body = { error: error.message };
  }
});


router.post("/", async (ctx) =>{ 
  try {
    const {name, price, currency, bedrooms, bathrooms, m2,
      location, img, url, is_project, timestamp} = ctx.request.body;

    const search_propertie = await ctx.orm.Propertie.findOne(
      {where:{name, price, bedrooms, bathrooms, m2, location, img, url, is_project}});

    if (search_propertie) {
      let number_of_visits = search_propertie.visits;
      number_of_visits++;
      const propertie = await search_propertie.update({visits: number_of_visits, timestamp: Date()});

      //EVENT LOG
      await ctx.orm.EventLog.create(
        {event_type: "New Visit For Propertie",
          timestamp: Date(),
          message: "New Visit For Propertie",
          PropertyId:propertie.id
        }
      );


      ctx.status = 200;
      ctx.body = propertie;
    }
    else{
      const propertie_attrs = { name, price, currency, bedrooms, bathrooms, m2,
        location, img, url, is_project,
        timestamp, visits: 1};
      const propertie = await ctx.orm.Propertie.create(propertie_attrs);

      //EVENT LOG
      await ctx.orm.EventLog.create(
        {event_type: "New Visit For Propertie",
          timestamp: Date(),
          message: "New Visit For Propertie",
          PropertyId:propertie.id
        }
      );

      ctx.status = 201;
      ctx.body = propertie;
    }

  } catch (error) {
    ctx.status = 400;
    ctx.body = { error: error.message };
  }
});


router.get("/:id", async (ctx) =>{
  try {
    const propertie = await ctx.orm.Propertie.findByPk(ctx.params.id);
    if (propertie) {
      ctx.status = 200;
      ctx.body = {propertie};    
    } else {
      ctx.status = 404;
      ctx.body = {message: "Propiedad no encontrada"};
    }    
  } catch (error) {
    ctx.status = 400;
    ctx.body = { error: error.message };
  }
    
});

router.get("/:id/visit-price", async (ctx) => {
  try {
    const propertie = await ctx.orm.Propertie.findByPk(ctx.params.id);
        
    if (!propertie) {
      ctx.status = 404;
      ctx.body = { message: "Propiedad no encontrada" };
      return;
    }

    let visitPriceInCLP;
        
    if (propertie.currency === 'UF') {
      const priceInCLP = await UFService.convertUFToCLP(propertie.price);
      visitPriceInCLP = UFService.calculateVisitPrice(priceInCLP, 'CLP');
    } else if (propertie.currency === '$') {
      visitPriceInCLP = UFService.calculateVisitPrice(propertie.price, 'CLP');
    } else {
      ctx.status = 400;
      ctx.body = { error: "Moneda no soportada. Solo se soportan UF y CLP." };
      return;
    }

    ctx.status = 200;
    ctx.body = {
      propertyId: propertie.id,
      propertyName: propertie.name,
      originalPrice: propertie.price,
      currency: propertie.currency,
      visitPriceCLP: Math.round(visitPriceInCLP)
    };
        
  } catch (error) {
    ctx.status = 500;
    ctx.body = { error: error.message };
  }
});

router.get("/recommendations/:propertyId", async (ctx) => {
  try {
    const propertyId = ctx.params.propertyId;

    const property = await ctx.orm.Propertie.findByPk(propertyId);
    if (!property) {
      ctx.status = 404;
      ctx.body = { message: 'Propiedad no encontrada' };
      return;
    }

    const locationParts = property.location.split(',');
    const comuna = locationParts.length > 1 
      ? locationParts[locationParts.length - 1].trim() 
      : property.location.trim();
        
    let propertyPriceInCLP = property.price;
    if (property.currency === 'UF') {
      propertyPriceInCLP = await UFService.convertUFToCLP(property.price);
    }

    const allCandidates = await ctx.orm.Propertie.findAll({
      where: {
        id: { [Op.ne]: propertyId },
        bedrooms: property.bedrooms,
        location: { [Op.like]: `%${comuna}%` }
      },
      limit: 200
    });

    //filtrar candidatos cuyo precio en CLP no sea mayor al de la propiedad
    const candidates = [];
    for (const candidate of allCandidates) {
      let candidatePriceInCLP = candidate.price;
      if (candidate.currency === 'UF') {
        candidatePriceInCLP = await UFService.convertUFToCLP(candidate.price);
      }
            
      if (candidatePriceInCLP <= propertyPriceInCLP) {
        candidates.push({
          id: candidate.id,
          name: candidate.name,
          location: candidate.location,
          price: candidate.price,
          currency: candidate.currency,
          bedrooms: candidate.bedrooms
        });
      }
    }

    ctx.status = 200;
    ctx.body = {
      property: {
        id: property.id,
        name: property.name,
        location: property.location,
        bedrooms: property.bedrooms,
        price: property.price,
        currency: property.currency
      },
      candidates: candidates
    };

  } catch (error) {
    ctx.status = 400;
    ctx.body = { error: error.message };
  }
});

module.exports = router;