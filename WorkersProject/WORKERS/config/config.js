const env = process.env.NODE_ENV || 'development';

const config = {
  nodeEnv: env,
  api: {
    url: env === 'production'
      ? process.env.API_URL_PROD
      : process.env.API_URL_DEV,
    port: process.env.API_PORT
  },
  api_principal:{
    url: env === 'production' 
      ?
      process.env.API_PRINCIPAL_URL_PROD 
      :
      `${process.env.API_PRINCIPAL_URL_DEV}:${process.env.API_PRINCIPAL_PORT_DEV}`
  },
  redis: {
    host: process.env.REDIS_HOST,
    port: process.env.REDIS_PORT,
    password: process.env.REDIS_PASSWORD,
  },
};

module.exports = config;
