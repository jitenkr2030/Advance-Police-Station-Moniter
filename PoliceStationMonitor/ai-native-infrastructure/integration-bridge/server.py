"""
Integration Bridge Service
Police Station Monitor Platform - AI-Native Infrastructure

Purpose: Middleware service connecting AutoAgent devices to ExoStack AI platform
Author: Matrix Agent
Date: 2025-11-29
"""

import os
import logging
import asyncio
from datetime import datetime, timedelta
from typing import List, Optional, Dict, Any
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Depends, status, BackgroundTasks
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
import jwt
from sqlalchemy import create_database, Column, Integer, String, Float, DateTime, Boolean, JSON, Text
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker, Session
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession, async_sessionmaker
import httpx
import redis.asyncio as redis

# Configuration
DATABASE_URL = os.getenv("DATABASE_URL", "postgresql+asyncpg://postgres:postgres@localhost/integration_bridge")
REDIS_URL = os.getenv("REDIS_URL", "redis://localhost:6379")
JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY", "integration-bridge-secret-key-2025")
JWT_ALGORITHM = "HS256"
JWT_EXPIRATION_HOURS = 24
EXOSTACK_URL = os.getenv("EXOSTACK_URL", "http://localhost:8080")

# Logging setup
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# Database setup
Base = declarative_base()
engine = None
async_session_maker = None
redis_client = None

# ==============================================================================
# Database Models
# ==============================================================================

