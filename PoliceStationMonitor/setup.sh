#!/bin/bash

# ==========================================================
# Police Station Monitoring Platform v3.0
# Installation and Setup Script
# ==========================================================

set -e  # Exit on error

BLUE='\033[0;34m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

echo "============================================================"
echo "🚀 Police Station Monitoring Platform v3.0"
echo "   Installation & Setup Script"
echo "============================================================"
echo ""

# Function to print colored messages
print_info() {
    echo -e "${BLUE}ℹ️  $1${NC}"
}

print_success() {
    echo -e "${GREEN}✅ $1${NC}"
}

print_warning() {
    echo -e "${YELLOW}⚠️  $1${NC}"
}

print_error() {
    echo -e "${RED}❌ $1${NC}"
}

# Check if running as root
if [ "$EUID" -eq 0 ]; then 
    print_warning "Running as root. This is not recommended for development."
    read -p "Continue anyway? (y/n) " -n 1 -r
    echo
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        exit 1
    fi
fi

# Detect OS
print_info "Detecting operating system..."
OS=""
if [[ "$OSTYPE" == "linux-gnu"* ]]; then
    OS="linux"
    print_success "Detected: Linux"
elif [[ "$OSTYPE" == "darwin"* ]]; then
    OS="macos"
    print_success "Detected: macOS"
elif [[ "$OSTYPE" == "msys" || "$OSTYPE" == "cygwin" ]]; then
    OS="windows"
    print_success "Detected: Windows"
else
    print_error "Unsupported OS: $OSTYPE"
    exit 1
fi

# Check Node.js version
print_info "Checking Node.js version..."
if ! command -v node &> /dev/null; then
    print_error "Node.js is not installed. Please install Node.js 16+ first."
    exit 1
fi

NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 16 ]; then
    print_error "Node.js version must be 16 or higher. Current: $(node -v)"
    exit 1
fi
print_success "Node.js $(node -v) detected"

# Check npm
print_info "Checking npm..."
if ! command -v npm &> /dev/null; then
    print_error "npm is not installed"
    exit 1
fi
print_success "npm $(npm -v) detected"

# Install system dependencies based on OS
print_info "Installing system dependencies..."

if [ "$OS" == "linux" ]; then
    print_info "Installing Linux dependencies..."
    
    # Check if apt-get is available
    if command -v apt-get &> /dev/null; then
        sudo apt-get update
        sudo apt-get install -y \
            build-essential \
            libxtst-dev \
            libpng++-dev \
            dmidecode \
            xdotool \
            scrot \
            foremost \
            testdisk \
            sleuthkit \
            python3 \
            python3-pip
        print_success "Linux dependencies installed"
    else
        print_warning "apt-get not found. Please install dependencies manually."
    fi
    
elif [ "$OS" == "macos" ]; then
    print_info "Installing macOS dependencies..."
    
    # Check if Homebrew is installed
    if ! command -v brew &> /dev/null; then
        print_error "Homebrew not found. Please install Homebrew first:"
        echo "  /bin/bash -c \"\$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)\""
        exit 1
    fi
    
    brew install libpng
    print_success "macOS dependencies installed"
    
elif [ "$OS" == "windows" ]; then
    print_warning "Windows detected. Please ensure you have:"
    echo "  - Visual Studio Build Tools"
    echo "  - Python 3.x"
    echo "  - windows-build-tools (npm install -g windows-build-tools)"
fi

# Install Node.js dependencies
print_info "Installing Node.js dependencies..."
npm install

# Check if robotjs installed successfully
if npm list robotjs &> /dev/null; then
    print_success "robotjs installed successfully (Remote Desktop Control enabled)"
else
    print_warning "robotjs installation failed (Remote Desktop Control will be limited)"
    print_info "You can try manual installation:"
    echo "  npm install robotjs --build-from-source"
fi

# Create .env file if not exists
print_info "Setting up environment configuration..."
if [ ! -f .env ]; then
    cp .env.example .env
    print_success "Created .env file from .env.example"
    print_warning "Please edit .env and configure your settings"
else
    print_info ".env file already exists"
