#!/bin/bash
# Quick Setup Script for Police Station Monitoring Platform
# This script automates the initial setup process

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Functions
print_header() {
    echo -e "${BLUE}=======================================${NC}"
    echo -e "${BLUE}$1${NC}"
    echo -e "${BLUE}=======================================${NC}"
    echo ""
}

print_success() {
    echo -e "${GREEN}✓ $1${NC}"
}

print_error() {
    echo -e "${RED}✗ $1${NC}"
}

print_info() {
    echo -e "${YELLOW}ℹ $1${NC}"
}

check_command() {
    if command -v $1 &> /dev/null; then
        print_success "$1 is installed"
        return 0
    else
        print_error "$1 is not installed"
        return 1
    fi
}

# Main Script
print_header "Police Station Monitoring Platform - Quick Setup"

# Step 1: Check Prerequisites
print_header "Step 1: Checking Prerequisites"

MISSING_DEPS=0

check_command "node" || MISSING_DEPS=1
check_command "npm" || MISSING_DEPS=1
check_command "docker" || print_info "Docker not found (optional - recommended)"
check_command "docker-compose" || print_info "Docker Compose not found (optional - recommended)"
check_command "mongod" || print_info "MongoDB not found (will use Docker)"
check_command "redis-cli" || print_info "Redis not found (will use Docker)"

if [ $MISSING_DEPS -eq 1 ]; then
    print_error "Missing required dependencies. Please install Node.js and npm."
    echo ""
    echo "Visit: https://nodejs.org/"
    exit 1
fi

echo ""

# Step 2: Choose Deployment Method
print_header "Step 2: Choose Deployment Method"
echo "1) Docker Compose (Recommended - includes all dependencies)"
echo "2) Manual Setup (Requires MongoDB and Redis installed)"
echo ""
read -p "Select option (1 or 2): " DEPLOY_METHOD

echo ""

if [ "$DEPLOY_METHOD" == "1" ]; then
    # Docker Compose Setup
    print_header "Docker Compose Deployment"
    
    # Check Docker availability
    if ! command -v docker &> /dev/null || ! command -v docker-compose &> /dev/null; then
        print_error "Docker and Docker Compose are required for this method"
        print_info "Please install Docker from: https://docs.docker.com/get-docker/"
        exit 1
    fi
    
    # Create environment files
    print_info "Creating environment configuration..."
    
    # Server .env
    if [ ! -f "server/.env" ]; then
        cat > server/.env << EOF
NODE_ENV=production
PORT=3000
MONGODB_URI=mongodb://mongodb:27017/police_monitor
REDIS_URL=redis://redis:6379
JWT_SECRET=$(openssl rand -base64 32)
JWT_EXPIRY=24h
CORS_ORIGIN=http://localhost:3001
LOG_LEVEL=info
RATE_LIMIT_WINDOW=15
RATE_LIMIT_MAX_REQUESTS=100
EOF
        print_success "Created server/.env"
    else
        print_info "server/.env already exists"
    fi
    
    # Dashboard .env.local
    if [ ! -f "dashboard/.env.local" ]; then
        cat > dashboard/.env.local << EOF
NEXT_PUBLIC_API_URL=http://localhost:3000
NEXT_PUBLIC_WS_URL=ws://localhost:3000
EOF
        print_success "Created dashboard/.env.local"
    else
        print_info "dashboard/.env.local already exists"
    fi
    
    echo ""
    
    # Build and start containers
    print_info "Building Docker images... (this may take a few minutes)"
    docker-compose build
    
    echo ""
    print_info "Starting containers..."
    docker-compose up -d
    
    echo ""
    print_success "Docker containers started successfully!"
    
    # Wait for services to be ready
    print_info "Waiting for services to initialize..."
    sleep 10
    
    # Check health
    echo ""
    print_info "Checking service health..."
    
    if curl -s http://localhost:3000/health | grep -q "healthy"; then
        print_success "Server is healthy"
    else
        print_error "Server health check failed"
    fi
    
    echo ""
    print_header "Deployment Complete!"
    echo ""
    echo -e "${GREEN}✓ Platform is running!${NC}"
    echo ""
    echo "Access points:"
    echo "  - Dashboard: http://localhost:3001"
    echo "  - API Server: http://localhost:3000"
    echo "  - Health Check: http://localhost:3000/health"
    echo ""
    echo "Default credentials:"
    echo "  Email: admin@station.gov.in"
    echo "  Password: Admin@123"
    echo ""
    echo "View logs:"
    echo "  docker-compose logs -f"
    echo ""
    
