#!/bin/bash
# API Testing Script - Tests all endpoints using curl
# Run this script after starting the server: ./test_apis.sh

set -e

# Configuration
BASE_URL="${SERVER_URL:-http://localhost:3000}"
AUTH_TOKEN=""

# Colors for output
GREEN='\033[0;32m'
RED='\033[0;31m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo -e "${BLUE}=================================${NC}"
echo -e "${BLUE}Police Station Monitor - API Tests${NC}"
echo -e "${BLUE}=================================${NC}"
echo ""

# Function to print test results
print_result() {
    local test_name=$1
    local status_code=$2
    local expected_code=$3
    
    if [ "$status_code" -eq "$expected_code" ]; then
        echo -e "${GREEN}✓ PASS${NC}: $test_name (Status: $status_code)"
    else
        echo -e "${RED}✗ FAIL${NC}: $test_name (Expected: $expected_code, Got: $status_code)"
    fi
}

#=====================================
# Test 1: Health Check
#=====================================
echo -e "\n${BLUE}Test 1: Health Check${NC}"
response=$(curl -s -w "\n%{http_code}" "$BASE_URL/health")
status_code=$(echo "$response" | tail -n1)
body=$(echo "$response" | head -n-1)
print_result "Health Check" "$status_code" 200
echo "Response: $body"

#=====================================
# Test 2: User Login
#=====================================
echo -e "\n${BLUE}Test 2: User Authentication${NC}"
response=$(curl -s -w "\n%{http_code}" -X POST "$BASE_URL/api/auth/login" \
    -H "Content-Type: application/json" \
    -d '{
        "email": "admin@station.gov.in",
        "password": "Admin@123"
    }')
status_code=$(echo "$response" | tail -n1)
body=$(echo "$response" | head -n-1)
print_result "User Login" "$status_code" 200

# Extract token
AUTH_TOKEN=$(echo "$body" | grep -o '"token":"[^"]*' | cut -d'"' -f4)
if [ -n "$AUTH_TOKEN" ]; then
    echo -e "${GREEN}Token obtained successfully${NC}"
    echo "Token: ${AUTH_TOKEN:0:20}..."
else
    echo -e "${RED}Failed to obtain token${NC}"
    exit 1
fi

#=====================================
# Test 3: Get All Stations
#=====================================
echo -e "\n${BLUE}Test 3: Get All Stations${NC}"
response=$(curl -s -w "\n%{http_code}" "$BASE_URL/api/stations" \
    -H "Authorization: Bearer $AUTH_TOKEN")
status_code=$(echo "$response" | tail -n1)
body=$(echo "$response" | head -n-1)
print_result "Get Stations" "$status_code" 200
echo "Stations count: $(echo "$body" | grep -o '"stationId"' | wc -l)"

#=====================================
# Test 4: Get All Devices
#=====================================
echo -e "\n${BLUE}Test 4: Get All Devices${NC}"
response=$(curl -s -w "\n%{http_code}" "$BASE_URL/api/devices" \
    -H "Authorization: Bearer $AUTH_TOKEN")
status_code=$(echo "$response" | tail -n1)
body=$(echo "$response" | head -n-1)
print_result "Get Devices" "$status_code" 200
echo "Devices count: $(echo "$body" | grep -o '"deviceId"' | wc -l)"

#=====================================
# Test 5: Get Device Details
#=====================================
echo -e "\n${BLUE}Test 5: Get Device Details${NC}"
# Extract first device ID from previous response
DEVICE_ID=$(echo "$body" | grep -o '"deviceId":"[^"]*' | head -1 | cut -d'"' -f4)

if [ -n "$DEVICE_ID" ]; then
    response=$(curl -s -w "\n%{http_code}" "$BASE_URL/api/devices/$DEVICE_ID" \
        -H "Authorization: Bearer $AUTH_TOKEN")
    status_code=$(echo "$response" | tail -n1)
    body=$(echo "$response" | head -n-1)
    print_result "Get Device Details" "$status_code" 200
    echo "Device ID: $DEVICE_ID"
else
    echo -e "${RED}No device ID found to test${NC}"
fi

