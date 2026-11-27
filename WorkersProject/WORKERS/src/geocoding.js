const axios = require('axios');

const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));

function simplifyAddress(address) {
  const parts = address.split(',').map(p => p.trim());
    
  if (parts.length > 2) {
    return `${parts[0]}, ${parts[parts.length - 1]}`;
  }
    
  return address;
}

async function getCoordinates(address) {
  try {
    await delay(1000);
        
    const simplifiedAddress = simplifyAddress(address);
    console.log(`Geocoding: "${simplifiedAddress}" (original: "${address}")`);
        
    const response = await axios.get('https://geocode.maps.co/search', {
      params: { 
        q: simplifiedAddress,
        api_key: process.env.GEOCODING_API_KEY
      },
      timeout: 5000
    });

    console.log(`Geocoding response status: ${response.status}, results: ${response.data?.length || 0}`);

    if (response.data && response.data.length > 0) {
      const { lat, lon } = response.data[0];
      console.log(`✓ Coordenadas encontradas: lat=${lat}, lon=${lon}`);
      return { latitude: parseFloat(lat), longitude: parseFloat(lon) };
    }

    console.log(`✗ No se encontraron coordenadas para: "${address}"`);
    return null;

  } catch (error) {
    console.error(`✗ Error geocoding "${address}":`, error.response?.data || error.message || error);
    return null;
  }
}

function calculateDistance(lat1, lon1, lat2, lon2) {
  const R = 6371; //radio de la Tierra en km
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
        Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c; //distancia en km
}

module.exports = { getCoordinates, calculateDistance };