class AgentDevice(Base):
    """AutoAgent device registration"""
    __tablename__ = "agent_devices"
    
    id = Column(Integer, primary_key=True, index=True)
    device_id = Column(String(128), unique=True, index=True, nullable=False)
    hostname = Column(String(256))
    ip_address = Column(String(64))
    os_version = Column(String(128))
    agent_version = Column(String(32))
    station_id = Column(String(64), index=True)
    status = Column(String(32), default="active")  # active, offline, error, maintenance
    last_seen = Column(DateTime, default=datetime.utcnow, index=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    metadata = Column(JSON, default={})


class SystemMetrics(Base):
    """System telemetry from AutoAgent devices"""
    __tablename__ = "system_metrics"
    
    id = Column(Integer, primary_key=True, index=True)
    device_id = Column(String(128), index=True, nullable=False)
    timestamp = Column(DateTime, default=datetime.utcnow, index=True)
    
    # CPU metrics
    cpu_usage = Column(Float)  # Percentage
    cpu_cores = Column(Integer)
    load_average = Column(Float)
    
    # Memory metrics
    memory_usage = Column(Float)  # Percentage
    memory_total_mb = Column(Integer)
    memory_used_mb = Column(Integer)
    memory_free_mb = Column(Integer)
    
    # Disk metrics
    disk_usage = Column(Float)  # Percentage
    disk_total_gb = Column(Integer)
    disk_used_gb = Column(Integer)
    disk_free_gb = Column(Integer)
    
    # Network metrics
    network_rx_bytes = Column(Integer)
    network_tx_bytes = Column(Integer)
    network_rx_packets = Column(Integer)
    network_tx_packets = Column(Integer)
    
    # Additional metrics
    process_count = Column(Integer)
    temperature_celsius = Column(Float, nullable=True)


class SecurityEvent(Base):
    """Security events from AutoAgent devices"""
    __tablename__ = "security_events"
    
    id = Column(Integer, primary_key=True, index=True)
    device_id = Column(String(128), index=True, nullable=False)
    timestamp = Column(DateTime, default=datetime.utcnow, index=True)
    event_type = Column(String(64), index=True)  # malware, intrusion, anomaly, compliance
    severity = Column(String(32), index=True)  # critical, high, medium, low
    title = Column(String(256))
    description = Column(Text)
    source = Column(String(128))
    details = Column(JSON, default={})
    resolved = Column(Boolean, default=False)
    resolved_at = Column(DateTime, nullable=True)
    resolved_by = Column(String(128), nullable=True)


class DeviceCommand(Base):
    """Commands sent to AutoAgent devices"""
    __tablename__ = "device_commands"
    
    id = Column(Integer, primary_key=True, index=True)
    device_id = Column(String(128), index=True, nullable=False)
    command_type = Column(String(64))  # restart_service, update_config, deploy_update, custom
    command_data = Column(JSON)
    priority = Column(String(32), default="normal")  # emergency, high, normal, low
    status = Column(String(32), default="pending")  # pending, sent, completed, failed
    created_at = Column(DateTime, default=datetime.utcnow, index=True)
    sent_at = Column(DateTime, nullable=True)
    completed_at = Column(DateTime, nullable=True)
    result = Column(JSON, nullable=True)
    created_by = Column(String(128))


class AIInferenceJob(Base):
    """AI inference jobs processed by ExoStack"""
    __tablename__ = "ai_inference_jobs"
    
    id = Column(Integer, primary_key=True, index=True)
    device_id = Column(String(128), index=True)
    job_type = Column(String(64))  # video_analysis, image_analysis, text_analysis
    input_data = Column(JSON)
    status = Column(String(32), default="queued")  # queued, processing, completed, failed
    priority = Column(String(32), default="normal")
    created_at = Column(DateTime, default=datetime.utcnow, index=True)
    started_at = Column(DateTime, nullable=True)
    completed_at = Column(DateTime, nullable=True)
    processing_time_ms = Column(Integer, nullable=True)
    result = Column(JSON, nullable=True)
    error = Column(Text, nullable=True)
    exostack_job_id = Column(String(128), nullable=True)


# ==============================================================================
# Pydantic Models (API Schemas)
# ==============================================================================

class DeviceRegistration(BaseModel):
    device_id: str = Field(..., min_length=1, max_length=128)
    hostname: str
    ip_address: str
    os_version: str
    agent_version: str
    station_id: str


class MetricsSubmission(BaseModel):
    device_id: str
    timestamp: Optional[datetime] = None
    cpu_usage: float
    cpu_cores: Optional[int] = None
    load_average: Optional[float] = None
    memory_usage: float
    memory_total_mb: Optional[int] = None
    memory_used_mb: Optional[int] = None
    memory_free_mb: Optional[int] = None
    disk_usage: float
    disk_total_gb: Optional[int] = None
    disk_used_gb: Optional[int] = None
    disk_free_gb: Optional[int] = None
    network_rx_bytes: Optional[int] = None
    network_tx_bytes: Optional[int] = None
    network_rx_packets: Optional[int] = None
    network_tx_packets: Optional[int] = None
    process_count: Optional[int] = None
    temperature_celsius: Optional[float] = None


class SecurityEventSubmission(BaseModel):
    device_id: str
    event_type: str
    severity: str
    title: str
    description: str
    source: Optional[str] = None
    details: Optional[Dict[str, Any]] = {}


class CommandCreation(BaseModel):
    command_type: str
    command_data: Dict[str, Any]
    priority: Optional[str] = "normal"
    created_by: str


class AIInferenceRequest(BaseModel):
    device_id: Optional[str] = None
    job_type: str  # video_analysis, image_analysis, face_detection, object_detection, ocr
    input_data: Dict[str, Any]
    priority: Optional[str] = "normal"


# ==============================================================================
# Dependencies
# ==============================================================================

security = HTTPBearer()


async def get_db() -> AsyncSession:
    """Database session dependency"""
    async with async_session_maker() as session:
        try:
            yield session
        finally:
            await session.close()


async def verify_device_token(credentials: HTTPAuthorizationCredentials = Depends(security)) -> str:
    """Verify JWT token from AutoAgent device"""
    try:
        token = credentials.credentials
        payload = jwt.decode(token, JWT_SECRET_KEY, algorithms=[JWT_ALGORITHM])
        device_id: str = payload.get("device_id")
        if device_id is None:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid authentication credentials"
            )
        return device_id
    except jwt.ExpiredSignatureError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token has expired"
        )
    except jwt.JWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Could not validate credentials"
        )


def create_access_token(device_id: str, expires_delta: Optional[timedelta] = None) -> str:
    """Create JWT token for device"""
    if expires_delta:
        expire = datetime.utcnow() + expires_delta
    else:
        expire = datetime.utcnow() + timedelta(hours=JWT_EXPIRATION_HOURS)
    
    to_encode = {
        "device_id": device_id,
        "exp": expire,
        "iat": datetime.utcnow()
    }
    
    encoded_jwt = jwt.encode(to_encode, JWT_SECRET_KEY, algorithm=JWT_ALGORITHM)
    return encoded_jwt


