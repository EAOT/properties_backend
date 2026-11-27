const axios = require('axios');

class UFService {
  async getUF() {
    try {
      const response = await axios.get('https://mindicador.cl/api/uf');
      return response.data.serie[0].valor;
    } catch (error) {
      console.error("Error obteniendo la UF", error.message);
      throw new Error('No se pudo obtener la UF');
    }
  }

  async convertUFToCLP(ufAmount) {
    const ufValue = await this.getUF();
    return Math.round(ufAmount * ufValue);
  }

  calculateVisitPrice(propertyPrice, currency) {
    return propertyPrice*0.1;
  }
}

module.exports = new UFService();