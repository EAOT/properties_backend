const axios = require('axios');
const config = require('../config/config')[process.env.NODE_ENV];

class JobMasterService {
  
  static async createJob(propertyId, userId, purchaseRequestId) {
    try {
      const response = await axios.post(`${config.api_workers}/job`, {
        propertyId,
        userId,
        purchaseRequestId
      });
      return { success: true, jobId: response.data.jobId };
    } catch (error) {
      console.error('Error creating job:', error.message);
      return { success: false, error: error.message };
    }
  }

  static async getJobStatus(jobId) {
    try {
      const response = await axios.get(`${config.api_workers}/job/${jobId}`);
      return { success: true, data: response.data };
    } catch (error) {
      console.error('Error getting job status:', error.message);
      return { success: false, error: error.message };
    }
  }

  static async checkHeartbeat() {
    try {
      const response = await axios.get(`${config.api_workers}/heartbeat`);
      return { success: true, status: response.data.status };
    } catch (error) {
      console.error('Error checking heartbeat:', error.message);
      return { success: false, error: error.message };
    }
  }
}

module.exports = JobMasterService;