# ==============================================================================
# Background Tasks
# ==============================================================================

async def process_metrics_analytics(device_id: str, metrics: SystemMetrics):
    """Process metrics for anomaly detection and alerts"""
    try:
        # Check for critical thresholds
        alerts = []
        
        if metrics.cpu_usage > 90:
            alerts.append({
                "type": "cpu_high",
                "severity": "high",
                "message": f"High CPU usage: {metrics.cpu_usage}%"
            })
        
        if metrics.memory_usage > 90:
            alerts.append({
                "type": "memory_high",
                "severity": "high",
                "message": f"High memory usage: {metrics.memory_usage}%"
            })
        
        if metrics.disk_usage > 90:
            alerts.append({
                "type": "disk_high",
                "severity": "critical",
                "message": f"High disk usage: {metrics.disk_usage}%"
            })
        
        if metrics.temperature_celsius and metrics.temperature_celsius > 80:
            alerts.append({
                "type": "temperature_high",
                "severity": "high",
                "message": f"High temperature: {metrics.temperature_celsius}°C"
            })
        
        # Store alerts in Redis for real-time dashboard
        if alerts:
            await redis_client.publish(
                f"device:{device_id}:alerts",
                json.dumps(alerts)
            )
            logger.warning(f"Device {device_id} alerts: {alerts}")
        
        # Update device status
        if metrics.cpu_usage > 95 or metrics.memory_usage > 95:
            await redis_client.set(
                f"device:{device_id}:status",
                "warning",
                ex=300  # Expire after 5 minutes
            )
    
    except Exception as e:
        logger.error(f"Error processing metrics analytics: {e}")


async def forward_to_exostack(job: AIInferenceJob):
    """Forward AI inference job to ExoStack"""
    try:
        async with httpx.AsyncClient(timeout=300.0) as client:
            response = await client.post(
                f"{EXOSTACK_URL}/api/v1/inference",
                json={
                    "job_type": job.job_type,
                    "input_data": job.input_data,
                    "priority": job.priority
                }
            )
            
            if response.status_code == 200:
                result = response.json()
                return result
            else:
                logger.error(f"ExoStack error: {response.status_code} - {response.text}")
                return None
    
    except Exception as e:
        logger.error(f"Error forwarding to ExoStack: {e}")
        return None


# ==============================================================================
# Startup/Shutdown
# ==============================================================================

