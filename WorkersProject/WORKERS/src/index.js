const Bull = require('bull');
const config = require("../config/config");
const axios = require('axios');
const { getCoordinates, calculateDistance } = require('./geocoding.js');

async function convertUFToCLP(ufAmount) {
  try {
    const response = await axios.get('https://mindicador.cl/api/uf');
    const ufValue = response.data.serie[0].valor;
    return Math.round(ufAmount * ufValue);
  } catch (error) {
    console.error('Error obteniendo UF:', error.message);
    return ufAmount;
  }
}

const recommendationsQueue = new Bull('recommendations', {
  redis: {
    host: config.redis.host,
    port: config.redis.port,
    password: config.redis.password
  }
});

console.log('Worker esperando trabajos...');

recommendationsQueue.process(async (job) => {
  console.log(`Procesando trabajo ID: ${job.id} con datos:`, job.data);
  const { propertyId, userId, purchaseRequestId } = job.data;

  try {
    const response = await axios.get(
      `${config.api_principal.url}/properties/recommendations/${propertyId}`
    );
        
    const { property, candidates } = response.data;
        
    console.log(`Propiedad: ${property.name}`);
    console.log(`Encontradas ${candidates.length} propiedades candidatas`);
        
    if (candidates.length === 0) {
      console.log(`No hay recomendaciones disponibles para la propiedad ${propertyId}`);
      try {
        await axios.post(
          `${config.api_principal.url}/recommendations`,
          {
            purchaseRequestId: purchaseRequestId,
            recommendations: []
          }
        );
        console.log(`Sin recomendaciones guardado en DB para request: ${purchaseRequestId}`);
      } catch (callbackError) {
        console.error(`Error enviando callback vacío para request ${purchaseRequestId}:`, callbackError.message);
      }
      return { recommendations: [], message: 'No hay coincidencias con los criterios de búsqueda' };
    }
        
    const propertyCoords = await getCoordinates(property.location);
    if (!propertyCoords) {
      console.log(`No se pudieron obtener coordenadas de: ${property.location}`);
      return { recommendations: [], message: 'Error en geocoding' };
    }
        
    console.log(`Coordenadas: ${propertyCoords.latitude}, ${propertyCoords.longitude}`);
        
    const withDistances = await Promise.all(candidates.map(async (c) => {
      const coords = await getCoordinates(c.location);
      const distance = coords ? calculateDistance(
        propertyCoords.latitude,
        propertyCoords.longitude,
        coords.latitude,
        coords.longitude
      ) : Infinity;
            
      let priceInCLP = c.price;
      if (c.currency === 'UF') {
        priceInCLP = await convertUFToCLP(c.price);
      }
            
      return { property: c, distance, priceInCLP };
    }));
        
    const sorted = withDistances.sort((a, b) => {
      if (Math.abs(a.distance - b.distance) < 0.1) {
        return a.priceInCLP - b.priceInCLP;
      }
      return a.distance - b.distance;
    });
        
    //top 3
    const top3 = sorted.slice(0, 3).map(({ property: p, distance }) => ({
      id: p.id,
      name: p.name,
      price: p.price,
      location: p.location,
      distance: distance.toFixed(2) + ' km'
    }));
        
    console.log(`Trabajo ${job.id} completado con ${top3.length} recomendaciones`);
    try {
      await axios.post(
        `${config.api_principal.url}/recommendations`,
        {
          purchaseRequestId: purchaseRequestId,
          recommendations: top3
        }
      );
      console.log(`Recomendaciones guardadas en DB para request: ${purchaseRequestId}`);
    } catch (callbackError) {
      console.error(`Error enviando callback para request ${purchaseRequestId}:`, callbackError.message);
    }

    return { recommendations: top3 };
        
  } catch (error) {
    console.error(`Error procesando job ${job.id}:`, error.message);
    return { recommendations: [], message: error.message };
  }
});

recommendationsQueue.on('error', (error) => {
  console.error('Error en la cola:', error);
});