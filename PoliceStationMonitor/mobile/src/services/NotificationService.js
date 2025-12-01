/**
 * Notification Service
 * Handles push notifications and local notifications
 */

import PushNotification from 'react-native-push-notification';
import { Platform } from 'react-native';

class NotificationServiceClass {
  constructor() {
    this.isConfigured = false;
  }

  async initialize() {
    if (this.isConfigured) {
      return;
    }

    PushNotification.configure({
      // Called when token is generated
      onRegister: (token) => {
        console.log('Push token:', token);
        this.deviceToken = token.token;
      },

      // Called when a remote or local notification is opened
      onNotification: (notification) => {
        console.log('Notification:', notification);
        this.handleNotification(notification);
      },

      // Called when the user fails to register for remote notifications
      onRegistrationError: (error) => {
        console.error('Push registration error:', error);
      },

      // iOS only
      permissions: {
        alert: true,
        badge: true,
        sound: true,
      },

      popInitialNotification: true,
      requestPermissions: Platform.OS === 'ios',
    });

    this.createChannels();
    this.isConfigured = true;
  }

  createChannels() {
    PushNotification.createChannel(
      {
        channelId: 'critical-alerts',
        channelName: 'Critical Alerts',
        channelDescription: 'Critical system alerts requiring immediate attention',
        playSound: true,
        soundName: 'default',
        importance: 5,
        vibrate: true,
      },
      (created) => console.log(`Critical channel created: ${created}`)
    );

    PushNotification.createChannel(
      {
        channelId: 'device-alerts',
        channelName: 'Device Alerts',
        channelDescription: 'Device status and monitoring alerts',
        playSound: true,
        soundName: 'default',
        importance: 4,
        vibrate: true,
      },
      (created) => console.log(`Device channel created: ${created}`)
    );

    PushNotification.createChannel(
      {
        channelId: 'general',
        channelName: 'General Notifications',
        channelDescription: 'General system notifications',
        playSound: false,
        importance: 3,
      },
      (created) => console.log(`General channel created: ${created}`)
    );
  }

  handleNotification(notification) {
    // Handle notification tap
    if (notification.userInteraction) {
      console.log('User tapped notification');
      
      // Navigate to appropriate screen based on notification data
      if (notification.data) {
        const { type, deviceId, alertId } = notification.data;
        
        // Emit event for app to handle navigation
        if (this.onNotificationTap) {
          this.onNotificationTap({ type, deviceId, alertId });
        }
      }
    }

    // Required on iOS only
    notification.finish(PushNotification.FetchResult.NoData);
  }

  // Show local notification
  showLocalNotification(title, message, data = {}, channelId = 'general') {
    PushNotification.localNotification({
      channelId,
      title,
      message,
      playSound: true,
      soundName: 'default',
      userInfo: data,
      vibrate: true,
      priority: 'high',
      visibility: 'public',
    });
  }

  // Show critical alert notification
  showCriticalAlert(title, message, data = {}) {
    this.showLocalNotification(title, message, data, 'critical-alerts');
  }

  // Show device alert notification
  showDeviceAlert(title, message, data = {}) {
    this.showLocalNotification(title, message, data, 'device-alerts');
  }

  // Cancel all notifications
  cancelAllNotifications() {
    PushNotification.cancelAllLocalNotifications();
  }

  // Cancel specific notification
  cancelNotification(notificationId) {
    PushNotification.cancelLocalNotification(notificationId);
  }

  // Get badge count
  getBadgeCount(callback) {
    PushNotification.getApplicationIconBadgeNumber(callback);
  }

  // Set badge count
  setBadgeCount(count) {
    PushNotification.setApplicationIconBadgeNumber(count);
  }

  // Clear badge
  clearBadge() {
    this.setBadgeCount(0);
  }

  // Check notification permissions
  async checkPermissions() {
    return new Promise((resolve) => {
      PushNotification.checkPermissions((permissions) => {
        resolve(permissions);
      });
    });
  }

  // Request notification permissions
  async requestPermissions() {
    return new Promise((resolve) => {
      PushNotification.requestPermissions((permissions) => {
        resolve(permissions);
      });
    });
  }

  // Set notification tap handler
  setNotificationTapHandler(handler) {
    this.onNotificationTap = handler;
  }

  // Get device token for push notifications
  getDeviceToken() {
    return this.deviceToken;
  }

  // Abandon permissions (iOS only)
  abandonPermissions() {
    PushNotification.abandonPermissions();
  }
}

export const NotificationService = new NotificationServiceClass();
export default NotificationService;
