#!/bin/bash
# File Validation Script
# Checks if all required files exist for the Police Station Monitoring Platform

# Colors
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

echo -e "${BLUE}========================================${NC}"
echo -e "${BLUE}File Validation Check${NC}"
echo -e "${BLUE}========================================${NC}"
echo ""

MISSING_FILES=0
TOTAL_FILES=0

check_file() {
    TOTAL_FILES=$((TOTAL_FILES + 1))
    if [ -f "$1" ]; then
        echo -e "${GREEN}✓${NC} $1"
        return 0
    else
        echo -e "${RED}✗${NC} $1 ${YELLOW}(MISSING)${NC}"
        MISSING_FILES=$((MISSING_FILES + 1))
        return 1
    fi
}

check_directory() {
    TOTAL_FILES=$((TOTAL_FILES + 1))
    if [ -d "$1" ]; then
        echo -e "${GREEN}✓${NC} $1/"
        return 0
    else
        echo -e "${RED}✗${NC} $1/ ${YELLOW}(MISSING)${NC}"
        MISSING_FILES=$((MISSING_FILES + 1))
        return 1
    fi
}

echo -e "${BLUE}=== Core Application Files ===${NC}"
check_file "server/server.js"
check_file "server/package.json"
check_file "agent/agent.js"
check_file "agent/package.json"
check_file "dashboard/package.json"

echo ""
echo -e "${BLUE}=== Testing Infrastructure ===${NC}"
check_file "test_apis.sh"
check_file "tests/websocket_client_test.js"
check_file "tests/setup.js"
check_file "tests/unit/api.test.js"
check_file "tests/integration/websocket.test.js"
check_file "tests/package.json"
check_file "jest.config.js"

echo ""
echo -e "${BLUE}=== Mobile Application ===${NC}"
check_file "mobile/App.js"
check_file "mobile/package.json"
check_file "mobile/src/screens/LoginScreen.js"
check_file "mobile/src/screens/DashboardScreen.js"
check_file "mobile/src/services/ApiService.js"
check_file "mobile/src/services/WebSocketService.js"
check_file "mobile/src/services/NotificationService.js"

echo ""
echo -e "${BLUE}=== Docker Configuration ===${NC}"
check_file "Dockerfile.server"
check_file "Dockerfile.agent"
check_file "Dockerfile.dashboard"
check_file "docker-compose.yml"

echo ""
echo -e "${BLUE}=== CI/CD ===${NC}"
check_file ".github/workflows/ci-cd.yml"

echo ""
echo -e "${BLUE}=== API Documentation ===${NC}"
check_file "postman_collection.json"
check_file "docs/API_DOCUMENTATION.md"

echo ""
echo -e "${BLUE}=== Guides & Documentation ===${NC}"
check_file "DEPLOYMENT_TESTING_GUIDE.md"
check_file "TESTING_STATUS_REPORT.md"
check_file "mobile/MOBILE_DEV_GUIDE.md"
check_file "docs/TESTING_GUIDE.md"
check_file "README_COMPLETE.md"
check_file "DELIVERABLES.md"

echo ""
echo -e "${BLUE}=== Deployment Scripts ===${NC}"
check_file "quick_setup.sh"
check_file "validate_files.sh"
check_file "package.json"

echo ""
echo -e "${BLUE}========================================${NC}"
echo -e "${BLUE}Validation Summary${NC}"
echo -e "${BLUE}========================================${NC}"
echo ""
echo "Total files checked: $TOTAL_FILES"
echo "Missing files: $MISSING_FILES"
echo ""

if [ $MISSING_FILES -eq 0 ]; then
    echo -e "${GREEN}✓ All required files are present!${NC}"
    echo ""
    echo -e "${GREEN}Your Police Station Monitoring Platform is complete.${NC}"
    echo ""
    echo "Next steps:"
    echo "1. Run quick setup: ./quick_setup.sh"
    echo "2. Or follow manual guide: cat DEPLOYMENT_TESTING_GUIDE.md"
    echo ""
    exit 0
else
    echo -e "${RED}✗ $MISSING_FILES file(s) are missing!${NC}"
    echo ""
    echo "Please ensure you have downloaded/cloned the complete project."
    echo "Missing files may cause deployment or testing issues."
    echo ""
    exit 1
fi
