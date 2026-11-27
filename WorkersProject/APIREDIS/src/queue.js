const Bull = require('bull');
const config = require("../config/config");
const recommendationsQueue = new Bull('recommendations', {
  redis: {
    host: config.redis.host,
    port: config.redis.port,
    password: config.redis.password
  }
});

recommendationsQueue.on('error', (error) => {
  console.error('Queue error:', error);
});

module.exports = recommendationsQueue;