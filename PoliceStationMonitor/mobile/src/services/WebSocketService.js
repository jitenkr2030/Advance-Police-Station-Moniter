/**
 * WebSocket Service
 * Manages real-time WebSocket connection using Socket.io
 */

import io from 'socket.io-client';
import AsyncStorage from '@react-native-async-storage/async-storage';

const SOCKET_URL = 'ws://localhost:3000';

class WebSocketServiceClass {
  constructor() {
    this.socket = null;
    this.isConnected = false;
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 10;
    this.listeners = {};
  }

  connect(token) {
    if (this.socket && this.isConnected) {
      console.log('Socket already connected');
      return;
    }

    this.socket = io(SOCKET_URL, {
      transports: ['websocket'],
      auth: { token },
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      reconnectionAttempts: this.maxReconnectAttempts,
    });

    this.setupEventHandlers();
  }

  setupEventHandlers() {
    this.socket.on('connect', () => {
      console.log('WebSocket connected');
      this.isConnected = true;
      this.reconnectAttempts = 0;
      this.emit('connection', { connected: true });
    });

    this.socket.on('disconnect', (reason) => {
      console.log('WebSocket disconnected:', reason);
      this.isConnected = false;
      this.emit('connection', { connected: false });
    });

    this.socket.on('error', (error) => {
      console.error('WebSocket error:', error);
      this.emit('error', error);
    });

    this.socket.on('reconnect_attempt', () => {
      this.reconnectAttempts++;
      console.log(`Reconnection attempt ${this.reconnectAttempts}`);
    });

    this.socket.on('reconnect_failed', () => {
      console.error('WebSocket reconnection failed');
      this.emit('reconnect_failed');
    });

    // Device events
    this.socket.on('device:status', (data) => {
      this.emit('device:status', data);
    });

    this.socket.on('metrics:update', (data) => {
      this.emit('metrics:update', data);
    });

    // Alert events
    this.socket.on('alert:new', (data) => {
      this.emit('alert:new', data);
    });

    this.socket.on('event:critical', (data) => {
      this.emit('event:critical', data);
    });

    // Command results
    this.socket.on('command:result', (data) => {
      this.emit('command:result', data);
    });

    this.socket.on('file:result', (data) => {
      this.emit('file:result', data);
    });
  }

  disconnect() {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
      this.isConnected = false;
    }
  }

  // Event listener management
  on(event, callback) {
    if (!this.listeners[event]) {
      this.listeners[event] = [];
    }
    this.listeners[event].push(callback);
  }

  off(event, callback) {
    if (!this.listeners[event]) return;

    if (callback) {
      this.listeners[event] = this.listeners[event].filter(
        (cb) => cb !== callback
      );
    } else {
      delete this.listeners[event];
    }
  }

  emit(event, data) {
    if (this.listeners[event]) {
      this.listeners[event].forEach((callback) => callback(data));
    }
  }

  // Send events to server
  send(event, data) {
    if (this.socket && this.isConnected) {
      this.socket.emit(event, data);
    } else {
      console.warn('Socket not connected, cannot send event:', event);
    }
  }

  // Heartbeat
  sendHeartbeat(deviceId) {
    this.send('heartbeat', {
      deviceId,
      timestamp: new Date(),
    });
  }

  // Remote commands
  executeCommand(deviceId, command, args, requestId) {
    this.send('command:execute', {
      deviceId,
      command,
      args,
      requestId,
    });
  }

  requestFile(deviceId, filePath, requestId) {
    this.send('file:request', {
      deviceId,
      filePath,
      requestId,
    });
  }

  // Connection status
  getConnectionStatus() {
    return {
      isConnected: this.isConnected,
      reconnectAttempts: this.reconnectAttempts,
    };
  }
}

export const WebSocketService = new WebSocketServiceClass();
export default WebSocketService;
