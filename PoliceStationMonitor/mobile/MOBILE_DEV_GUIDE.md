# Mobile App Development Guide

## Overview

The Police Station Monitoring mobile app is built using **React Native** and provides real-time monitoring capabilities for police officers on the go. This guide will help you set up, develop, and deploy the mobile application.

---

## Prerequisites

### Development Environment

1. **Node.js 18+** and npm/yarn
2. **React Native CLI**
3. **Android Studio** (for Android development)
4. **Xcode** (for iOS development - macOS only)
5. **Java Development Kit (JDK) 11+**

### Installation

```bash
# Install React Native CLI
npm install -g react-native-cli

# Install dependencies
cd mobile
npm install

# iOS only - Install pods
cd ios
pod install
cd ..
```

---

## Project Structure

```
mobile/
├── android/              # Android native code
├── ios/                  # iOS native code
├── src/
│   ├── screens/          # Screen components
│   │   ├── DashboardScreen.js
│   │   ├── DevicesScreen.js
│   │   ├── AlertsScreen.js
│   │   ├── StationsScreen.js
│   │   └── ProfileScreen.js
│   ├── components/       # Reusable components
│   ├── services/         # API and WebSocket services
│   │   ├── ApiService.js
│   │   ├── WebSocketService.js
│   │   └── NotificationService.js
│   ├── navigation/       # Navigation configuration
│   ├── utils/            # Utility functions
│   └── assets/           # Images, fonts, etc.
├── App.js                # Root component
└── package.json
```

---

## Running the App

### Android

```bash
# Start Metro bundler
npm start

# Run on Android device/emulator
npm run android

# Or use React Native CLI
react-native run-android
```

### iOS

```bash
# Start Metro bundler
npm start

# Run on iOS simulator
npm run ios

# Or use React Native CLI
react-native run-ios
```

---

## Key Features

### 1. Real-time Dashboard
- Live device status updates
- System uptime monitoring
- Critical alerts display
- Interactive charts and graphs

### 2. Device Management
- View all monitored devices
- Filter by station, status, and type
- View detailed device metrics
- Remote device control

### 3. Alert System
- Real-time alert notifications
- Push notifications support
- Acknowledge and resolve alerts
- Alert history and filtering

### 4. Station Overview
- View all police stations
- Station-wise device counts
- Contact information
- Location on map

### 5. Event Logs
- Tamper-proof event tracking
- Filter by severity and type
- Export logs for evidence

---

## Configuration

### API Configuration

Edit `src/services/ApiService.js`:

```javascript
const API_BASE_URL = 'https://api.policemonitor.gov.in/api';
```

### WebSocket Configuration

Edit `src/services/WebSocketService.js`:

```javascript
const SOCKET_URL = 'wss://api.policemonitor.gov.in';
```

### Environment Variables

Create `.env` file:

```env
API_URL=https://api.policemonitor.gov.in
WS_URL=wss://api.policemonitor.gov.in
GOOGLE_MAPS_API_KEY=your_api_key_here
```

---

## Push Notifications

### Android Setup

1. Configure Firebase Cloud Messaging (FCM)
2. Download `google-services.json`
3. Place in `android/app/`

### iOS Setup

1. Configure Apple Push Notification Service (APNs)
2. Add capabilities in Xcode
3. Configure `GoogleService-Info.plist`

### Implementation

```javascript
import PushNotification from 'react-native-push-notification';

PushNotification.configure({
  onNotification: function (notification) {
    console.log('NOTIFICATION:', notification);
    // Handle notification
  },
  permissions: {
    alert: true,
    badge: true,
    sound: true,
  },
  popInitialNotification: true,
  requestPermissions: true,
});
```

---

## Building for Release

### Android APK/AAB

```bash
cd android

# Generate release APK
./gradlew assembleRelease

# Generate Android App Bundle (AAB) for Play Store
./gradlew bundleRelease

# Output locations:
# APK: android/app/build/outputs/apk/release/app-release.apk
# AAB: android/app/build/outputs/bundle/release/app-release.aab
```

### iOS IPA

