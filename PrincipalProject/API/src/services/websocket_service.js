const { Server } = require('socket.io');

let io = null;
let orm = null;

/**
 * @param {http.Server} httpServer 
 * @param {Object} ormInstance 
 */
function initializeWebSocket(httpServer, ormInstance = null) {
  orm = ormInstance;
  
  io = new Server(httpServer, {
    cors: {
      origin: process.env.FRONT_URL || 'http://localhost:5173',
      methods: ['GET', 'POST'],
      credentials: true
    }
  });

  io.on('connection', (socket) => {
    console.log(`[WebSocket] Cliente conectado: ${socket.id}`);

    socket.on('register', async (data) => {
      const { userId, userSub } = data;
      let finalUserId = userId;

      if (!userId && userSub && orm) {
        try {
          const user = await orm.User.findOne({ where: { externId: userSub } });
          if (user) {
            finalUserId = user.id;
          }
        } catch (error) {
          console.error('[WebSocket] Error buscando usuario por sub:', error.message);
        }
      }

      if (finalUserId) {
        socket.join(`user:${finalUserId}`);
        console.log(`[WebSocket] Usuario ${finalUserId} registrado en room user:${finalUserId}`);
        
        socket.emit('registered', { userId: finalUserId });
      } else {
        console.warn('[WebSocket] No se pudo registrar usuario, falta userId o userSub');
      }
    });

    socket.on('disconnect', () => {
      console.log(`[WebSocket] Cliente desconectado: ${socket.id}`);
    });
  });

  console.log('[WebSocket] Servidor Socket.IO inicializado');
  return io;
}

function getIO() {
  if (!io) {
    throw new Error('Socket.IO no ha sido inicializado. Llama a initializeWebSocket primero.');
  }
  return io;
}

/**
 * @param {string|number} userId 
 * @param {Object} purchaseData
 */
function notifyPurchaseUpdate(userId, purchaseData) {
  if (!io) {
    console.warn('[WebSocket] Socket.IO no inicializado, no se puede notificar');
    return;
  }

  const event = 'purchase:update';
  
  // emitir al room del usuario
  io.to(`user:${userId}`).emit(event, purchaseData);
  
  console.log(`[WebSocket] Notificación enviada a user:${userId}`, {
    event,
    requestId: purchaseData.requestId,
    status: purchaseData.status
  });
}

/**
 * @param {Object} data
 */
function broadcastUpdate(data) {
  if (!io) {
    console.warn('[WebSocket] Socket.IO no inicializado, no se puede hacer broadcast');
    return;
  }

  io.emit('purchase:broadcast', data);
  console.log('[WebSocket] Broadcast enviado a todos los clientes');
}

module.exports = {
  initializeWebSocket,
  getIO,
  notifyPurchaseUpdate,
  broadcastUpdate
};
