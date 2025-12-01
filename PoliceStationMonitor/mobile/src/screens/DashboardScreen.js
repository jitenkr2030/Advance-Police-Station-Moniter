/**
 * Dashboard Screen
 * Main overview with real-time statistics and alerts
 */

import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  Dimensions,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { LineChart, PieChart } from 'react-native-chart-kit';
import { ApiService } from '../services/ApiService';
import { WebSocketService } from '../services/WebSocketService';

const screenWidth = Dimensions.get('window').width;

export default function DashboardScreen({ navigation }) {
  const [stats, setStats] = useState(null);
  const [recentAlerts, setRecentAlerts] = useState([]);
  const [refreshing, setRefreshing] = useState(false);
  const [realtimeMetrics, setRealtimeMetrics] = useState([]);

  useEffect(() => {
    fetchDashboardData();
    setupWebSocket();

    return () => {
      WebSocketService.off('alert:new');
      WebSocketService.off('metrics:update');
    };
  }, []);

  const setupWebSocket = () => {
    WebSocketService.on('alert:new', (alert) => {
      setRecentAlerts((prev) => [alert, ...prev.slice(0, 4)]);
    });

    WebSocketService.on('metrics:update', (data) => {
      setRealtimeMetrics((prev) => [...prev.slice(-9), data.metrics]);
    });
  };

  const fetchDashboardData = async () => {
    try {
      setRefreshing(true);
      const [statsData, alertsData] = await Promise.all([
        ApiService.getStats(),
        ApiService.getAlerts({ resolved: false, limit: 5 }),
      ]);
      
      setStats(statsData.data);
      setRecentAlerts(alertsData.data);
    } catch (error) {
      console.error('Dashboard fetch error:', error);
    } finally {
      setRefreshing(false);
    }
  };

  const getSeverityColor = (severity) => {
    const colors = {
      critical: '#F44336',
      high: '#FF9800',
      medium: '#FFC107',
      low: '#4CAF50',
    };
    return colors[severity] || '#9E9E9E';
  };

  const getStatusColor = (status) => {
    const colors = {
      online: '#4CAF50',
      offline: '#F44336',
      warning: '#FF9800',
      critical: '#E91E63',
    };
    return colors[status] || '#9E9E9E';
  };

  if (!stats) {
    return (
      <View style={styles.loadingContainer}>
        <Text>Loading dashboard...</Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={fetchDashboardData} />
      }
    >
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Police Station Monitor</Text>
        <Text style={styles.headerSubtitle}>Real-time Monitoring Dashboard</Text>
      </View>

      {/* Key Metrics */}
      <View style={styles.metricsGrid}>
        <View style={[styles.metricCard, { backgroundColor: '#2196F3' }]}>
          <Icon name="devices" size={32} color="#fff" />
          <Text style={styles.metricValue}>{stats.totalDevices}</Text>
          <Text style={styles.metricLabel}>Total Devices</Text>
        </View>

        <View style={[styles.metricCard, { backgroundColor: '#4CAF50' }]}>
          <Icon name="check-circle" size={32} color="#fff" />
          <Text style={styles.metricValue}>{stats.onlineDevices}</Text>
          <Text style={styles.metricLabel}>Online</Text>
        </View>

        <View style={[styles.metricCard, { backgroundColor: '#F44336' }]}>
          <Icon name="alert-circle" size={32} color="#fff" />
          <Text style={styles.metricValue}>{stats.criticalAlerts}</Text>
          <Text style={styles.metricLabel}>Critical Alerts</Text>
        </View>

        <View style={[styles.metricCard, { backgroundColor: '#9C27B0' }]}>
          <Icon name="map-marker" size={32} color="#fff" />
          <Text style={styles.metricValue}>{stats.totalStations}</Text>
          <Text style={styles.metricLabel}>Stations</Text>
        </View>
      </View>

      {/* Uptime Status */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>System Uptime</Text>
        <View style={styles.uptimeContainer}>
          <View style={styles.uptimeBar}>
            <View
              style={[
                styles.uptimeProgress,
                { width: `${stats.uptime}%`, backgroundColor: '#4CAF50' },
              ]}
            />
          </View>
          <Text style={styles.uptimeText}>{stats.uptime}%</Text>
        </View>
      </View>

      {/* Device Status Chart */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Device Status Distribution</Text>
        <PieChart
          data={[
            {
              name: 'Online',
              population: stats.onlineDevices,
              color: '#4CAF50',
              legendFontColor: '#7F7F7F',
            },
            {
              name: 'Offline',
              population: stats.offlineDevices,
              color: '#F44336',
              legendFontColor: '#7F7F7F',
            },
          ]}
          width={screenWidth - 40}
          height={180}
          chartConfig={{
            color: (opacity = 1) => `rgba(0, 0, 0, ${opacity})`,
          }}
          accessor="population"
          backgroundColor="transparent"
          paddingLeft="15"
          absolute
        />
      </View>

      {/* Recent Alerts */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Text style={styles.cardTitle}>Recent Alerts</Text>
          <TouchableOpacity onPress={() => navigation.navigate('Alerts')}>
            <Text style={styles.viewAllButton}>View All</Text>
          </TouchableOpacity>
        </View>

        {recentAlerts.map((alert, index) => (
          <View key={alert._id || index} style={styles.alertItem}>
            <View
              style={[
                styles.alertIndicator,
                { backgroundColor: getSeverityColor(alert.severity) },
              ]}
            />
            <View style={styles.alertContent}>
              <Text style={styles.alertMessage}>{alert.message}</Text>
              <Text style={styles.alertTime}>
                {new Date(alert.createdAt).toLocaleString()}
              </Text>
            </View>
            <Icon
              name={alert.acknowledged ? 'check-circle' : 'alert-circle'}
              size={24}
              color={alert.acknowledged ? '#4CAF50' : '#FF9800'}
            />
          </View>
        ))}

        {recentAlerts.length === 0 && (
          <Text style={styles.noDataText}>No active alerts</Text>
        )}
      </View>

      {/* Quick Actions */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Quick Actions</Text>
        <View style={styles.quickActions}>
          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => navigation.navigate('Devices')}
          >
            <Icon name="devices" size={28} color="#2196F3" />
            <Text style={styles.actionText}>View Devices</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => navigation.navigate('Stations')}
          >
            <Icon name="map-marker" size={28} color="#9C27B0" />
            <Text style={styles.actionText}>Stations</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => navigation.navigate('EventLogs')}
          >
            <Icon name="file-document" size={28} color="#FF9800" />
            <Text style={styles.actionText}>Event Logs</Text>
          </TouchableOpacity>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    backgroundColor: '#2196F3',
    padding: 20,
    paddingTop: 40,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#E3F2FD',
    marginTop: 4,
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: 10,
  },
  metricCard: {
    width: '48%',
    margin: '1%',
    padding: 15,
    borderRadius: 12,
    alignItems: 'center',
  },
  metricValue: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#fff',
    marginTop: 8,
  },
  metricLabel: {
    fontSize: 12,
    color: '#fff',
    marginTop: 4,
  },
  card: {
    backgroundColor: '#fff',
    margin: 10,
    padding: 15,
    borderRadius: 12,
    elevation: 2,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 15,
  },
  viewAllButton: {
    color: '#2196F3',
    fontSize: 14,
    fontWeight: '600',
  },
  uptimeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  uptimeBar: {
    flex: 1,
    height: 20,
    backgroundColor: '#E0E0E0',
    borderRadius: 10,
    overflow: 'hidden',
  },
  uptimeProgress: {
    height: '100%',
    borderRadius: 10,
  },
  uptimeText: {
    marginLeft: 10,
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
  },
  alertItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  alertIndicator: {
    width: 4,
    height: 40,
    borderRadius: 2,
    marginRight: 12,
  },
  alertContent: {
    flex: 1,
  },
  alertMessage: {
    fontSize: 14,
    color: '#333',
    marginBottom: 4,
  },
  alertTime: {
    fontSize: 12,
    color: '#999',
  },
  noDataText: {
    textAlign: 'center',
    color: '#999',
    paddingVertical: 20,
  },
  quickActions: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  actionButton: {
    alignItems: 'center',
    padding: 10,
  },
  actionText: {
    marginTop: 8,
    fontSize: 12,
    color: '#666',
  },
});
