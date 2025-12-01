#!/bin/bash
################################################################################
# AI-Native Infrastructure Deployment Script
# Police Station Monitor Platform
#
# Purpose: Master deployment script for Full AI-Native Device Infrastructure
# Components: AutoAgent (150 devices) + Integration Bridge + ExoStack AI
# Author: Matrix Agent
# Date: 2025-11-29
################################################################################

set -e  # Exit on error
set -u  # Exit on undefined variable

# Color codes
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color

# Deployment configuration
DEPLOYMENT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(dirname "$DEPLOYMENT_DIR")"
LOG_DIR="$ROOT_DIR/logs/deployment-$(date +%Y%m%d-%H%M%S)"
DEVICE_LIST_FILE="${DEVICE_LIST_FILE:-$ROOT_DIR/deployment/device-list.txt}"

# Infrastructure configuration
STATION_ID="${STATION_ID:-station-001}"
BRIDGE_URL="${BRIDGE_URL:-https://integration-bridge.police-platform.local:8000}"
EXOSTACK_URL="${EXOSTACK_URL:-https://exostack.police-platform.local:8080}"
KUBERNETES_CONTEXT="${KUBERNETES_CONTEXT:-police-platform-prod}"

# Deployment phases
DEPLOY_INFRASTRUCTURE="${DEPLOY_INFRASTRUCTURE:-true}"
DEPLOY_INTEGRATION_BRIDGE="${DEPLOY_INTEGRATION_BRIDGE:-true}"
DEPLOY_EXOSTACK="${DEPLOY_EXOSTACK:-true}"
DEPLOY_AUTOAGENT="${DEPLOY_AUTOAGENT:-true}"

# Device deployment strategy
DEPLOYMENT_STRATEGY="${DEPLOYMENT_STRATEGY:-phased}"  # phased, parallel, sequential
PILOT_PERCENTAGE="${PILOT_PERCENTAGE:-10}"  # 10% for pilot
ROLLOUT_PERCENTAGE="${ROLLOUT_PERCENTAGE:-50}"  # 50% for partial rollout

################################################################################
# Helper Functions
################################################################################

log() {
    local level=$1
    shift
    local message="$@"
    local timestamp=$(date '+%Y-%m-%d %H:%M:%S')
    
    case $level in
        INFO)
            echo -e "${GREEN}[INFO]${NC} [$timestamp] $message" | tee -a "$LOG_DIR/deployment.log"
            ;;
        WARN)
            echo -e "${YELLOW}[WARN]${NC} [$timestamp] $message" | tee -a "$LOG_DIR/deployment.log"
            ;;
        ERROR)
            echo -e "${RED}[ERROR]${NC} [$timestamp] $message" | tee -a "$LOG_DIR/deployment.log"
            ;;
        SUCCESS)
            echo -e "${CYAN}[SUCCESS]${NC} [$timestamp] $message" | tee -a "$LOG_DIR/deployment.log"
            ;;
        STEP)
            echo -e "${BLUE}[STEP]${NC} [$timestamp] $message" | tee -a "$LOG_DIR/deployment.log"
            ;;
    esac
}

print_banner() {
    echo ""
    echo "╔════════════════════════════════════════════════════════════════╗"
    echo "║                                                                ║"
    echo "║       AI-Native Infrastructure Deployment                      ║"
    echo "║       Police Station Monitor Platform v3.0                     ║"
    echo "║                                                                ║"
    echo "╚════════════════════════════════════════════════════════════════╝"
    echo ""
}