#=====================================
# Test 6: Get Alerts
#=====================================
echo -e "\n${BLUE}Test 6: Get Alerts${NC}"
response=$(curl -s -w "\n%{http_code}" "$BASE_URL/api/alerts?status=open" \
    -H "Authorization: Bearer $AUTH_TOKEN")
status_code=$(echo "$response" | tail -n1)
body=$(echo "$response" | head -n-1)
print_result "Get Alerts" "$status_code" 200
echo "Open alerts: $(echo "$body" | grep -o '"alertId"' | wc -l)"

#=====================================
# Test 7: Get Analytics Dashboard
#=====================================
echo -e "\n${BLUE}Test 7: Get Analytics Dashboard${NC}"
response=$(curl -s -w "\n%{http_code}" "$BASE_URL/api/analytics/dashboard" \
    -H "Authorization: Bearer $AUTH_TOKEN")
status_code=$(echo "$response" | tail -n1)
body=$(echo "$response" | head -n-1)
print_result "Get Dashboard Analytics" "$status_code" 200

#=====================================
# Test 8: Get System Metrics
#=====================================
echo -e "\n${BLUE}Test 8: Get System Metrics${NC}"
response=$(curl -s -w "\n%{http_code}" "$BASE_URL/api/metrics" \
    -H "Authorization: Bearer $AUTH_TOKEN")
status_code=$(echo "$response" | tail -n1)
body=$(echo "$response" | head -n-1)
print_result "Get System Metrics" "$status_code" 200

#=====================================
# Test 9: Create Alert (Simulated)
#=====================================
echo -e "\n${BLUE}Test 9: Create Test Alert${NC}"
response=$(curl -s -w "\n%{http_code}" -X POST "$BASE_URL/api/alerts" \
    -H "Authorization: Bearer $AUTH_TOKEN" \
    -H "Content-Type: application/json" \
    -d '{
        "deviceId": "TEST_DEVICE_001",
        "stationId": "TEST_PS001",
        "alertType": "device_offline",
        "severity": "high",
        "message": "Test alert from API testing script"
    }')
status_code=$(echo "$response" | tail -n1)
body=$(echo "$response" | head -n-1)
print_result "Create Alert" "$status_code" 201

#=====================================
# Test 10: Update Device Status
#=====================================
echo -e "\n${BLUE}Test 10: Update Device Status${NC}"
if [ -n "$DEVICE_ID" ]; then
    response=$(curl -s -w "\n%{http_code}" -X PATCH "$BASE_URL/api/devices/$DEVICE_ID" \
        -H "Authorization: Bearer $AUTH_TOKEN" \
        -H "Content-Type: application/json" \
        -d '{
            "status": "online"
        }')
    status_code=$(echo "$response" | tail -n1)
    body=$(echo "$response" | head -n-1)
    print_result "Update Device Status" "$status_code" 200
else
    echo -e "${RED}No device ID available for testing${NC}"
fi

#=====================================
# Test 11: Search Devices
#=====================================
echo -e "\n${BLUE}Test 11: Search Devices${NC}"
response=$(curl -s -w "\n%{http_code}" "$BASE_URL/api/devices?status=online&type=CCTV" \
    -H "Authorization: Bearer $AUTH_TOKEN")
status_code=$(echo "$response" | tail -n1)
body=$(echo "$response" | head -n-1)
print_result "Search Devices" "$status_code" 200

#=====================================
# Test 12: Unauthorized Access Test
#=====================================
echo -e "\n${BLUE}Test 12: Unauthorized Access (Security Test)${NC}"
response=$(curl -s -w "\n%{http_code}" "$BASE_URL/api/devices" \
    -H "Authorization: Bearer invalid_token_12345")
status_code=$(echo "$response" | tail -n1)
print_result "Unauthorized Access Block" "$status_code" 401

#=====================================
# Summary
#=====================================
echo -e "\n${BLUE}=================================${NC}"
echo -e "${BLUE}Test Suite Completed${NC}"
echo -e "${BLUE}=================================${NC}"
echo ""
echo "Server URL: $BASE_URL"
echo "Total Tests: 12"
echo ""
echo -e "${GREEN}Next Steps:${NC}"
echo "1. Review test results above"
echo "2. Check server logs for any errors"
echo "3. Test WebSocket connections with: node tests/websocket_client_test.js"
echo "4. Import Postman collection for interactive API testing"
echo ""