1. Open `mobile/ios/PoliceMonitor.xcworkspace` in Xcode
2. Select "Generic iOS Device" or your device
3. Product → Archive
4. Distribute App → App Store Connect

---

## Testing

### Unit Tests

```bash
npm test
```

### Integration Tests

```bash
npm run test:integration
```

### E2E Tests (Detox)

```bash
# Build app for testing
detox build --configuration ios.sim.debug

# Run E2E tests
detox test --configuration ios.sim.debug
```

---

## Performance Optimization

### 1. Code Splitting

Use React.lazy for lazy loading:

```javascript
const DeviceDetailScreen = React.lazy(() => import('./screens/DeviceDetailScreen'));
```

### 2. Image Optimization

```javascript
import FastImage from 'react-native-fast-image';

<FastImage
  source={{ uri: imageUrl, priority: FastImage.priority.normal }}
  resizeMode={FastImage.resizeMode.contain}
/>
```

### 3. Memory Management

```javascript
useEffect(() => {
  const subscription = WebSocketService.on('alert:new', handleAlert);
  
  return () => {
    WebSocketService.off('alert:new', handleAlert);
  };
}, []);
```

---

## Common Issues and Solutions

### Issue: Metro bundler not starting

**Solution:**
```bash
npx react-native start --reset-cache
```

### Issue: Android build fails

**Solution:**
```bash
cd android
./gradlew clean
cd ..
npm run android
```

### Issue: iOS pod install fails

**Solution:**
```bash
cd ios
pod deintegrate
pod install
cd ..
```

### Issue: WebSocket connection fails

**Solution:**
- Check API_URL and WS_URL configuration
- Ensure server allows CORS for mobile app
- Verify SSL certificates for production

---

## Deployment Checklist

### Pre-deployment

- [ ] Update version in package.json
- [ ] Update version code in Android (build.gradle)
- [ ] Update version in iOS (Info.plist)
- [ ] Test all features on physical devices
- [ ] Run performance profiling
- [ ] Check memory leaks
- [ ] Verify push notifications
- [ ] Test offline functionality
- [ ] Update screenshots for stores

### Android Deployment

- [ ] Sign APK/AAB with release keystore
- [ ] Enable ProGuard/R8 for code obfuscation
- [ ] Test signed build thoroughly
- [ ] Upload to Google Play Console
- [ ] Update app listing
- [ ] Submit for review

### iOS Deployment

- [ ] Archive with release configuration
- [ ] Validate app in Xcode
- [ ] Upload to App Store Connect
- [ ] Fill app metadata
- [ ] Submit for review
- [ ] Monitor TestFlight feedback

---

## App Store Listing

### Google Play Store

**Title:** Police Station Monitor - Real-time Device Tracking

**Short Description:**
Official mobile app for monitoring police station devices, alerts, and security systems in real-time.

**Full Description:**
The Police Station Monitoring mobile app provides police officers and administrators with real-time visibility into all digital devices across police stations. Monitor CCTV systems, FIR terminals, biometric scanners, and more from your smartphone.

**Key Features:**
- Real-time device status monitoring
- Instant alert notifications
- Tamper-proof event logging
- Station-wise device management
- Interactive dashboards and analytics
- Secure authentication and encryption

### Apple App Store

Similar content adapted for iOS App Store guidelines.

---

## Security Best Practices

1. **Secure Storage**
   - Use Keychain (iOS) and Keystore (Android) for sensitive data
   - Never store credentials in plain text

2. **Network Security**
   - Always use HTTPS/WSS
   - Implement certificate pinning
   - Validate SSL certificates

3. **Code Obfuscation**
   - Enable ProGuard for Android
   - Use code obfuscation for iOS

4. **Authentication**
   - Implement biometric authentication
   - Use secure token storage
   - Auto-logout on inactivity

---

## Support and Resources

- **Documentation:** https://docs.policemonitor.gov.in/mobile
- **API Reference:** https://docs.policemonitor.gov.in/api
- **GitHub:** https://github.com/policemonitor/mobile
- **Support Email:** mobile-support@policemonitor.gov.in

---

**© 2025 Police Station Monitoring Platform. All rights reserved.**
