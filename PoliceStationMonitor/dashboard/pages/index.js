/**
 * Police Station Monitoring Dashboard - Main Dashboard Page
 * Author: Matrix Agent
 */

import { useState, useEffect } from 'react';
import {
  Box,
  Grid,
  Card,
  CardContent,
  Typography,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
  IconButton,
  Button
} from '@mui/material';
import {
  Computer,
  Videocam,
  Fingerprint,
  Router,
  Warning,
  CheckCircle,
  Error,
  Refresh
} from '@mui/icons-material';
import { LineChart, Line, BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { io } from 'socket.io-client';
import axios from 'axios';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';

export default function Dashboard() {
  const [stats, setStats] = useState({
    totalDevices: 0,
    onlineDevices: 0,
    offlineDevices: 0,
    criticalAlerts: 0,
    totalStations: 0,
    uptime: 0
  });
  
  const [devices, setDevices] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [socket, setSocket] = useState(null);
  const [loading, setLoading] = useState(true);

  // Initialize WebSocket connection
  useEffect(() => {
    const newSocket = io(API_URL);
    setSocket(newSocket);

    newSocket.on('connect', () => {
      console.log('Connected to server');
    });

    newSocket.on('device:status', (data) => {
      setDevices(prev => 
        prev.map(device => 
          device.deviceId === data.deviceId 
            ? { ...device, status: data.status }
            : device
        )
      );
    });

    newSocket.on('metrics:update', (data) => {
      setDevices(prev =>
        prev.map(device =>
          device.deviceId === data.deviceId
            ? { ...device, metrics: data.metrics }
            : device
        )
      );
    });

    newSocket.on('alert:new', (alert) => {
      setAlerts(prev => [alert, ...prev].slice(0, 10));
    });

    return () => newSocket.close();
  }, []);

  // Fetch initial data
  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [statsRes, devicesRes, alertsRes] = await Promise.all([
        axios.get(`${API_URL}/api/stats`),
        axios.get(`${API_URL}/api/devices?limit=50`),
        axios.get(`${API_URL}/api/alerts?resolved=false&limit=10`)
      ]);

      setStats(statsRes.data.data);
      setDevices(devicesRes.data.data);
      setAlerts(alertsRes.data.data);
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  };

  const getDeviceIcon = (type) => {
    switch (type) {
      case 'CCTV':
      case 'DVR':
      case 'NVR':
        return <Videocam />;
      case 'BIOMETRIC':
        return <Fingerprint />;
      case 'ROUTER':
        return <Router />;
      default:
        return <Computer />;
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'online':
        return 'success';
      case 'offline':
        return 'error';
      case 'warning':
        return 'warning';
      case 'critical':
        return 'error';
      default:
        return 'default';
    }
  };

  const getSeverityColor = (severity) => {
    switch (severity) {
      case 'critical':
        return '#d32f2f';
      case 'high':
        return '#f57c00';
      case 'medium':
        return '#fbc02d';
      case 'low':
        return '#388e3c';
      default:
        return '#757575';
    }
  };

  const deviceTypeData = devices.reduce((acc, device) => {
    const existing = acc.find(item => item.name === device.deviceType);
    if (existing) {
      existing.value++;
    } else {
      acc.push({ name: device.deviceType, value: 1 });
    }
    return acc;
  }, []);

  const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884D8', '#82CA9D'];

  return (
    <Box sx={{ p: 3 }}>
      {/* Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h4" component="h1">
          🚨 Police Station Monitoring Dashboard
        </Typography>
        <Button
          variant="outlined"
          startIcon={<Refresh />}
          onClick={fetchData}
          disabled={loading}
        >
          Refresh
        </Button>
      </Box>

      {/* Stats Cards */}
      <Grid container spacing={3} sx={{ mb: 3 }}>
        <Grid item xs={12} sm={6} md={2.4}>
          <Card>
            <CardContent>
              <Typography color="textSecondary" gutterBottom>
                Total Devices
              </Typography>
              <Typography variant="h4">
                {stats.totalDevices}
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} sm={6} md={2.4}>
          <Card sx={{ bgcolor: '#e8f5e9' }}>
            <CardContent>
              <Typography color="textSecondary" gutterBottom>
                Online Devices
              </Typography>
              <Typography variant="h4" sx={{ color: '#2e7d32' }}>
                {stats.onlineDevices}
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} sm={6} md={2.4}>
          <Card sx={{ bgcolor: '#ffebee' }}>
            <CardContent>
              <Typography color="textSecondary" gutterBottom>
                Offline Devices
              </Typography>
              <Typography variant="h4" sx={{ color: '#c62828' }}>
                {stats.offlineDevices}
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} sm={6} md={2.4}>
          <Card sx={{ bgcolor: '#fff3e0' }}>
            <CardContent>
              <Typography color="textSecondary" gutterBottom>
                Critical Alerts
              </Typography>
              <Typography variant="h4" sx={{ color: '#e65100' }}>
                {stats.criticalAlerts}
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} sm={6} md={2.4}>
          <Card>
            <CardContent>
              <Typography color="textSecondary" gutterBottom>
                System Uptime
              </Typography>
              <Typography variant="h4" sx={{ color: '#1976d2' }}>
                {stats.uptime}%
              </Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Charts */}
      <Grid container spacing={3} sx={{ mb: 3 }}>
        <Grid item xs={12} md={8}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Device Status Overview
              </Typography>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={deviceTypeData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" />
                  <YAxis />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="value" fill="#8884d8" />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} md={4}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Device Distribution
              </Typography>
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={deviceTypeData}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                    outerRadius={80}
                    fill="#8884d8"
                    dataKey="value"
                  >
                    {deviceTypeData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Recent Alerts */}
      <Grid container spacing={3} sx={{ mb: 3 }}>
        <Grid item xs={12}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                🚨 Recent Alerts
              </Typography>
              <TableContainer>
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableCell>Severity</TableCell>
                      <TableCell>Type</TableCell>
                      <TableCell>Station</TableCell>
                      <TableCell>Message</TableCell>
                      <TableCell>Time</TableCell>
                      <TableCell>Status</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {alerts.map((alert) => (
                      <TableRow key={alert._id}>
                        <TableCell>
                          <Chip
                            label={alert.severity}
                            size="small"
                            sx={{ bgcolor: getSeverityColor(alert.severity), color: 'white' }}
                          />
                        </TableCell>
                        <TableCell>{alert.alertType}</TableCell>
                        <TableCell>{alert.stationId}</TableCell>
                        <TableCell>{alert.message}</TableCell>
                        <TableCell>
                          {new Date(alert.createdAt).toLocaleString()}
                        </TableCell>
                        <TableCell>
                          <Chip
                            label={alert.acknowledged ? 'Acknowledged' : 'New'}
                            size="small"
                            color={alert.acknowledged ? 'default' : 'warning'}
                          />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Devices Table */}
      <Grid container spacing={3}>
        <Grid item xs={12}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                📊 All Devices
              </Typography>
              <TableContainer>
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableCell>Type</TableCell>
                      <TableCell>Device ID</TableCell>
                      <TableCell>Station</TableCell>
                      <TableCell>Status</TableCell>
                      <TableCell>CPU</TableCell>
                      <TableCell>Memory</TableCell>
                      <TableCell>Disk</TableCell>
                      <TableCell>Last Seen</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {devices.map((device) => (
                      <TableRow key={device.deviceId}>
                        <TableCell>{getDeviceIcon(device.deviceType)}</TableCell>
                        <TableCell>{device.deviceId}</TableCell>
                        <TableCell>{device.stationName || device.stationId}</TableCell>
                        <TableCell>
                          <Chip
                            label={device.status}
                            size="small"
                            color={getStatusColor(device.status)}
                            icon={
                              device.status === 'online' ? <CheckCircle /> :
                              device.status === 'offline' ? <Error /> :
                              <Warning />
                            }
                          />
                        </TableCell>
                        <TableCell>{device.metrics?.cpuUsage || '-'}%</TableCell>
                        <TableCell>{device.metrics?.memoryUsage || '-'}%</TableCell>
                        <TableCell>{device.metrics?.diskUsage || '-'}%</TableCell>
                        <TableCell>
                          {device.lastSeen ? new Date(device.lastSeen).toLocaleString() : '-'}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
}
