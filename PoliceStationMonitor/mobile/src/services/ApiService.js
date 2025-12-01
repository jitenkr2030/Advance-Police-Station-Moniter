/**
 * API Service
 * Handles all HTTP requests to the backend API
 */

import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';

const API_BASE_URL = 'http://localhost:3000/api';

class APIService {
  constructor() {
    this.client = axios.create({
      baseURL: API_BASE_URL,
      timeout: 30000,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    // Add request interceptor for authentication
    this.client.interceptors.request.use(
      async (config) => {
        const token = await AsyncStorage.getItem('authToken');
        if (token) {
          config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
      },
      (error) => Promise.reject(error)
    );

    // Add response interceptor for error handling
    this.client.interceptors.response.use(
      (response) => response.data,
      async (error) => {
        if (error.response?.status === 401) {
          // Token expired, logout user
          await AsyncStorage.removeItem('authToken');
          // Navigate to login (handled by app)
        }
        return Promise.reject(error.response?.data || error);
      }
    );
  }

  // Authentication
  async login(username, password, stationId) {
    return this.client.post('/auth/login', { username, password, stationId });
  }

  async refreshToken(refreshToken) {
    return this.client.post('/auth/refresh', { refreshToken });
  }

  // Devices
  async getDevices(params = {}) {
    return this.client.get('/devices', { params });
  }

  async getDevice(deviceId) {
    return this.client.get(`/devices/${deviceId}`);
  }

  async updateDevice(deviceId, data) {
    return this.client.patch(`/devices/${deviceId}`, data);
  }

  async deleteDevice(deviceId) {
    return this.client.delete(`/devices/${deviceId}`);
  }

  // Stations
  async getStations(params = {}) {
    return this.client.get('/stations', { params });
  }

  async getStation(stationId) {
    return this.client.get(`/stations/${stationId}`);
  }

  async createStation(data) {
    return this.client.post('/stations', data);
  }

  // Alerts
  async getAlerts(params = {}) {
    return this.client.get('/alerts', { params });
  }

  async acknowledgeAlert(alertId, userId) {
    return this.client.patch(`/alerts/${alertId}/acknowledge`, { userId });
  }

  async resolveAlert(alertId, userId) {
    return this.client.patch(`/alerts/${alertId}/resolve`, { userId });
  }

  // Events
  async getEvents(params = {}) {
    return this.client.get('/events', { params });
  }

  // Statistics
  async getStats(params = {}) {
    return this.client.get('/stats', { params });
  }

  // Health check
  async healthCheck() {
    return this.client.get('/health');
  }
}

export const ApiService = new APIService();
export default ApiService;
