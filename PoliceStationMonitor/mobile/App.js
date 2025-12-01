/**
 * Police Station Monitor Mobile App
 * Main Application Entry Point
 * 
 * Author: Matrix Agent
 * License: Proprietary
 */

import React, { useEffect, useState } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createStackNavigator } from '@react-navigation/stack';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { Alert, PermissionsAndroid, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Screens
import LoginScreen from './src/screens/LoginScreen';
import DashboardScreen from './src/screens/DashboardScreen';
import DevicesScreen from './src/screens/DevicesScreen';
import DeviceDetailScreen from './src/screens/DeviceDetailScreen';
import AlertsScreen from './src/screens/AlertsScreen';
import StationsScreen from './src/screens/StationsScreen';
import ProfileScreen from './src/screens/ProfileScreen';
import EventLogsScreen from './src/screens/EventLogsScreen';

// Services
import { WebSocketService } from './src/services/WebSocketService';
import { NotificationService } from './src/services/NotificationService';

const Tab = createBottomTabNavigator();
const Stack = createStackNavigator();

// Main tabs navigator
function MainTabs() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        tabBarIcon: ({ focused, color, size }) => {
          let iconName;

          if (route.name === 'Dashboard') {
            iconName = focused ? 'view-dashboard' : 'view-dashboard-outline';
          } else if (route.name === 'Devices') {
            iconName = focused ? 'devices' : 'devices';
          } else if (route.name === 'Alerts') {
            iconName = focused ? 'bell-alert' : 'bell-outline';
          } else if (route.name === 'Stations') {
            iconName = focused ? 'map-marker' : 'map-marker-outline';
          } else if (route.name === 'Profile') {
            iconName = focused ? 'account' : 'account-outline';
          }

          return <Icon name={iconName} size={size} color={color} />;
        },
        tabBarActiveTintColor: '#2196F3',
        tabBarInactiveTintColor: 'gray',
        headerShown: false,
      })}
    >
      <Tab.Screen name="Dashboard" component={DashboardScreen} />
      <Tab.Screen name="Devices" component={DevicesScreen} />
      <Tab.Screen name="Alerts" component={AlertsScreen} />
      <Tab.Screen name="Stations" component={StationsScreen} />
      <Tab.Screen name="Profile" component={ProfileScreen} />
    </Tab.Navigator>
  );
}

// Root navigator with authentication
function RootNavigator() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    checkAuthStatus();
    requestPermissions();
    initializeServices();
  }, []);

  const checkAuthStatus = async () => {
    try {
      const token = await AsyncStorage.getItem('authToken');
      if (token) {
        setIsAuthenticated(true);
      }
    } catch (error) {
      console.error('Auth check error:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const requestPermissions = async () => {
    if (Platform.OS === 'android') {
      try {
        await PermissionsAndroid.requestMultiple([
          PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
        ]);
      } catch (error) {
        console.error('Permission error:', error);
      }
    }
  };

  const initializeServices = async () => {
    try {
      await NotificationService.initialize();
      const token = await AsyncStorage.getItem('authToken');
      if (token) {
        WebSocketService.connect(token);
      }
    } catch (error) {
      console.error('Service initialization error:', error);
    }
  };

  if (isLoading) {
    return null; // Show splash screen
  }

  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      {!isAuthenticated ? (
        <Stack.Screen name="Login" component={LoginScreen} />
      ) : (
        <>
          <Stack.Screen name="Main" component={MainTabs} />
          <Stack.Screen 
            name="DeviceDetail" 
            component={DeviceDetailScreen}
            options={{ headerShown: true, title: 'Device Details' }}
          />
          <Stack.Screen 
            name="EventLogs" 
            component={EventLogsScreen}
            options={{ headerShown: true, title: 'Event Logs' }}
          />
        </>
      )}
    </Stack.Navigator>
  );
}

export default function App() {
  return (
    <NavigationContainer>
      <RootNavigator />
    </NavigationContainer>
  );
}
