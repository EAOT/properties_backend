const Router = require('koa-router');
const router = new Router();

async function requireAdmin(ctx, next) {
  let userId = ctx.state?.user?.id || null;
  
  if (!userId) {
    const sub = ctx.get('x-user-sub');
    if (sub) {
      const user = await ctx.orm.User.findOne({ where: { externId: sub } });
      if (user) {
        userId = user.id;
        ctx.state.user = user;
      }
    }
  } else {
    const user = await ctx.orm.User.findByPk(userId);
    ctx.state.user = user;
  }

  if (!ctx.state.user || !ctx.state.user.isAdmin) {
    ctx.status = 403;
    ctx.body = { error: 'Solo administradores pueden realizar esta acción' };
    return;
  }

  await next();
}

router.get('/reserved', async (ctx) => {
  try {
    const { available } = ctx.query;

    const where = {};
    if (available === 'true') {
      where.visits = { [Op.gt]: 0 };
    }

    const reservedProperties = await ctx.orm.AdminReservedProperty.findAll({
      where,
      include: [{ 
        model: ctx.orm.Propertie, 
        as: 'Property',
      }],
      order: [['reservedAt', 'DESC']],
    });

    ctx.status = 200;
    ctx.body = {
      count: reservedProperties.length,
      properties: reservedProperties,
    };
  } catch (error) {
    console.error('Error al obtener propiedades reservadas:', error);
    ctx.status = 500;
    ctx.body = { error: 'Error al obtener propiedades reservadas' };
  }
});

router.get('/reserved/:id', async (ctx) => {
  try {
    const { id } = ctx.params;

    const reservation = await ctx.orm.AdminReservedProperty.findByPk(id, {
      include: [{ model: ctx.orm.Propertie, as: 'Property' }]
    });

    if (!reservation) {
      ctx.status = 404;
      ctx.body = { error: 'Reserva no encontrada' };
      return;
    }

    ctx.status = 200;
    ctx.body = reservation;
  } catch (error) {
    console.error('Error al obtener reserva:', error);
    ctx.status = 500;
    ctx.body = { error: 'Error al obtener la reserva' };
  }
});

router.patch('/reserved/:id', requireAdmin, async (ctx) => {
  try {
    const { id } = ctx.params;
    const { visits } = ctx.request.body;

    if (visits === undefined) {
      ctx.status = 400;
      ctx.body = { error: 'visits es requerido' };
      return;
    }

    if (!Number.isInteger(visits) || visits < 0) {
      ctx.status = 400;
      ctx.body = { error: 'visits debe ser un entero no negativo' };
      return;
    }

    const reservation = await ctx.orm.AdminReservedProperty.findByPk(id);
    
    if (!reservation) {
      ctx.status = 404;
      ctx.body = { error: 'Reserva no encontrada' };
      return;
    }

    await reservation.update({ visits });

    const updatedReservation = await ctx.orm.AdminReservedProperty.findByPk(id, {
      include: [{ model: ctx.orm.Propertie, as: 'Property' }]
    });

    ctx.status = 200;
    ctx.body = {
      message: 'Visitas actualizadas',
      reservation: updatedReservation
    };
  } catch (error) {
    console.error('Error al actualizar reserva:', error);
    ctx.status = 500;
    ctx.body = { error: 'Error al actualizar la reserva' };
  }
});

router.patch('/reserved/:id/discount', requireAdmin, async (ctx) => {
  try {
    const { id } = ctx.params;
    const { discount, active } = ctx.request.body;

    if (discount === undefined || active === undefined) {
      ctx.status = 400;
      ctx.body = { error: 'discount y active son requeridos' };
      return;
    }

    const parsedDiscount = Number(discount);
    if (Number.isNaN(parsedDiscount) || parsedDiscount < 0 || parsedDiscount > 0.1) {
      ctx.status = 400;
      ctx.body = { error: 'discount debe ser un número entre 0 y 0.1 (máx 10%)' };
      return;
    }

    if (typeof active !== 'boolean') {
      ctx.status = 400;
      ctx.body = { error: 'active debe ser boolean' };
      return;
    }

    const reservation = await ctx.orm.AdminReservedProperty.findByPk(id);
    if (!reservation) {
      ctx.status = 404;
      ctx.body = { error: 'Reserva no encontrada' };
      return;
    }

    await reservation.update({
      discount: parsedDiscount,
      discountActive: active,
    });

    const updated = await ctx.orm.AdminReservedProperty.findByPk(id, {
      include: [{ model: ctx.orm.Propertie, as: 'Property' }],
    });

    ctx.status = 200;
    ctx.body = {
      message: 'Descuento actualizado',
      reservation: updated,
    };
  } catch (error) {
    console.error('Error al actualizar descuento:', error);
    ctx.status = 500;
    ctx.body = { error: 'Error al actualizar el descuento' };
  }
});

router.post('/reserved/apply-discount-to-all', requireAdmin, async (ctx) => {
  try {
    const { discount, active } = ctx.request.body;

    if (discount === undefined || active === undefined) {
      ctx.status = 400;
      ctx.body = { error: 'discount y active son requeridos' };
      return;
    }

    const parsedDiscount = Number(discount);
    if (Number.isNaN(parsedDiscount) || parsedDiscount < 0 || parsedDiscount > 0.1) {
      ctx.status = 400;
      ctx.body = { error: 'discount debe ser un número entre 0 y 0.1 (máx 10%)' };
      return;
    }
    if (typeof active !== 'boolean') {
      ctx.status = 400;
      ctx.body = { error: 'active debe ser boolean' };
      return;
    }

    await ctx.orm.AdminReservedProperty.update(
      { discount: parsedDiscount, discountActive: active },
      { where: {} }, // todas las reservas de tu grupo (en tu DB solo está tu grupo)
    );

    ctx.status = 200;
    ctx.body = { message: 'Descuento aplicado a todas las reservas' };
  } catch (error) {
    console.error('Error al aplicar descuento a todas las reservas:', error);
    ctx.status = 500;
    ctx.body = { error: 'Error al aplicar descuento masivo' };
  }
});


module.exports = router;
