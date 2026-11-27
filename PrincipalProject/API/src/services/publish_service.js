const mqtt = require('mqtt');

function fibonacci(n){
  if (n < 2) return n;
  let a = 0, b = 1;
  for (let i = 2; i <= n; i++){
    [a, b] = [b, a + b];
  }
  return b;
}

function publish(topic, message) {
  if (!topic) {
    console.error('Publisher: topic requerido');
    return;
  }

  const data = {
    username: process.env.SUSCRIBER_USERNAME,
    password: process.env.SUSCRIBER_PASSWORD,
    reconnectPeriod: 0, // manejamos reconexión manual con backoff
  };

  let attempt = 0;
  let shouldTryAgain = true;
  let client;
  const MAX_ATTEMPTS = 2; 

  function clientPublish() {
    attempt += 1;
    client = mqtt.connect(
      `mqtt://${process.env.SUSCRIBER_HOST}:${process.env.SUSCRIBER_PORT}`,
      data
    );

    client.on('connect', () => {
      const payload = typeof message === 'object' ? JSON.stringify(message) : String(message);
      client.publish(topic, payload, {}, (error) => {
        if (error) {
          console.error(`Publisher error al publicar en '${topic}':`, error.message);
        } else {
          console.log(`Publisher OK -> topic='${topic}' payload=`, payload);
          shouldTryAgain = false;
          attempt = 0;
        }
        client.end();
      });
    });

    client.on('error', (err) => {
      console.error('Publisher conexión error:', err.message);
      shouldTryAgain = true;
      client.end();
    });

    client.on('close', () => {
      if (shouldTryAgain && attempt < MAX_ATTEMPTS) {
        const delay = fibonacci(attempt) * 1000;
        console.warn(`Publisher reintentando en ${delay / 1000}s (intento ${attempt})...`);
        setTimeout(clientPublish, delay);
      }
      else {
        attempt = 0;
        shouldTryAgain = false;
      }
    });
  }

  clientPublish();
}

module.exports = { publish };
