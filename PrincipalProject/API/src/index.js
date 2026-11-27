require('newrelic');
const dotenv = require('dotenv');
dotenv.config();

const app = require('./app');
const db = require('./models');
const http = require('http');
const { initializeWebSocket } = require('./services/websocket_service');

const PORT = process.env.API_PORT || 3000;

db.sequelize
  .authenticate()
  .then(() => {
    console.log('Conexion exitosa a la db');
    
    // Crear servidor HTTP para integrar Socket.IO
    const server = http.createServer(app.callback());
    
    // Inicializar WebSocket con acceso al ORM
    initializeWebSocket(server, db);
    
    server.listen(PORT, (error) => {
      if (error) {
        return console.error("Error: ", error);
      }
      console.log(`Escuchando en el puerto: ${PORT}`);
      console.log(`WebSocket listo en ws://localhost:${PORT}`);
      return server;
    });
  })
  .catch((error) => { console.log('No se pudo conectar a la db:', error); });