@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifespan handler"""
    global engine, async_session_maker, redis_client
    
    # Startup
    logger.info("Starting Integration Bridge Service...")
    
    # Initialize database
    engine = create_async_engine(DATABASE_URL, echo=False, future=True)
    async_session_maker = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)
    
    # Create tables
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    
    logger.info("Database initialized")
    
    # Initialize Redis
    redis_client = await redis.from_url(REDIS_URL, decode_responses=True)
    logger.info("Redis connected")
    
    # Start background tasks
    logger.info("Integration Bridge Service started")
    
    yield
    
    # Shutdown
    logger.info("Shutting down Integration Bridge Service...")
    
    if redis_client:
        await redis_client.close()
    
    if engine:
        await engine.dispose()
    
    logger.info("Integration Bridge Service stopped")


# ==============================================================================
# FastAPI Application
# ==============================================================================

app = FastAPI(
    title="Integration Bridge API",
    description="Middleware service for AI-Native Infrastructure",
    version="1.0.0",
    lifespan=lifespan
)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # In production, specify exact origins
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ==============================================================================
# API Endpoints - Device Management
# ==============================================================================

@app.post("/api/v1/devices/register", status_code=status.HTTP_201_CREATED)
async def register_device(
    device: DeviceRegistration,
    db: AsyncSession = Depends(get_db)
):
    """Register new AutoAgent device"""
    logger.info(f"Device registration request: {device.device_id}")
    
    # Check if device already exists
    result = await db.execute(
        f"SELECT * FROM agent_devices WHERE device_id = '{device.device_id}'"
    )
    existing_device = result.first()
    
    if existing_device:
        # Update existing device
        await db.execute(
            f"""UPDATE agent_devices SET
                hostname = '{device.hostname}',
                ip_address = '{device.ip_address}',
                os_version = '{device.os_version}',
                agent_version = '{device.agent_version}',
                station_id = '{device.station_id}',
                last_seen = '{datetime.utcnow()}',
                updated_at = '{datetime.utcnow()}'
                WHERE device_id = '{device.device_id}'
            """
        )
        await db.commit()
        logger.info(f"Device updated: {device.device_id}")
    else:
        # Create new device
        new_device = AgentDevice(
            device_id=device.device_id,
            hostname=device.hostname,
            ip_address=device.ip_address,
            os_version=device.os_version,
            agent_version=device.agent_version,
            station_id=device.station_id
        )
        db.add(new_device)
        await db.commit()
        logger.info(f"Device registered: {device.device_id}")
    
    # Generate JWT token
    access_token = create_access_token(device.device_id)
    
    return {
        "status": "success",
        "message": "Device registered successfully",
        "device_id": device.device_id,
        "access_token": access_token,
        "token_type": "bearer"
    }


@app.get("/api/v1/devices")
async def list_devices(
    station_id: Optional[str] = None,
    status: Optional[str] = None,
    db: AsyncSession = Depends(get_db)
):
    """List all registered devices"""
    query = "SELECT * FROM agent_devices WHERE 1=1"
    
    if station_id:
        query += f" AND station_id = '{station_id}'"
    if status:
        query += f" AND status = '{status}'"
    
    query += " ORDER BY last_seen DESC"
    
    result = await db.execute(query)
    devices = result.fetchall()
    
    return {
        "status": "success",
        "count": len(devices),
        "devices": [dict(device) for device in devices]
    }


@app.get("/api/v1/devices/{device_id}")
async def get_device(
    device_id: str,
    db: AsyncSession = Depends(get_db)
):
    """Get device details"""
    result = await db.execute(
        f"SELECT * FROM agent_devices WHERE device_id = '{device_id}'"
    )
    device = result.first()
    
    if not device:
        raise HTTPException(status_code=404, detail="Device not found")
    
    return {
        "status": "success",
        "device": dict(device)
    }


# ==============================================================================
# API Endpoints - Telemetry
# ==============================================================================

@app.post("/api/v1/metrics")
async def submit_metrics(
    metrics: MetricsSubmission,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
    device_id: str = Depends(verify_device_token)
):
    """Submit system metrics from AutoAgent"""
    if metrics.device_id != device_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Device ID mismatch"
        )
    
    # Store metrics in database
    new_metrics = SystemMetrics(
        device_id=metrics.device_id,
        timestamp=metrics.timestamp or datetime.utcnow(),
        cpu_usage=metrics.cpu_usage,
        cpu_cores=metrics.cpu_cores,
        load_average=metrics.load_average,
        memory_usage=metrics.memory_usage,
        memory_total_mb=metrics.memory_total_mb,
        memory_used_mb=metrics.memory_used_mb,
        memory_free_mb=metrics.memory_free_mb,
        disk_usage=metrics.disk_usage,
        disk_total_gb=metrics.disk_total_gb,
        disk_used_gb=metrics.disk_used_gb,
        disk_free_gb=metrics.disk_free_gb,
        network_rx_bytes=metrics.network_rx_bytes,
        network_tx_bytes=metrics.network_tx_bytes,
        network_rx_packets=metrics.network_rx_packets,
        network_tx_packets=metrics.network_tx_packets,
        process_count=metrics.process_count,
        temperature_celsius=metrics.temperature_celsius
    )
    
    db.add(new_metrics)
    await db.commit()
    
    # Update device last_seen
    await db.execute(
        f"UPDATE agent_devices SET last_seen = '{datetime.utcnow()}' WHERE device_id = '{metrics.device_id}'"
    )
    await db.commit()
    
    # Process analytics in background
    background_tasks.add_task(process_metrics_analytics, metrics.device_id, new_metrics)
    
    return {"status": "success", "message": "Metrics received"}


@app.get("/api/v1/devices/{device_id}/metrics")
async def get_device_metrics(
    device_id: str,
    start_time: Optional[datetime] = None,
    end_time: Optional[datetime] = None,
    limit: int = 100,
    db: AsyncSession = Depends(get_db)
):
    """Get device metrics history"""
    query = f"SELECT * FROM system_metrics WHERE device_id = '{device_id}'"
    
    if start_time:
        query += f" AND timestamp >= '{start_time}'"
    if end_time:
        query += f" AND timestamp <= '{end_time}'"
    
    query += f" ORDER BY timestamp DESC LIMIT {limit}"
    
    result = await db.execute(query)
    metrics = result.fetchall()
    
    return {
        "status": "success",
        "device_id": device_id,
        "count": len(metrics),
        "metrics": [dict(m) for m in metrics]
    }


# ==============================================================================
# API Endpoints - Security Events
# ==============================================================================

@app.post("/api/v1/security/events")
async def submit_security_event(
    event: SecurityEventSubmission,
    db: AsyncSession = Depends(get_db),
    device_id: str = Depends(verify_device_token)
):
    """Submit security event from AutoAgent"""
    if event.device_id != device_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Device ID mismatch"
        )
    
    # Store security event
    new_event = SecurityEvent(
        device_id=event.device_id,
        event_type=event.event_type,
        severity=event.severity,
        title=event.title,
        description=event.description,
        source=event.source,
        details=event.details
    )
    
    db.add(new_event)
    await db.commit()
    
    # Publish to Redis for real-time alerts
    await redis_client.publish(
        "security:events",
        json.dumps({
            "device_id": event.device_id,
            "event_type": event.event_type,
            "severity": event.severity,
            "title": event.title,
            "timestamp": datetime.utcnow().isoformat()
        })
    )
    
    logger.warning(f"Security event: {event.device_id} - {event.title} ({event.severity})")
    
    return {"status": "success", "message": "Security event logged"}


@app.get("/api/v1/security/events")
async def list_security_events(
    device_id: Optional[str] = None,
    severity: Optional[str] = None,
    resolved: Optional[bool] = None,
    limit: int = 100,
    db: AsyncSession = Depends(get_db)
):
    """List security events"""
    query = "SELECT * FROM security_events WHERE 1=1"
    
    if device_id:
        query += f" AND device_id = '{device_id}'"
    if severity:
        query += f" AND severity = '{severity}'"
    if resolved is not None:
        query += f" AND resolved = {resolved}"
    
    query += f" ORDER BY timestamp DESC LIMIT {limit}"
    
    result = await db.execute(query)
    events = result.fetchall()
    
    return {
        "status": "success",
        "count": len(events),
        "events": [dict(e) for e in events]
    }


# ==============================================================================
# API Endpoints - Device Commands
# ==============================================================================

@app.post("/api/v1/devices/{device_id}/commands")
async def create_device_command(
    device_id: str,
    command: CommandCreation,
    db: AsyncSession = Depends(get_db)
):
    """Create command for AutoAgent device"""
    # Verify device exists
    result = await db.execute(
        f"SELECT * FROM agent_devices WHERE device_id = '{device_id}'"
    )
    device = result.first()
    
    if not device:
        raise HTTPException(status_code=404, detail="Device not found")
    
    # Create command
    new_command = DeviceCommand(
        device_id=device_id,
        command_type=command.command_type,
        command_data=command.command_data,
        priority=command.priority,
        created_by=command.created_by
    )
    
    db.add(new_command)
    await db.commit()
    
    logger.info(f"Command created for device {device_id}: {command.command_type}")
    
    return {
        "status": "success",
        "message": "Command created",
        "command_id": new_command.id
    }


@app.get("/api/v1/devices/{device_id}/commands")
async def get_pending_commands(
    device_id: str,
    db: AsyncSession = Depends(get_db),
    authenticated_device_id: str = Depends(verify_device_token)
):
    """Get pending commands for device (called by AutoAgent)"""
    if device_id != authenticated_device_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Device ID mismatch"
        )
    
    # Get pending commands
    result = await db.execute(
        f"""SELECT * FROM device_commands 
            WHERE device_id = '{device_id}' 
            AND status = 'pending'
            ORDER BY priority DESC, created_at ASC
        """
    )
    commands = result.fetchall()
    
    # Mark as sent
    if commands:
        command_ids = [str(c['id']) for c in commands]
        await db.execute(
            f"""UPDATE device_commands 
                SET status = 'sent', sent_at = '{datetime.utcnow()}'
                WHERE id IN ({','.join(command_ids)})
            """
        )
        await db.commit()
    
    return {
        "status": "success",
        "count": len(commands),
        "commands": [dict(c) for c in commands]
    }


@app.post("/api/v1/commands/{command_id}/result")
async def submit_command_result(
    command_id: int,
    result_data: Dict[str, Any],
    db: AsyncSession = Depends(get_db),
    device_id: str = Depends(verify_device_token)
):
    """Submit command execution result from AutoAgent"""
    # Get command
    result = await db.execute(
        f"SELECT * FROM device_commands WHERE id = {command_id}"
    )
    command = result.first()
    
    if not command:
        raise HTTPException(status_code=404, detail="Command not found")
    
    if command['device_id'] != device_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Device ID mismatch"
        )
    
    # Update command
    await db.execute(
        f"""UPDATE device_commands SET
            status = '{result_data.get('status', 'completed')}',
            result = '{json.dumps(result_data)}',
            completed_at = '{datetime.utcnow()}'
            WHERE id = {command_id}
        """
    )
    await db.commit()
    
    return {"status": "success", "message": "Result recorded"}


# ==============================================================================
# API Endpoints - AI Inference (ExoStack Integration)
# ==============================================================================

@app.post("/api/v1/ai/inference")
async def create_ai_inference_job(
    request: AIInferenceRequest,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db)
):
    """Create AI inference job (forwarded to ExoStack)"""
    # Create job record
    new_job = AIInferenceJob(
        device_id=request.device_id,
        job_type=request.job_type,
        input_data=request.input_data,
        priority=request.priority
    )
    
    db.add(new_job)
    await db.commit()
    
    # Forward to ExoStack in background
    background_tasks.add_task(forward_to_exostack, new_job)
    
    return {
        "status": "success",
        "message": "Job queued",
        "job_id": new_job.id
    }


@app.get("/api/v1/ai/jobs/{job_id}")
async def get_ai_job_status(
    job_id: int,
    db: AsyncSession = Depends(get_db)
):
    """Get AI inference job status"""
    result = await db.execute(
        f"SELECT * FROM ai_inference_jobs WHERE id = {job_id}"
    )
    job = result.first()
    
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    
    return {
        "status": "success",
        "job": dict(job)
    }


# ==============================================================================
# Health & Status
# ==============================================================================

@app.get("/health")
async def health_check():
    """Health check endpoint"""
    return {
        "status": "healthy",
        "service": "integration-bridge",
        "version": "1.0.0",
        "timestamp": datetime.utcnow().isoformat()
    }


@app.get("/api/v1/status")
async def get_system_status(db: AsyncSession = Depends(get_db)):
    """Get system status"""
    # Count active devices
    result = await db.execute(
        "SELECT COUNT(*) as count FROM agent_devices WHERE status = 'active'"
    )
    active_devices = result.first()['count']
    
    # Count recent metrics
    one_hour_ago = datetime.utcnow() - timedelta(hours=1)
    result = await db.execute(
        f"SELECT COUNT(*) as count FROM system_metrics WHERE timestamp >= '{one_hour_ago}'"
    )
    recent_metrics = result.first()['count']
    
    # Count unresolved security events
    result = await db.execute(
        "SELECT COUNT(*) as count FROM security_events WHERE resolved = false"
    )
    unresolved_events = result.first()['count']
    
    return {
        "status": "success",
        "system_status": {
            "active_devices": active_devices,
            "metrics_last_hour": recent_metrics,
            "unresolved_security_events": unresolved_events,
            "exostack_url": EXOSTACK_URL,
            "timestamp": datetime.utcnow().isoformat()
        }
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "server:app",
        host="0.0.0.0",
        port=8000,
        reload=True,
        log_level="info"
    )
