const config = require("../config/config");
const app = require('./app');



const Redis = require('ioredis');
const redis = new Redis({
  host: config.redis.host,
  port: config.redis.port,
  password: config.redis.password
});

redis.on('connect', ()=> console.log("API CONECTADO A REDIS"));

redis.on('error', (error)=> console.log("API ERROR CONEXION A REDIS", error));

app.context.redis = redis;



const PORT = config.api.port;
app.listen(PORT, (error) => {
  if (error)
  {
    return console.error("Error: ", error);
  }
  console.log(`Escuchando en el puerto: ${PORT}`);
  return app;
});
    
    