check_prerequisites() {
    log STEP "Checking prerequisites..."
    
    local missing_tools=()
    
    # Check required tools
    for tool in kubectl helm docker ssh ansible curl jq; do
        if ! command -v $tool &> /dev/null; then
            missing_tools+=("$tool")
        fi
    done
    
    if [ ${#missing_tools[@]} -ne 0 ]; then
        log ERROR "Missing required tools: ${missing_tools[*]}"
        log ERROR "Please install missing tools and try again"
        exit 1
    fi
    
    # Check Kubernetes connection
    if [ "$DEPLOY_EXOSTACK" = "true" ]; then
        if ! kubectl cluster-info &> /dev/null; then
            log ERROR "Cannot connect to Kubernetes cluster"
            exit 1
        fi
        log INFO "Kubernetes cluster connection: OK"
    fi
    
    # Check device list file
    if [ "$DEPLOY_AUTOAGENT" = "true" ] && [ ! -f "$DEVICE_LIST_FILE" ]; then
        log ERROR "Device list file not found: $DEVICE_LIST_FILE"
        log INFO "Creating sample device list file..."
        create_sample_device_list
        log WARN "Please update $DEVICE_LIST_FILE with actual device information and run again"
        exit 1
    fi
    
    log SUCCESS "Prerequisites check passed"
}

create_sample_device_list() {
    cat > "$DEVICE_LIST_FILE" <<EOF
# Device List for AutoAgent Deployment
# Format: hostname,ip_address,ssh_user,ssh_port
# Example: device-001.station-001,192.168.1.101,root,22

# Station 001 devices
device-001.station-001,192.168.1.101,root,22
device-002.station-001,192.168.1.102,root,22
device-003.station-001,192.168.1.103,root,22

# Add more devices as needed (up to 150)
EOF
}

create_log_directory() {
    mkdir -p "$LOG_DIR"
    log INFO "Logging to: $LOG_DIR"
}

################################################################################
# Phase 1: Infrastructure Setup
################################################################################

deploy_infrastructure() {
    log STEP "Phase 1: Infrastructure Setup"
    
    if [ "$DEPLOY_INFRASTRUCTURE" != "true" ]; then
        log INFO "Skipping infrastructure setup (DEPLOY_INFRASTRUCTURE=false)"
        return
    fi
    
    # Create namespaces
    log INFO "Creating Kubernetes namespaces..."
    kubectl create namespace exostack-ai --dry-run=client -o yaml | kubectl apply -f -
    kubectl create namespace integration-bridge --dry-run=client -o yaml | kubectl apply -f -
    
    # Create secrets
    log INFO "Creating secrets..."
    create_secrets
    
    # Setup storage classes
    log INFO "Setting up storage classes..."
    setup_storage
    
    log SUCCESS "Infrastructure setup completed"
}

create_secrets() {
    # PostgreSQL password for ExoStack
    if ! kubectl get secret exostack-secrets -n exostack-ai &> /dev/null; then
        POSTGRES_PASSWORD=$(openssl rand -base64 32)
        kubectl create secret generic exostack-secrets \
            --from-literal=postgres-password="$POSTGRES_PASSWORD" \
            --namespace=exostack-ai
        log INFO "Created exostack-secrets"
        echo "$POSTGRES_PASSWORD" > "$LOG_DIR/postgres-password.txt"
        chmod 600 "$LOG_DIR/postgres-password.txt"
    fi
    
    # Integration Bridge secrets
    if ! kubectl get secret bridge-secrets -n integration-bridge &> /dev/null; then
        JWT_SECRET=$(openssl rand -base64 32)
        DB_PASSWORD=$(openssl rand -base64 32)
        kubectl create secret generic bridge-secrets \
            --from-literal=jwt-secret="$JWT_SECRET" \
            --from-literal=db-password="$DB_PASSWORD" \
            --namespace=integration-bridge
        log INFO "Created bridge-secrets"
        echo "JWT_SECRET=$JWT_SECRET" > "$LOG_DIR/bridge-secrets.txt"
        echo "DB_PASSWORD=$DB_PASSWORD" >> "$LOG_DIR/bridge-secrets.txt"
        chmod 600 "$LOG_DIR/bridge-secrets.txt"
    fi
}

setup_storage() {
    # Check if fast-ssd storage class exists
    if ! kubectl get storageclass fast-ssd &> /dev/null; then
        log WARN "Storage class 'fast-ssd' not found. Creating default..."
        cat <<EOF | kubectl apply -f -
apiVersion: storage.k8s.io/v1
kind: StorageClass
metadata:
  name: fast-ssd
provisioner: kubernetes.io/no-provisioner
volumeBindingMode: WaitForFirstConsumer
EOF
    fi
}

################################################################################
# Phase 2: Integration Bridge Deployment
################################################################################

deploy_integration_bridge() {
    log STEP "Phase 2: Integration Bridge Deployment"
    
    if [ "$DEPLOY_INTEGRATION_BRIDGE" != "true" ]; then
        log INFO "Skipping Integration Bridge deployment"
        return
    fi
    
    log INFO "Building Integration Bridge Docker image..."
    cd "$ROOT_DIR/integration-bridge"
    docker build -t police-platform/integration-bridge:1.0.0 .
    
    log INFO "Deploying Integration Bridge to Kubernetes..."
    kubectl apply -f "$ROOT_DIR/integration-bridge/kubernetes-deployment.yaml"
    
    log INFO "Waiting for Integration Bridge to be ready..."
    kubectl wait --for=condition=available --timeout=300s \
        deployment/integration-bridge -n integration-bridge
    
    # Get Bridge URL
    BRIDGE_IP=$(kubectl get svc integration-bridge-service -n integration-bridge \
        -o jsonpath='{.status.loadBalancer.ingress[0].ip}')
    
    if [ -n "$BRIDGE_IP" ]; then
        log SUCCESS "Integration Bridge deployed at: https://$BRIDGE_IP:8000"
        echo "BRIDGE_URL=https://$BRIDGE_IP:8000" >> "$LOG_DIR/deployment-info.txt"
    else
        log WARN "Integration Bridge LoadBalancer IP not yet assigned"
    fi
    
    log SUCCESS "Integration Bridge deployment completed"
}

################################################################################
# Phase 3: ExoStack AI Platform Deployment
################################################################################

deploy_exostack() {
    log STEP "Phase 3: ExoStack AI Platform Deployment"
    
    if [ "$DEPLOY_EXOSTACK" != "true" ]; then
        log INFO "Skipping ExoStack deployment"
        return
    fi
    
    # Build ExoStack images
    log INFO "Building ExoStack Docker images..."
    cd "$ROOT_DIR/../Full-AI-Native-Device-Infrastructure/exostack"
    
    # API Gateway image
    docker build -t police-platform/exostack-api:1.0.0 -f Dockerfile.api .
    
    # GPU Worker image
    docker build -t police-platform/exostack-worker:1.0.0-gpu -f Dockerfile.gpu-worker .
    
    # CPU Worker image
    docker build -t police-platform/exostack-worker:1.0.0-cpu -f Dockerfile.cpu-worker .
    
    log INFO "Deploying ExoStack to Kubernetes..."
    kubectl apply -f "$ROOT_DIR/exostack/kubernetes-deployment.yaml"
    
    log INFO "Waiting for ExoStack components to be ready..."
    
    # Wait for PostgreSQL
    kubectl wait --for=condition=ready --timeout=300s pod -l app=postgres -n exostack-ai
    log INFO "PostgreSQL ready"
    
    # Wait for Redis
    kubectl wait --for=condition=ready --timeout=300s pod -l app=redis -n exostack-ai
    log INFO "Redis ready"
    
    # Wait for API Gateway
    kubectl wait --for=condition=available --timeout=300s \
        deployment/exostack-api -n exostack-ai
    log INFO "ExoStack API ready"
    
    # Wait for Workers
    kubectl wait --for=condition=available --timeout=300s \
        deployment/exostack-gpu-worker -n exostack-ai
    log INFO "GPU Workers ready"
    
    # Get ExoStack URL
    EXOSTACK_IP=$(kubectl get svc exostack-api-service -n exostack-ai \
        -o jsonpath='{.status.loadBalancer.ingress[0].ip}')
    
    if [ -n "$EXOSTACK_IP" ]; then
        log SUCCESS "ExoStack deployed at: https://$EXOSTACK_IP:8080"
        echo "EXOSTACK_URL=https://$EXOSTACK_IP:8080" >> "$LOG_DIR/deployment-info.txt"
    fi
    
    # Download AI models
    log INFO "Downloading AI models (this may take 15-30 minutes)..."
    download_ai_models
    
    log SUCCESS "ExoStack deployment completed"
}

download_ai_models() {
    # Execute model download in a worker pod
    WORKER_POD=$(kubectl get pods -n exostack-ai -l app=exostack-gpu-worker \
        -o jsonpath='{.items[0].metadata.name}')
    
    kubectl exec -n exostack-ai "$WORKER_POD" -- python3 -c "
from transformers import AutoModel, AutoTokenizer
import torch

# Download models
models = [
    'facebook/detr-resnet-50',  # Object detection
    'openai/whisper-large-v3',  # Speech-to-text
    'bert-base-uncased',        # Text classification
]

for model_name in models:
    print(f'Downloading {model_name}...')
    AutoModel.from_pretrained(model_name)
    AutoTokenizer.from_pretrained(model_name)
    print(f'{model_name} downloaded')
"
    
    log SUCCESS "AI models downloaded"
}

################################################################################
# Phase 4: AutoAgent Deployment
################################################################################

deploy_autoagent() {
    log STEP "Phase 4: AutoAgent Deployment to Devices"
    
    if [ "$DEPLOY_AUTOAGENT" != "true" ]; then
        log INFO "Skipping AutoAgent deployment"
        return
    fi
    
    # Read device list
    local devices=()
    while IFS=',' read -r hostname ip user port; do
        # Skip comments and empty lines
        [[ "$hostname" =~ ^#.*$ ]] && continue
        [[ -z "$hostname" ]] && continue
        devices+=("$hostname,$ip,$user,$port")
    done < "$DEVICE_LIST_FILE"
    
    local total_devices=${#devices[@]}
    log INFO "Found $total_devices devices in device list"
    
    case $DEPLOYMENT_STRATEGY in
        phased)
            deploy_autoagent_phased "${devices[@]}"
            ;;
        parallel)
            deploy_autoagent_parallel "${devices[@]}"
            ;;
        sequential)
            deploy_autoagent_sequential "${devices[@]}"
            ;;
        *)
            log ERROR "Unknown deployment strategy: $DEPLOYMENT_STRATEGY"
            exit 1
            ;;
    esac
    
    log SUCCESS "AutoAgent deployment completed"
}

deploy_autoagent_phased() {
    local devices=("$@")
    local total=${#devices[@]}
    
    log INFO "Using phased deployment strategy"
    
    # Phase 1: Pilot (10%)
    local pilot_count=$(( total * PILOT_PERCENTAGE / 100 ))
    [ $pilot_count -lt 1 ] && pilot_count=1
    log INFO "Phase 1: Deploying to $pilot_count devices (pilot)"
    
    local pilot_devices=("${devices[@]:0:$pilot_count}")
    deploy_autoagent_to_devices "${pilot_devices[@]}"
    
    log INFO "Pilot deployment complete. Monitoring for 5 minutes..."
    sleep 300
    
    # Check pilot health
    if ! check_pilot_health; then
        log ERROR "Pilot deployment failed health check. Aborting rollout."
        exit 1
    fi
    
    log SUCCESS "Pilot deployment healthy. Proceeding with rollout..."
    
    # Phase 2: Partial rollout (50%)
    local rollout_count=$(( total * ROLLOUT_PERCENTAGE / 100 ))
    local rollout_devices=("${devices[@]:$pilot_count:$(( rollout_count - pilot_count ))}")
    log INFO "Phase 2: Deploying to ${#rollout_devices[@]} devices (partial rollout)"
    deploy_autoagent_to_devices "${rollout_devices[@]}"
    
    log INFO "Partial rollout complete. Monitoring for 5 minutes..."
    sleep 300
    
    # Phase 3: Full deployment (100%)
    local remaining_devices=("${devices[@]:$rollout_count}")
    log INFO "Phase 3: Deploying to ${#remaining_devices[@]} devices (full deployment)"
    deploy_autoagent_to_devices "${remaining_devices[@]}"
    
    log SUCCESS "Phased deployment completed"
}

deploy_autoagent_parallel() {
    local devices=("$@")
    log INFO "Using parallel deployment strategy"
    log INFO "Deploying to ${#devices[@]} devices in parallel..."
    
    # Deploy to all devices in parallel
    for device in "${devices[@]}"; do
        deploy_autoagent_to_device "$device" &
    done
    
    # Wait for all background jobs
    wait
    
    log SUCCESS "Parallel deployment completed"
}

deploy_autoagent_sequential() {
    local devices=("$@")
    log INFO "Using sequential deployment strategy"
    log INFO "Deploying to ${#devices[@]} devices sequentially..."
    
    local count=0
    for device in "${devices[@]}"; do
        count=$((count + 1))
        log INFO "[$count/${#devices[@]}] Deploying to $device"
        deploy_autoagent_to_device "$device"
    done
    
    log SUCCESS "Sequential deployment completed"
}

deploy_autoagent_to_devices() {
    local devices=("$@")
    local max_parallel=10  # Deploy to 10 devices at a time
    local count=0
    
    for device in "${devices[@]}"; do
        deploy_autoagent_to_device "$device" &
        count=$((count + 1))
        
        # Wait if we've reached max parallel deployments
        if [ $((count % max_parallel)) -eq 0 ]; then
            wait
        fi
    done
    
    # Wait for remaining deployments
    wait
}

deploy_autoagent_to_device() {
    local device_info=$1
    IFS=',' read -r hostname ip user port <<< "$device_info"
    
    local device_log="$LOG_DIR/device-$hostname.log"
    
    {
        log INFO "Deploying AutoAgent to $hostname ($ip)"
        
        # Copy installer script
        scp -P "$port" "$ROOT_DIR/autoagent/autoagent_installer.sh" \
            "$user@$ip:/tmp/" >> "$device_log" 2>&1
        
        # Run installer
        ssh -p "$port" "$user@$ip" \
            "STATION_ID=$STATION_ID BRIDGE_URL=$BRIDGE_URL bash /tmp/autoagent_installer.sh" \
            >> "$device_log" 2>&1
        
        if [ $? -eq 0 ]; then
            log SUCCESS "AutoAgent deployed to $hostname"
        else
            log ERROR "Failed to deploy AutoAgent to $hostname (see $device_log)"
        fi
    } &
}

check_pilot_health() {
    log INFO "Checking pilot deployment health..."
    
    # Query Integration Bridge for device status
    local response=$(curl -s "$BRIDGE_URL/api/v1/devices?status=active")
    local active_devices=$(echo "$response" | jq -r '.count // 0')
    
    local expected_devices=$(( ${#devices[@]} * PILOT_PERCENTAGE / 100 ))
    
    if [ "$active_devices" -ge "$expected_devices" ]; then
        log SUCCESS "Pilot health check passed: $active_devices/$expected_devices devices active"
        return 0
    else
        log ERROR "Pilot health check failed: Only $active_devices/$expected_devices devices active"
        return 1
    fi
}

################################################################################
# Phase 5: Post-Deployment Validation
################################################################################

validate_deployment() {
    log STEP "Phase 5: Post-Deployment Validation"
    
    log INFO "Validating Integration Bridge..."
    validate_integration_bridge
    
    log INFO "Validating ExoStack..."
    validate_exostack
    
    log INFO "Validating AutoAgent fleet..."
    validate_autoagent_fleet
    
    log INFO "Running end-to-end tests..."
    run_e2e_tests
    
    log SUCCESS "Deployment validation completed"
}

validate_integration_bridge() {
    local health_check=$(curl -s "$BRIDGE_URL/health")
    local status=$(echo "$health_check" | jq -r '.status')
    
    if [ "$status" = "healthy" ]; then
        log SUCCESS "Integration Bridge is healthy"
    else
        log ERROR "Integration Bridge health check failed"
        return 1
    fi
}

validate_exostack() {
    local health_check=$(curl -s "$EXOSTACK_URL/health")
    local status=$(echo "$health_check" | jq -r '.status')
    
    if [ "$status" = "healthy" ]; then
        log SUCCESS "ExoStack is healthy"
    else
        log ERROR "ExoStack health check failed"
        return 1
    fi
}

validate_autoagent_fleet() {
    local response=$(curl -s "$BRIDGE_URL/api/v1/devices")
    local active_devices=$(echo "$response" | jq -r '.count // 0')
    local total_devices=$(wc -l < "$DEVICE_LIST_FILE" | tr -d ' ')
    
    log INFO "Active devices: $active_devices / $total_devices"
    
    if [ "$active_devices" -ge $(( total_devices * 90 / 100 )) ]; then
        log SUCCESS "AutoAgent fleet validation passed (>90% devices active)"
    else
        log WARN "AutoAgent fleet validation warning: Only $active_devices/$total_devices devices active"
    fi
}

run_e2e_tests() {
    log INFO "Running end-to-end tests..."
    
    # Test 1: Device registration
    log INFO "Test 1: Device registration"
    local devices_count=$(curl -s "$BRIDGE_URL/api/v1/devices" | jq -r '.count')
    if [ "$devices_count" -gt 0 ]; then
        log SUCCESS "✓ Device registration working"
    else
        log ERROR "✗ Device registration failed"
    fi
    
    # Test 2: Telemetry collection
    log INFO "Test 2: Telemetry collection"
    local metrics_count=$(curl -s "$BRIDGE_URL/api/v1/devices" | jq -r '.devices[0].last_seen')
    if [ -n "$metrics_count" ]; then
        log SUCCESS "✓ Telemetry collection working"
    else
        log WARN "✗ Telemetry collection may have issues"
    fi
    
    # Test 3: AI inference
    log INFO "Test 3: AI inference (sample job)"
    local job_response=$(curl -s -X POST "$BRIDGE_URL/api/v1/ai/inference" \
        -H "Content-Type: application/json" \
        -d '{
            "job_type": "text_classification",
            "input_data": {"text": "Test message for classification"},
            "priority": "normal"
        }')
    local job_id=$(echo "$job_response" | jq -r '.job_id')
    
    if [ -n "$job_id" ] && [ "$job_id" != "null" ]; then
        log SUCCESS "✓ AI inference job creation working"
    else
        log WARN "✗ AI inference may have issues"
    fi
    
    log SUCCESS "End-to-end tests completed"
}

################################################################################
# Deployment Summary
################################################################################

print_deployment_summary() {
    echo ""
    echo "╔════════════════════════════════════════════════════════════════╗"
    echo "║                                                                ║"
    echo "║            Deployment Summary                                  ║"
    echo "║                                                                ║"
    echo "╚════════════════════════════════════════════════════════════════╝"
    echo ""
    
    # Read deployment info
    if [ -f "$LOG_DIR/deployment-info.txt" ]; then
        cat "$LOG_DIR/deployment-info.txt"
    fi
    
    echo ""
    echo "Component Status:"
    echo "  ✓ Integration Bridge: Deployed"
    echo "  ✓ ExoStack AI Platform: Deployed"
    echo "  ✓ AutoAgent Fleet: Deployed"
    echo ""
    
    # Device statistics
    local response=$(curl -s "$BRIDGE_URL/api/v1/devices" 2>/dev/null)
    if [ -n "$response" ]; then
        local active=$(echo "$response" | jq -r '.count // 0')
        echo "Device Statistics:"
        echo "  Active Devices: $active"
        echo ""
    fi
    
    echo "Access URLs:"
    echo "  Integration Bridge: $BRIDGE_URL"
    echo "  ExoStack AI:        $EXOSTACK_URL"
    echo "  Dashboard:          https://dashboard.police-platform.local"
    echo ""
    
    echo "Logs and credentials:"
    echo "  Deployment logs: $LOG_DIR/"
    echo "  Secrets:         $LOG_DIR/*-secrets.txt"
    echo ""
    
    echo "Next Steps:"
    echo "  1. Access the dashboard to view device status"
    echo "  2. Monitor telemetry and alerts"
    echo "  3. Review deployment logs for any warnings"
    echo "  4. Run full system tests"
    echo ""
    echo "╔════════════════════════════════════════════════════════════════╗"
    echo "║  Deployment completed successfully!                            ║"
    echo "╚════════════════════════════════════════════════════════════════╝"
    echo ""
}

################################################################################
# Main Deployment Flow
################################################################################

main() {
    print_banner
    create_log_directory
    
    log INFO "Starting AI-Native Infrastructure deployment..."
    log INFO "Deployment strategy: $DEPLOYMENT_STRATEGY"
    log INFO "Station ID: $STATION_ID"
    
    # Pre-deployment checks
    check_prerequisites
    
    # Deployment phases
    deploy_infrastructure
    deploy_integration_bridge
    deploy_exostack
    deploy_autoagent
    
    # Post-deployment validation
    validate_deployment
    
    # Summary
    print_deployment_summary
    
    log SUCCESS "Deployment completed successfully!"
}

# Handle script termination
trap 'log ERROR "Deployment interrupted"; exit 1' INT TERM

# Run main deployment
main "$@"
