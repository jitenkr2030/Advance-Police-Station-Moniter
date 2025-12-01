# Performance Optimization Guide
## Police Station Remote Monitoring Platform v3.0

This guide provides comprehensive strategies to optimize platform performance for handling high-load police operations.

---

## Table of Contents
1. [Database Optimization](#database-optimization)
2. [API Performance](#api-performance)
3. [Caching Strategies](#caching-strategies)
4. [Resource Management](#resource-management)
5. [Network Optimization](#network-optimization)
6. [Frontend Performance](#frontend-performance)
7. [Monitoring & Profiling](#monitoring--profiling)
8. [Scaling Strategies](#scaling-strategies)

---

## Database Optimization

### MongoDB Indexing

**Critical Indexes to Create:**

```javascript
// Device queries
db.devices.createIndex({ "deviceId": 1 }, { unique: true });
db.devices.createIndex({ "stationId": 1, "status": 1 });
db.devices.createIndex({ "lastHeartbeat": -1 });
db.devices.createIndex({ "location": "2dsphere" }); // Geospatial

// Evidence queries
db.evidence.createIndex({ "caseId": 1, "timestamp": -1 });
db.evidence.createIndex({ "deviceId": 1, "collectedAt": -1 });
db.evidence.createIndex({ "hash": 1 }, { unique: true });
db.evidence.createIndex({ "status": 1, "retentionUntil": 1 });

// Alerts
db.alerts.createIndex({ "deviceId": 1, "createdAt": -1 });
db.alerts.createIndex({ "severity": 1, "acknowledged": 1 });
db.alerts.createIndex({ "createdAt": 1 }, { expireAfterSeconds: 2592000 }); // 30 days TTL

// Audit logs
db.auditlogs.createIndex({ "userId": 1, "timestamp": -1 });
db.auditlogs.createIndex({ "action": 1, "timestamp": -1 });
db.auditlogs.createIndex({ "timestamp": 1 }, { expireAfterSeconds: 31536000 }); // 1 year TTL

// Compound indexes for common queries
db.devices.createIndex({ "stationId": 1, "status": 1, "lastHeartbeat": -1 });
db.evidence.createIndex({ "caseId": 1, "type": 1, "collectedAt": -1 });
```

### Query Optimization

**Avoid N+1 Queries:**

```javascript
// BAD - N+1 query problem
const devices = await Device.find({ stationId: 'STATION-001' });
for (const device of devices) {
    device.evidence = await Evidence.find({ deviceId: device.deviceId });
}

// GOOD - Single query with aggregation
const devices = await Device.aggregate([
    { $match: { stationId: 'STATION-001' } },
    {
        $lookup: {
            from: 'evidence',
            localField: 'deviceId',
            foreignField: 'deviceId',
            as: 'evidence'
        }
    }
]);
```

**Projection - Select Only Required Fields:**

```javascript
// BAD - Fetches all fields
const devices = await Device.find({ stationId: 'STATION-001' });

// GOOD - Only required fields
const devices = await Device.find(
    { stationId: 'STATION-001' },
    { deviceId: 1, hostname: 1, status: 1, lastHeartbeat: 1 }
);
```

**Pagination:**

```javascript
// Implement cursor-based pagination for large datasets
const getDevices = async (cursor, limit = 50) => {
    const query = cursor ? { _id: { $gt: cursor } } : {};
    return await Device.find(query)
        .sort({ _id: 1 })
        .limit(limit);
};
```

### Connection Pooling

```javascript
// mongodb.js configuration
mongoose.connect(process.env.MONGODB_URI, {
    maxPoolSize: 50,        // Maximum connections
    minPoolSize: 10,        // Minimum connections
    serverSelectionTimeoutMS: 5000,
    socketTimeoutMS: 45000,
    family: 4               // Use IPv4
});
```

---

## API Performance

### Response Time Targets

| Endpoint Type | Target Response Time |
|--------------|---------------------|
| Simple GET | < 100ms |
| Complex Query | < 500ms |
| Data Upload | < 2s |
| Long Operations | Async with status endpoint |

### Middleware Optimization

**Compression:**

```javascript
const compression = require('compression');

app.use(compression({
    level: 6,               // Balance between speed and compression
    threshold: 1024,        // Only compress responses > 1KB
    filter: (req, res) => {
        if (req.headers['x-no-compression']) {
            return false;
        }
        return compression.filter(req, res);
    }
}));
```

**Request Size Limits:**

```javascript
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
```

### Async Operations

**For Long-Running Tasks:**

```javascript
// BAD - Blocks response
app.post('/api/forensics/disk-image', async (req, res) => {
    const result = await createDiskImage(req.body); // Takes 10 minutes
    res.json(result);
});

// GOOD - Return immediately with task ID
app.post('/api/forensics/disk-image', async (req, res) => {
    const taskId = generateTaskId();
    
    // Process asynchronously
    processInBackground(taskId, req.body);
    
    res.status(202).json({
        taskId,
        status: 'IN_PROGRESS',
        statusUrl: `/api/tasks/${taskId}`
    });
});
```

---

## Caching Strategies

### Redis Caching

**Setup Redis Client:**

```javascript
const Redis = require('ioredis');
const redis = new Redis({
    host: process.env.REDIS_HOST,
    port: process.env.REDIS_PORT,
    password: process.env.REDIS_PASSWORD,
    retryStrategy: (times) => Math.min(times * 50, 2000)
});
```

**Cache Device Status:**

```javascript
const getDeviceStatus = async (deviceId) => {
    const cacheKey = `device:status:${deviceId}`;
    
    // Try cache first
    const cached = await redis.get(cacheKey);
    if (cached) {
        return JSON.parse(cached);
    }
    
    // Fetch from database
    const device = await Device.findOne({ deviceId });
    
    // Cache for 5 minutes
    await redis.setex(cacheKey, 300, JSON.stringify(device));
    
    return device;
};
```

**Cache Invalidation:**

```javascript
const updateDeviceStatus = async (deviceId, status) => {
    await Device.updateOne({ deviceId }, { status });
    
    // Invalidate cache
    await redis.del(`device:status:${deviceId}`);
    await redis.del(`station:devices:${device.stationId}`);
};
```

**Cache Patterns:**

```javascript
// 1. Cache-Aside Pattern
async function getCaseEvidence(caseId) {
    const cached = await redis.get(`case:${caseId}:evidence`);
    if (cached) return JSON.parse(cached);
    
    const evidence = await Evidence.find({ caseId });
    await redis.setex(`case:${caseId}:evidence`, 3600, JSON.stringify(evidence));
    return evidence;
}

// 2. Write-Through Pattern
async function addEvidence(data) {
    const evidence = await Evidence.create(data);
    
    // Update cache immediately
    const cacheKey = `case:${data.caseId}:evidence`;
    const cached = await redis.get(cacheKey);
    if (cached) {
        const list = JSON.parse(cached);
        list.push(evidence);
        await redis.setex(cacheKey, 3600, JSON.stringify(list));
    }
    
    return evidence;
}

// 3. Cache with Pub/Sub for distributed invalidation
redis.subscribe('cache:invalidate');
redis.on('message', (channel, message) => {
    if (channel === 'cache:invalidate') {
        const { pattern } = JSON.parse(message);
        redis.keys(pattern).then(keys => {
            if (keys.length) redis.del(...keys);
        });
    }
});
```

### HTTP Caching Headers

```javascript
// Static assets
app.use('/static', express.static('public', {
    maxAge: '1y',
    immutable: true
}));

// API responses
app.get('/api/devices/:id', (req, res) => {
    res.set('Cache-Control', 'private, max-age=300'); // 5 minutes
    // ... send response
});

// Evidence metadata (rarely changes)
app.get('/api/evidence/:id/metadata', (req, res) => {
    res.set('Cache-Control', 'public, max-age=3600'); // 1 hour
    res.set('ETag', generateETag(metadata));
    // ... send response
});
```

---

## Resource Management

### Memory Management

**Prevent Memory Leaks:**

```javascript
// Monitor memory usage
const { performance, PerformanceObserver } = require('perf_hooks');
const memwatch = require('@airbnb/node-memwatch');

memwatch.on('leak', (info) => {
    console.error('Memory leak detected:', info);
    // Send alert
});

memwatch.on('stats', (stats) => {
    console.log('Heap statistics:', stats);
});

// Garbage collection monitoring
if (global.gc) {
    setInterval(() => {
        const memUsage = process.memoryUsage();
        if (memUsage.heapUsed > 1.5 * 1024 * 1024 * 1024) { // 1.5GB
            console.log('Running garbage collection...');
            global.gc();
        }
    }, 60000); // Every minute
}
```

**Stream Large Files:**

```javascript
// BAD - Loads entire file into memory
app.get('/api/evidence/:id/download', async (req, res) => {
    const evidence = await Evidence.findById(req.params.id);
    const content = fs.readFileSync(evidence.filePath);
    res.send(content);
});

// GOOD - Streams file
app.get('/api/evidence/:id/download', async (req, res) => {
    const evidence = await Evidence.findById(req.params.id);
    const stream = fs.createReadStream(evidence.filePath);
    stream.pipe(res);
});
```

### Database Connection Management

```javascript
// Implement connection health checks
setInterval(async () => {
    try {
        await mongoose.connection.db.admin().ping();
    } catch (error) {
        console.error('Database health check failed:', error);
        // Attempt reconnection
        await mongoose.connect(process.env.MONGODB_URI);
    }
}, 30000);

// Graceful shutdown
process.on('SIGTERM', async () => {
    console.log('SIGTERM received, closing connections...');
    await mongoose.connection.close();
    await redis.quit();
    process.exit(0);
});
```

---

## Network Optimization

### Load Balancing

**Nginx Configuration:**

```nginx
upstream police_monitor {
    least_conn;
    server app1:5000 weight=1 max_fails=3 fail_timeout=30s;
    server app2:5000 weight=1 max_fails=3 fail_timeout=30s;
    server app3:5000 weight=1 max_fails=3 fail_timeout=30s;
}

server {
    listen 443 ssl http2;
    server_name monitor.police.gov.in;

    # SSL configuration
    ssl_certificate /etc/ssl/certs/police_monitor.crt;
    ssl_certificate_key /etc/ssl/private/police_monitor.key;
    ssl_protocols TLSv1.2 TLSv1.3;

    # Compression
    gzip on;
    gzip_vary on;
    gzip_min_length 1024;
    gzip_types text/plain text/css text/xml text/javascript application/json;

    # Connection pooling
    keepalive_timeout 65;
    keepalive_requests 100;

    location / {
        proxy_pass http://police_monitor;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
        
        # Timeouts
        proxy_connect_timeout 60s;
        proxy_send_timeout 60s;
        proxy_read_timeout 60s;
    }

    # WebSocket support
    location /ws/ {
        proxy_pass http://police_monitor;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "Upgrade";
        proxy_read_timeout 86400;
    }
}
```

### CDN for Static Assets

```javascript
// Configure CDN URLs
const CDN_URL = process.env.CDN_URL || '';

app.locals.assetUrl = (path) => {
    return CDN_URL ? `${CDN_URL}${path}` : path;
};

// In templates: <script src="<%= assetUrl('/js/app.js') %>"></script>
```

---

## Frontend Performance

### Code Splitting (React)

```javascript
// Lazy load routes
import { lazy, Suspense } from 'react';

const Dashboard = lazy(() => import('./pages/Dashboard'));
const Evidence = lazy(() => import('./pages/Evidence'));
const DeviceManagement = lazy(() => import('./pages/DeviceManagement'));

function App() {
    return (
        <Suspense fallback={<LoadingSpinner />}>
            <Routes>
                <Route path="/dashboard" element={<Dashboard />} />
                <Route path="/evidence" element={<Evidence />} />
                <Route path="/devices" element={<DeviceManagement />} />
            </Routes>
        </Suspense>
    );
}
```

### Optimize Re-renders

```javascript
// Use React.memo for expensive components
const DeviceCard = React.memo(({ device }) => {
    return (
        <div className="device-card">
            <h3>{device.hostname}</h3>
            <p>Status: {device.status}</p>
        </div>
    );
}, (prevProps, nextProps) => {
    return prevProps.device.id === nextProps.device.id &&
           prevProps.device.status === nextProps.device.status;
});

// Use useMemo for expensive calculations
const deviceStatistics = useMemo(() => {
    return calculateStatistics(devices);
}, [devices]);
```

---

## Monitoring & Profiling

### Application Performance Monitoring

```javascript
const newrelic = require('newrelic'); // or similar APM tool

// Custom transaction tracking
app.get('/api/evidence/:id', (req, res) => {
    newrelic.setTransactionName('API/Evidence/Get');
    // ... handler code
});

// Profile specific operations
const profileOperation = async (name, fn) => {
    const start = performance.now();
    try {
        return await fn();
    } finally {
        const duration = performance.now() - start;
        console.log(`${name} took ${duration.toFixed(2)}ms`);
        // Send to monitoring service
    }
};
```

### Query Performance Logging

```javascript
mongoose.set('debug', (collectionName, method, query, doc) => {
    const start = Date.now();
    
    mongoose.connection.db.collection(collectionName)[method](query, (err, result) => {
        const duration = Date.now() - start;
        
        if (duration > 100) { // Log slow queries
            console.warn('Slow query detected:', {
                collection: collectionName,
                method,
                query,
                duration: `${duration}ms`
            });
        }
    });
});
```

---

## Scaling Strategies

### Horizontal Scaling

**Stateless Application Design:**

```javascript
// Store sessions in Redis, not in-memory
const session = require('express-session');
const RedisStore = require('connect-redis')(session);

app.use(session({
    store: new RedisStore({ client: redis }),
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
        secure: true,
        httpOnly: true,
        maxAge: 1800000 // 30 minutes
    }
}));
```

### Database Sharding

```javascript
// Shard by station ID
const getShardedConnection = (stationId) => {
    const shardNumber = parseInt(stationId.split('-')[1]) % 3;
    return mongoose.connections[shardNumber];
};

// Use appropriate shard
const devices = await getShardedConnection(stationId)
    .model('Device')
    .find({ stationId });
```

### Read Replicas

```javascript
// Configure read preference
const readConnection = mongoose.createConnection(MONGO_URI, {
    readPreference: 'secondaryPreferred'
});

// Use read replica for non-critical queries
const Device = readConnection.model('Device', DeviceSchema);
const devices = await Device.find({ status: 'ACTIVE' });
```

---

## Performance Benchmarks

### Target Metrics

| Metric | Target | Current | Status |
|--------|--------|---------|--------|
| API Response Time (p95) | < 500ms | - | ⏱ |
| Database Query Time (p95) | < 100ms | - | ⏱ |
| Evidence Upload Time (10MB) | < 5s | - | ⏱ |
| Concurrent Connections | 10,000+ | - | ⏱ |
| Requests per Second | 1,000+ | - | ⏱ |
| Memory Usage (per instance) | < 2GB | - | ⏱ |
| CPU Usage (average) | < 70% | - | ⏱ |

### Load Testing Commands

```bash
# Run load tests
npm run test:load

# Benchmark specific endpoint
ab -n 10000 -c 100 -H "Authorization: Bearer TOKEN" \
   http://localhost:5000/api/devices

# Stress test with Artillery
artillery run tests/load/artillery-config.yml
```

---

## Performance Optimization Checklist

- [ ] Database indexes created for all frequent queries
- [ ] Redis caching implemented for hot data
- [ ] Connection pooling configured
- [ ] Pagination implemented for all list endpoints
- [ ] Compression enabled (gzip/brotli)
- [ ] Static assets served from CDN
- [ ] Image optimization applied
- [ ] Code splitting implemented (frontend)
- [ ] Lazy loading for heavy components
- [ ] N+1 queries eliminated
- [ ] Memory leaks addressed
- [ ] Load balancer configured
- [ ] Horizontal scaling tested
- [ ] Performance monitoring enabled
- [ ] Slow query logging configured
- [ ] Resource limits set
- [ ] Rate limiting implemented
- [ ] WebSocket connections optimized
- [ ] File streaming for large uploads
- [ ] Database read replicas configured

---

**Version**: 3.0  
**Last Updated**: 2025-11-28  
**Author**: Matrix Agent