elif [ "$DEPLOY_METHOD" == "2" ]; then
    # Manual Setup
    print_header "Manual Deployment"
    
    # Check MongoDB
    if ! command -v mongod &> /dev/null; then
        print_error "MongoDB is not installed"
        print_info "Install from: https://www.mongodb.com/try/download/community"
        exit 1
    fi
    
    # Check Redis
    if ! command -v redis-cli &> /dev/null; then
        print_error "Redis is not installed"
        print_info "Install from: https://redis.io/download"
        exit 1
    fi
    
    # Check if MongoDB is running
    if ! mongosh --eval "db.adminCommand('ping')" &> /dev/null; then
        print_error "MongoDB is not running"
        print_info "Start with: sudo systemctl start mongod"
        exit 1
    fi
    
    # Check if Redis is running
    if ! redis-cli ping &> /dev/null; then
        print_error "Redis is not running"
        print_info "Start with: sudo systemctl start redis"
        exit 1
    fi
    
    print_success "MongoDB and Redis are running"
    
    # Create environment files
    echo ""
    print_info "Creating environment configuration..."
    
    # Server .env
    if [ ! -f "server/.env" ]; then
        cat > server/.env << EOF
NODE_ENV=production
PORT=3000
MONGODB_URI=mongodb://localhost:27017/police_monitor
REDIS_URL=redis://localhost:6379
JWT_SECRET=$(openssl rand -base64 32)
JWT_EXPIRY=24h
CORS_ORIGIN=http://localhost:3001
LOG_LEVEL=info
RATE_LIMIT_WINDOW=15
RATE_LIMIT_MAX_REQUESTS=100
EOF
        print_success "Created server/.env"
    else
        print_info "server/.env already exists"
    fi
    
    # Dashboard .env.local
    if [ ! -f "dashboard/.env.local" ]; then
        cat > dashboard/.env.local << EOF
NEXT_PUBLIC_API_URL=http://localhost:3000
NEXT_PUBLIC_WS_URL=ws://localhost:3000
EOF
        print_success "Created dashboard/.env.local"
    else
        print_info "dashboard/.env.local already exists"
    fi
    
    # Install dependencies
    echo ""
    print_info "Installing server dependencies..."
    cd server && npm install --silent && cd ..
    print_success "Server dependencies installed"
    
    echo ""
    print_info "Installing dashboard dependencies..."
    cd dashboard && npm install --silent && cd ..
    print_success "Dashboard dependencies installed"
    
    echo ""
    print_info "Installing agent dependencies..."
    cd agent && npm install --silent && cd ..
    print_success "Agent dependencies installed"
    
    # Check if PM2 is installed
    echo ""
    if ! command -v pm2 &> /dev/null; then
        print_info "Installing PM2 process manager..."
        npm install -g pm2
        print_success "PM2 installed"
    else
        print_success "PM2 is already installed"
    fi
    
    # Start services with PM2
    echo ""
    print_info "Starting services with PM2..."
    
    cd server
    pm2 start server.js --name police-monitor-server
    cd ..
    
    cd dashboard
    # Build dashboard first
    npm run build --silent
    pm2 start npm --name police-monitor-dashboard -- start
    cd ..
    
    print_success "Services started with PM2"
    
    # Save PM2 configuration
    pm2 save
    
    echo ""
    print_header "Deployment Complete!"
    echo ""
    echo -e "${GREEN}✓ Platform is running!${NC}"
    echo ""
    echo "Access points:"
    echo "  - Dashboard: http://localhost:3001"
    echo "  - API Server: http://localhost:3000"
    echo "  - Health Check: http://localhost:3000/health"
    echo ""
    echo "Default credentials:"
    echo "  Email: admin@station.gov.in"
    echo "  Password: Admin@123"
    echo ""
    echo "Manage services:"
    echo "  pm2 list                    - View all services"
    echo "  pm2 logs                    - View logs"
    echo "  pm2 restart all             - Restart services"
    echo "  pm2 stop all                - Stop services"
    echo "  pm2 startup                 - Enable auto-start on boot"
    echo ""
    
else
    print_error "Invalid option selected"
    exit 1
fi

# Final steps
print_header "Next Steps"
echo "1. Test the platform:"
echo "   ./test_apis.sh"
echo ""
echo "2. Test WebSocket connections:"
echo "   cd tests && node websocket_client_test.js"
echo ""
echo "3. Run comprehensive tests:"
echo "   npm test"
echo ""
echo "4. Import Postman collection:"
echo "   Open Postman and import: postman_collection.json"
echo ""
echo "5. Setup mobile app:"
echo "   cd mobile && npm install"
echo "   npm run android  (or npm run ios)"
echo ""
echo "6. Read the deployment guide:"
echo "   cat DEPLOYMENT_TESTING_GUIDE.md"
echo ""
echo ""
print_success "Setup complete! Enjoy the Police Station Monitoring Platform!"
echo ""