fi

# Create required directories
print_info "Creating required directories..."

DIRECTORIES=(
    "/var/evidence"
    "/var/forensics"
    "/var/forensics/disk-images"
    "/var/forensics/memory-dumps"
    "/var/forensics/recovered-files"
    "/var/forensics/evidence"
    "/var/forensics/recordings"
    "/var/log/police-monitor"
    "/var/log/audit"
    "/var/backups/police-monitor"
)

for DIR in "${DIRECTORIES[@]}"; do
    if [ "$OS" == "windows" ]; then
        # Windows: Create in current directory
        WIN_DIR="./data$(echo $DIR | sed 's/\/var//')"
        mkdir -p "$WIN_DIR"
        print_success "Created: $WIN_DIR"
    else
        # Linux/macOS: Create in /var
        if sudo mkdir -p "$DIR" 2>/dev/null; then
            sudo chown -R $(whoami):$(whoami) "$DIR" 2>/dev/null || true
            sudo chmod 755 "$DIR" 2>/dev/null || true
            print_success "Created: $DIR"
        else
            # Fallback to local directory
            LOCAL_DIR="./data$(echo $DIR | sed 's/\/var//')"
            mkdir -p "$LOCAL_DIR"
            print_warning "Created locally: $LOCAL_DIR (couldn't create in /var)"
        fi
    fi
done

# Check MongoDB
print_info "Checking MongoDB..."
if command -v mongod &> /dev/null; then
    print_success "MongoDB detected"
else
    print_warning "MongoDB not detected. Please install MongoDB:"
    if [ "$OS" == "linux" ]; then
        echo "  https://docs.mongodb.com/manual/tutorial/install-mongodb-on-ubuntu/"
    elif [ "$OS" == "macos" ]; then
        echo "  brew tap mongodb/brew"
        echo "  brew install mongodb-community"
    elif [ "$OS" == "windows" ]; then
        echo "  https://docs.mongodb.com/manual/tutorial/install-mongodb-on-windows/"
    fi
fi

# Check Redis
print_info "Checking Redis..."
if command -v redis-server &> /dev/null; then
    print_success "Redis detected"
else
    print_warning "Redis not detected. Please install Redis:"
    if [ "$OS" == "linux" ]; then
        echo "  sudo apt-get install redis-server"
    elif [ "$OS" == "macos" ]; then
        echo "  brew install redis"
    elif [ "$OS" == "windows" ]; then
        echo "  Download from: https://github.com/microsoftarchive/redis/releases"
    fi
fi

# Installation summary
echo ""
echo "============================================================"
print_success "Installation Complete!"
echo "============================================================"
echo ""
print_info "Next Steps:"
echo ""
echo "1. Configure your environment:"
echo "   nano .env"
echo ""
echo "2. Start MongoDB (if not running):"
if [ "$OS" == "linux" ]; then
    echo "   sudo systemctl start mongod"
elif [ "$OS" == "macos" ]; then
    echo "   brew services start mongodb-community"
elif [ "$OS" == "windows" ]; then
    echo "   net start MongoDB"
fi
echo ""
echo "3. Start Redis (if not running):"
if [ "$OS" == "linux" ]; then
    echo "   sudo systemctl start redis"
elif [ "$OS" == "macos" ]; then
    echo "   brew services start redis"
elif [ "$OS" == "windows" ]; then
    echo "   redis-server"
fi
echo ""
echo "4. Start the server:"
echo "   npm start"
echo ""
echo "5. Access the API:"
echo "   http://localhost:3000/api/health"
echo ""
print_info "Platform Version: 3.0"
print_info "Features:"
echo "  ✓ Evidence Management (Blockchain-style)"
echo "  ✓ Auto-Healing System"
echo "  ✓ Multi-Channel Alerts"
echo "  ✓ Remote Desktop (KVM)"
echo "  ✓ BIOS/Firmware Monitoring"
echo "  ✓ Intel AMT Integration"
echo "  ✓ Hardware Forensics Toolkit"
echo ""
echo "============================================================"
print_success "Ready to deploy! 🚀"
echo "============================================================"
