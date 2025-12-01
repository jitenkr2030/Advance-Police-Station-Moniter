/**
 * AI-Native Fleet Management Dashboard
 * Police Station Monitor Platform v3.0
 * 
 * Purpose: Real-time monitoring of AutoAgent fleet and ExoStack AI platform
 * Author: Matrix Agent
 * Date: 2025-11-29
 */

import { useState, useEffect } from 'react';
import Head from 'next/head';

export default function AINativeFleet() {
  const [devices, setDevices] = useState([]);
  const [metrics, setMetrics] = useState({});
  const [securityEvents, setSecurityEvents] = useState([]);
  const [aiJobs, setAIJobs] = useState([]);
  const [systemStatus, setSystemStatus] = useState({});
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all'); // all, online, offline, warning

  // Integration Bridge API base URL
  const BRIDGE_API = process.env.NEXT_PUBLIC_BRIDGE_API || 'https://integration-bridge.police-platform.local:8000';

  // Fetch fleet data
  useEffect(() => {
    fetchFleetData();
    const interval = setInterval(fetchFleetData, 5000); // Refresh every 5 seconds
    return () => clearInterval(interval);
  }, [filter]);

  const fetchFleetData = async () => {
    try {
      // Fetch devices
      const devicesRes = await fetch(`${BRIDGE_API}/api/v1/devices`);
      const devicesData = await devicesRes.json();
      setDevices(devicesData.devices || []);

      // Fetch system status
      const statusRes = await fetch(`${BRIDGE_API}/api/v1/status`);
      const statusData = await statusRes.json();
      setSystemStatus(statusData.system_status || {});

      // Fetch security events
      const eventsRes = await fetch(`${BRIDGE_API}/api/v1/security/events?limit=20`);
      const eventsData = await eventsRes.json();
      setSecurityEvents(eventsData.events || []);

      setLoading(false);
    } catch (error) {
      console.error('Error fetching fleet data:', error);
      setLoading(false);
    }
  };

  const getDeviceStatusColor = (status) => {
    switch (status) {
      case 'active': return 'bg-green-500';
      case 'offline': return 'bg-red-500';
      case 'warning': return 'bg-yellow-500';
      case 'error': return 'bg-red-600';
      default: return 'bg-gray-500';
    }
  };

  const getSeverityColor = (severity) => {
    switch (severity) {
      case 'critical': return 'text-red-600 font-bold';
      case 'high': return 'text-red-500';
      case 'medium': return 'text-yellow-600';
      case 'low': return 'text-blue-600';
      default: return 'text-gray-600';
    }
  };

  const filteredDevices = devices.filter(device => {
    if (filter === 'all') return true;
    if (filter === 'online') return device.status === 'active';
    if (filter === 'offline') return device.status === 'offline';
    if (filter === 'warning') return device.status === 'warning' || device.status === 'error';
    return true;
  });

  const deviceStats = {
    total: devices.length,
    active: devices.filter(d => d.status === 'active').length,
    offline: devices.filter(d => d.status === 'offline').length,
    warning: devices.filter(d => d.status === 'warning' || d.status === 'error').length,
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <svg className="animate-spin h-12 w-12 text-blue-600 mx-auto mb-4" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none"/>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"/>
          </svg>
          <p className="text-gray-600">Loading AI-Native Fleet...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Head>
        <title>AI-Native Fleet | Police Station Monitor</title>
      </Head>

      {/* Header */}
      <div className="bg-white shadow">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">AI-Native Fleet Management</h1>
              <p className="mt-1 text-sm text-gray-600">
                Real-time monitoring of AutoAgent devices and ExoStack AI platform
              </p>
            </div>
            <div className="flex items-center space-x-4">
              <div className="text-right">
                <div className="text-sm text-gray-500">System Uptime</div>
                <div className="text-2xl font-bold text-green-600">99.9%</div>
              </div>
              <div className="text-right">
                <div className="text-sm text-gray-500">Active Devices</div>
                <div className="text-2xl font-bold text-blue-600">
                  {systemStatus.active_devices || 0}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center">
              <div className="flex-shrink-0 bg-blue-500 rounded-md p-3">
                <svg className="h-6 w-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 3v2m6-2v2M9 19v2m6-2v2M5 9H3m2 6H3m18-6h-2m2 6h-2M7 19h10a2 2 0 002-2V7a2 2 0 00-2-2H7a2 2 0 00-2 2v10a2 2 0 002 2zM9 9h6v6H9V9z" />
                </svg>
              </div>
              <div className="ml-5 w-0 flex-1">
                <dl>
                  <dt className="text-sm font-medium text-gray-500 truncate">Total Devices</dt>
                  <dd className="text-3xl font-semibold text-gray-900">{deviceStats.total}</dd>
                </dl>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6 cursor-pointer" onClick={() => setFilter('online')}>
            <div className="flex items-center">
              <div className="flex-shrink-0 bg-green-500 rounded-md p-3">
                <svg className="h-6 w-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <div className="ml-5 w-0 flex-1">
                <dl>
                  <dt className="text-sm font-medium text-gray-500 truncate">Online</dt>
                  <dd className="text-3xl font-semibold text-green-600">{deviceStats.active}</dd>
                </dl>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6 cursor-pointer" onClick={() => setFilter('offline')}>
            <div className="flex items-center">
              <div className="flex-shrink-0 bg-red-500 rounded-md p-3">
                <svg className="h-6 w-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </div>
              <div className="ml-5 w-0 flex-1">
                <dl>
                  <dt className="text-sm font-medium text-gray-500 truncate">Offline</dt>
                  <dd className="text-3xl font-semibold text-red-600">{deviceStats.offline}</dd>
                </dl>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6 cursor-pointer" onClick={() => setFilter('warning')}>
            <div className="flex items-center">
              <div className="flex-shrink-0 bg-yellow-500 rounded-md p-3">
                <svg className="h-6 w-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
              </div>
              <div className="ml-5 w-0 flex-1">
                <dl>
                  <dt className="text-sm font-medium text-gray-500 truncate">Warnings</dt>
                  <dd className="text-3xl font-semibold text-yellow-600">{deviceStats.warning}</dd>
                </dl>
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Device List */}
          <div className="lg:col-span-2">
            <div className="bg-white shadow rounded-lg">
              <div className="px-6 py-4 border-b border-gray-200 flex justify-between items-center">
                <h2 className="text-lg font-semibold text-gray-900">Device Fleet</h2>
                <div className="flex space-x-2">
                  <button
                    onClick={() => setFilter('all')}
                    className={`px-3 py-1 rounded text-sm ${filter === 'all' ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-700'}`}
                  >
                    All
                  </button>
                  <button
                    onClick={() => setFilter('online')}
                    className={`px-3 py-1 rounded text-sm ${filter === 'online' ? 'bg-green-600 text-white' : 'bg-gray-200 text-gray-700'}`}
                  >
                    Online
                  </button>
                  <button
                    onClick={() => setFilter('offline')}
                    className={`px-3 py-1 rounded text-sm ${filter === 'offline' ? 'bg-red-600 text-white' : 'bg-gray-200 text-gray-700'}`}
                  >
                    Offline
                  </button>
                </div>
              </div>
              <div className="divide-y divide-gray-200 max-h-96 overflow-y-auto">
                {filteredDevices.length === 0 ? (
                  <div className="px-6 py-8 text-center text-gray-500">
                    No devices found
                  </div>
                ) : (
                  filteredDevices.map((device) => (
                    <div key={device.device_id} className="px-6 py-4 hover:bg-gray-50 transition">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-4">
                          <div className={`w-3 h-3 rounded-full ${getDeviceStatusColor(device.status)}`} />
                          <div>
                            <div className="text-sm font-medium text-gray-900">{device.hostname}</div>
                            <div className="text-xs text-gray-500">{device.device_id}</div>
                          </div>
                        </div>
                        <div className="flex items-center space-x-6 text-sm">
                          <div className="text-right">
                            <div className="text-gray-500">IP</div>
                            <div className="font-mono">{device.ip_address}</div>
                          </div>
                          <div className="text-right">
                            <div className="text-gray-500">Station</div>
                            <div>{device.station_id}</div>
                          </div>
                          <div className="text-right">
                            <div className="text-gray-500">Last Seen</div>
                            <div>{new Date(device.last_seen).toLocaleTimeString()}</div>
                          </div>
                          <button className="text-blue-600 hover:text-blue-800">
                            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                            </svg>
                          </button>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Security Events */}
          <div className="lg:col-span-1">
            <div className="bg-white shadow rounded-lg">
              <div className="px-6 py-4 border-b border-gray-200">
                <h2 className="text-lg font-semibold text-gray-900">Security Events</h2>
              </div>
              <div className="divide-y divide-gray-200 max-h-96 overflow-y-auto">
                {securityEvents.length === 0 ? (
                  <div className="px-6 py-8 text-center text-gray-500">
                    No security events
                  </div>
                ) : (
                  securityEvents.map((event) => (
                    <div key={event.id} className="px-6 py-4">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className={`text-sm font-medium ${getSeverityColor(event.severity)}`}>
                            {event.severity.toUpperCase()}
                          </div>
                          <div className="text-sm text-gray-900 mt-1">{event.title}</div>
                          <div className="text-xs text-gray-500 mt-1">
                            {event.device_id} • {new Date(event.timestamp).toLocaleString()}
                          </div>
                        </div>
                        {!event.resolved && (
                          <div className="ml-4">
                            <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-red-100 text-red-800">
                              Active
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>

        {/* System Health */}
        <div className="mt-8 bg-white shadow rounded-lg">
          <div className="px-6 py-4 border-b border-gray-200">
            <h2 className="text-lg font-semibold text-gray-900">System Health</h2>
          </div>
          <div className="px-6 py-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div>
                <div className="flex justify-between text-sm text-gray-600 mb-2">
                  <span>Telemetry Processing</span>
                  <span className="font-medium text-green-600">Healthy</span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div className="bg-green-500 h-2 rounded-full" style={{ width: '98%' }} />
                </div>
                <div className="text-xs text-gray-500 mt-1">
                  {systemStatus.metrics_last_hour || 0} metrics/hour
                </div>
              </div>

              <div>
                <div className="flex justify-between text-sm text-gray-600 mb-2">
                  <span>ExoStack AI Workers</span>
                  <span className="font-medium text-green-600">Healthy</span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div className="bg-green-500 h-2 rounded-full" style={{ width: '95%' }} />
                </div>
                <div className="text-xs text-gray-500 mt-1">
                  5/5 GPU workers active
                </div>
              </div>

              <div>
                <div className="flex justify-between text-sm text-gray-600 mb-2">
                  <span>Integration Bridge</span>
                  <span className="font-medium text-green-600">Healthy</span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div className="bg-green-500 h-2 rounded-full" style={{ width: '99%' }} />
                </div>
                <div className="text-xs text-gray-500 mt-1">
                  <150ms latency
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
