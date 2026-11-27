const newrelic = require('newrelic');

class NewRelicTraceService {
  /**
   * Inicia una transacción personalizada
   * @param {string} name - Nombre de la transacción (ej: 'PurchaseFlow', 'AuctionFlow')
   * @param {Function} callback - Función que ejecuta la lógica del flujo
   * @returns {Promise} - Resultado de la función callback
   */
  static async startCustomTransaction(name, callback) {
    return newrelic.startBackgroundTransaction(name, async () => {
      const transaction = newrelic.getTransaction();
      try {
        const result = await callback(transaction);
        return result;
      } catch (error) {
        newrelic.noticeError(error, {
          transactionName: name,
          errorType: error.name,
          errorMessage: error.message
        });
        throw error;
      }
    });
  }

  static async createSegment(name, record, callback) {
    return newrelic.startSegment(name, record, callback);
  }

  static recordCustomEvent(eventType, attributes) {
    newrelic.recordCustomEvent(eventType, attributes);
  }

  static addCustomAttributes(attributes) {
    Object.keys(attributes).forEach(key => {
      newrelic.addCustomAttribute(key, attributes[key]);
    });
  }

  static recordMetric(name, value) {
    newrelic.recordMetric(name, value);
  }

  static async tracePurchaseFlow(flowData, callback) {
    const startTime = Date.now();
    
    return this.startCustomTransaction('PurchaseFlow/Complete', async (transaction) => {
      this.addCustomAttributes({
        'flow.type': 'purchase',
        'flow.propertyId': flowData.propertyId,
        'flow.userId': flowData.userId || 'anonymous',
        'flow.amount': flowData.amount,
        'flow.operation': flowData.operation || 'BUY'
      });

      try {
        const result = await callback(transaction);
        
        const duration = Date.now() - startTime;
        this.recordCustomEvent('PurchaseFlowCompleted', {
          propertyId: flowData.propertyId,
          userId: flowData.userId,
          amount: flowData.amount,
          duration: duration,
          status: 'success',
          operation: flowData.operation || 'BUY'
        });

        this.recordMetric('Custom/PurchaseFlow/Duration', duration);
        this.recordMetric('Custom/PurchaseFlow/Success', 1);

        return result;
      } catch (error) {
        const duration = Date.now() - startTime;
        this.recordCustomEvent('PurchaseFlowFailed', {
          propertyId: flowData.propertyId,
          userId: flowData.userId,
          duration: duration,
          error: error.message,
          status: 'failed'
        });

        this.recordMetric('Custom/PurchaseFlow/Duration', duration);
        this.recordMetric('Custom/PurchaseFlow/Failed', 1);

        throw error;
      }
    });
  }

  static async traceAuctionFlow(flowData, callback) {
    const startTime = Date.now();
    
    return this.startCustomTransaction('AuctionFlow/Complete', async (transaction) => {
      this.addCustomAttributes({
        'flow.type': 'auction',
        'flow.auctionId': flowData.auctionId,
        'flow.propertyId': flowData.propertyId,
        'flow.groupId': flowData.groupId,
        'flow.action': flowData.action
      });

      try {
        const result = await callback(transaction);
        
        const duration = Date.now() - startTime;
        this.recordCustomEvent('AuctionFlowCompleted', {
          auctionId: flowData.auctionId,
          propertyId: flowData.propertyId,
          groupId: flowData.groupId,
          action: flowData.action,
          duration: duration,
          status: 'success'
        });

        this.recordMetric('Custom/AuctionFlow/Duration', duration);
        this.recordMetric('Custom/AuctionFlow/Success', 1);

        return result;
      } catch (error) {
        const duration = Date.now() - startTime;
        this.recordCustomEvent('AuctionFlowFailed', {
          auctionId: flowData.auctionId,
          propertyId: flowData.propertyId,
          action: flowData.action,
          duration: duration,
          error: error.message,
          status: 'failed'
        });

        this.recordMetric('Custom/AuctionFlow/Duration', duration);
        this.recordMetric('Custom/AuctionFlow/Failed', 1);

        throw error;
      }
    });
  }

  static async tracePaymentValidation(callback) {
    return this.createSegment('Payment/Validation', true, async () => {
      const startTime = Date.now();
      try {
        const result = await callback();
        this.recordMetric('Custom/Payment/ValidationTime', Date.now() - startTime);
        return result;
      } catch (error) {
        this.recordMetric('Custom/Payment/ValidationError', 1);
        throw error;
      }
    });
  }

  static async tracePropertyUpdate(callback) {
    return this.createSegment('Property/Update', true, async () => {
      const startTime = Date.now();
      try {
        const result = await callback();
        this.recordMetric('Custom/Property/UpdateTime', Date.now() - startTime);
        return result;
      } catch (error) {
        this.recordMetric('Custom/Property/UpdateError', 1);
        throw error;
      }
    });
  }

  static async traceJobCreation(callback) {
    return this.createSegment('Job/Recommendations', true, async () => {
      const startTime = Date.now();
      try {
        const result = await callback();
        this.recordMetric('Custom/Job/CreationTime', Date.now() - startTime);
        return result;
      } catch (error) {
        this.recordMetric('Custom/Job/CreationError', 1);
        throw error;
      }
    });
  }

  static async traceEmailSend(callback) {
    return this.createSegment('Email/Send', true, async () => {
      const startTime = Date.now();
      try {
        const result = await callback();
        this.recordMetric('Custom/Email/SendTime', Date.now() - startTime);
        return result;
      } catch (error) {
        this.recordMetric('Custom/Email/SendError', 1);
        throw error;
      }
    });
  }
}

module.exports = NewRelicTraceService;
