/**
 * WebSocket Client Test Script
 * Tests real-time communication with the monitoring server
 * 
 * Usage: node websocket_client_test.js
 */

const io = require('socket.io-client');
const readline = require('readline');

// Configuration
const SERVER_URL = process.env.SERVER_URL || 'http://localhost:3000';
const AUTH_TOKEN = process.env.AUTH_TOKEN || '';

// Color codes for console output
const colors = {
    green: '\x1b[32m',
    red: '\x1b[31m',
    blue: '\x1b[34m',
    yellow: '\x1b[33m',
    reset: '\x1b[0m'
};

console.log(`${colors.blue}=================================${colors.reset}`);
console.log(`${colors.blue}WebSocket Client Test${colors.reset}`);
console.log(`${colors.blue}=================================${colors.reset}`);
console.log(`Server: ${SERVER_URL}`);
console.log('');

// Connect to server
const socket = io(SERVER_URL, {
    auth: {
        token: AUTH_TOKEN
    },
    reconnection: true,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 5000,
    reconnectionAttempts: 5
});

// Connection events
socket.on('connect', () => {
    console.log(`${colors.green}✓ Connected to server${colors.reset}`);
    console.log(`Socket ID: ${socket.id}`);
    console.log('');
    
    // Join a test station room
    socket.emit('join_station', { stationId: 'PS001' });
    console.log(`${colors.blue}→ Joined station PS001${colors.reset}`);
    console.log('');
});

socket.on('connect_error', (error) => {
    console.log(`${colors.red}✗ Connection error: ${error.message}${colors.reset}`);
});

socket.on('disconnect', (reason) => {
    console.log(`${colors.yellow}⚠ Disconnected: ${reason}${colors.reset}`);
});

socket.on('reconnect', (attemptNumber) => {
    console.log(`${colors.green}✓ Reconnected after ${attemptNumber} attempts${colors.reset}`);
});

socket.on('reconnect_error', (error) => {
    console.log(`${colors.red}✗ Reconnection error: ${error.message}${colors.reset}`);
});

socket.on('reconnect_failed', () => {
    console.log(`${colors.red}✗ Reconnection failed - max attempts reached${colors.reset}`);
    process.exit(1);
});

// Device status updates
socket.on('device_status', (data) => {
    console.log(`${colors.blue}📱 Device Status Update:${colors.reset}`);
    console.log(`  Device: ${data.deviceId}`);
    console.log(`  Status: ${data.status}`);
    console.log(`  Station: ${data.stationId}`);
    if (data.metrics) {
        console.log(`  CPU: ${data.metrics.cpuUsage}%`);
        console.log(`  Memory: ${data.metrics.memoryUsage}%`);
        console.log(`  Temp: ${data.metrics.temperature}°C`);
    }
    console.log(`  Time: ${new Date(data.timestamp).toLocaleString()}`);
    console.log('');
});

// New alerts
socket.on('new_alert', (data) => {
    console.log(`${colors.red}🚨 New Alert:${colors.reset}`);
    console.log(`  Alert ID: ${data.alertId}`);
    console.log(`  Type: ${data.alertType}`);
    console.log(`  Severity: ${data.severity}`);
    console.log(`  Message: ${data.message}`);
    console.log(`  Device: ${data.deviceId}`);
    console.log(`  Station: ${data.stationId}`);
    console.log(`  Time: ${new Date(data.timestamp).toLocaleString()}`);
    console.log('');
});

// Alert updates
socket.on('alert_update', (data) => {
    console.log(`${colors.yellow}🔔 Alert Update:${colors.reset}`);
    console.log(`  Alert ID: ${data.alertId}`);
    console.log(`  Status: ${data.status}`);
    console.log(`  Acknowledged by: ${data.acknowledgedBy || 'N/A'}`);
    console.log(`  Time: ${new Date(data.timestamp).toLocaleString()}`);
    console.log('');
});

// Station updates
socket.on('station_update', (data) => {
    console.log(`${colors.green}🏢 Station Update:${colors.reset}`);
    console.log(`  Station: ${data.stationId}`);
    console.log(`  Update: ${JSON.stringify(data.updates, null, 2)}`);
    console.log(`  Time: ${new Date(data.timestamp).toLocaleString()}`);
    console.log('');
});

// System events
socket.on('system_event', (data) => {
    console.log(`${colors.blue}⚙️  System Event:${colors.reset}`);
    console.log(`  Event: ${data.eventType}`);
    console.log(`  Message: ${data.message}`);
    console.log(`  Data: ${JSON.stringify(data.data, null, 2)}`);
    console.log('');
});

// Test command interface
const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

console.log(`${colors.blue}Available Commands:${colors.reset}`);
console.log('  status <deviceId>   - Request device status');
console.log('  alert <deviceId>    - Trigger test alert');
console.log('  join <stationId>    - Join station room');
console.log('  leave <stationId>   - Leave station room');
console.log('  metrics             - Request system metrics');
console.log('  quit                - Exit program');
console.log('');

rl.on('line', (input) => {
    const [command, ...args] = input.trim().split(' ');
    
    switch (command.toLowerCase()) {
        case 'status':
            if (args[0]) {
                socket.emit('request_device_status', { deviceId: args[0] });
                console.log(`${colors.blue}→ Requested status for ${args[0]}${colors.reset}`);
            } else {
                console.log(`${colors.red}Usage: status <deviceId>${colors.reset}`);
            }
            break;
            
        case 'alert':
            if (args[0]) {
                socket.emit('trigger_test_alert', { 
                    deviceId: args[0],
                    alertType: 'manual_test',
                    severity: 'medium',
                    message: 'Manual test alert from WebSocket client'
                });
                console.log(`${colors.blue}→ Triggered test alert for ${args[0]}${colors.reset}`);
            } else {
                console.log(`${colors.red}Usage: alert <deviceId>${colors.reset}`);
            }
            break;
            
        case 'join':
            if (args[0]) {
                socket.emit('join_station', { stationId: args[0] });
                console.log(`${colors.blue}→ Joining station ${args[0]}${colors.reset}`);
            } else {
                console.log(`${colors.red}Usage: join <stationId>${colors.reset}`);
            }
            break;
            
        case 'leave':
            if (args[0]) {
                socket.emit('leave_station', { stationId: args[0] });
                console.log(`${colors.blue}→ Left station ${args[0]}${colors.reset}`);
            } else {
                console.log(`${colors.red}Usage: leave <stationId>${colors.reset}`);
            }
            break;
            
        case 'metrics':
            socket.emit('request_metrics');
            console.log(`${colors.blue}→ Requested system metrics${colors.reset}`);
            break;
            
        case 'quit':
        case 'exit':
            console.log(`${colors.yellow}Disconnecting...${colors.reset}`);
            socket.disconnect();
            rl.close();
            process.exit(0);
            break;
            
        default:
            console.log(`${colors.red}Unknown command: ${command}${colors.reset}`);
            break;
    }
});

// Handle process termination
process.on('SIGINT', () => {
    console.log(`\n${colors.yellow}Received SIGINT, disconnecting...${colors.reset}`);
    socket.disconnect();
    rl.close();
    process.exit(0);
});

// Keep connection alive with periodic heartbeat
setInterval(() => {
    if (socket.connected) {
        socket.emit('heartbeat', { timestamp: Date.now() });
    }
}, 30000); // Every 30 seconds

console.log(`${colors.green}Waiting for events... (Type commands or Ctrl+C to exit)${colors.reset}`);
console.log('');
