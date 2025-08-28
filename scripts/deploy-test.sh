#!/bin/bash

# LLM GPU Recommender - Deployment Test Script
# This script tests the production build locally before deployment

set -e

echo "🚀 Starting deployment test for LLM GPU Recommender..."

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Function to print colored output
print_status() {
    echo -e "${GREEN}✓${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}⚠${NC} $1"
}

print_error() {
    echo -e "${RED}✗${NC} $1"
}

# Check Node.js version
echo "Checking Node.js version..."
NODE_VERSION=$(node --version)
if [[ $NODE_VERSION < "v18" ]]; then
    print_error "Node.js version $NODE_VERSION is not supported. Please use Node.js 18 or higher."
    exit 1
fi
print_status "Node.js version: $NODE_VERSION"

# Check npm version
echo "Checking npm version..."
NPM_VERSION=$(npm --version)
print_status "npm version: $NPM_VERSION"

# Clean previous builds
echo "Cleaning previous builds..."
rm -rf .next
rm -rf out
rm -rf node_modules/.cache
print_status "Cleaned previous builds"

# Install dependencies
echo "Installing dependencies..."
npm ci --production=false
print_status "Dependencies installed"

# Run linting
echo "Running ESLint..."
if npm run lint; then
    print_status "ESLint passed"
else
    print_error "ESLint failed"
    exit 1
fi

# Run type checking
echo "Running TypeScript type checking..."
if npx tsc --noEmit; then
    print_status "TypeScript type checking passed"
else
    print_error "TypeScript type checking failed"
    exit 1
fi

# Run tests
echo "Running tests..."
if npm run test; then
    print_status "All tests passed"
else
    print_error "Tests failed"
    exit 1
fi

# Build for production
echo "Building for production..."
if npm run build; then
    print_status "Production build successful"
else
    print_error "Production build failed"
    exit 1
fi

# Check build output
echo "Checking build output..."
if [ -d ".next" ]; then
    print_status "Build directory exists"
    
    # Check for critical files
    if [ -f ".next/BUILD_ID" ]; then
        BUILD_ID=$(cat .next/BUILD_ID)
        print_status "Build ID: $BUILD_ID"
    fi
    
    if [ -d ".next/static" ]; then
        print_status "Static assets generated"
    fi
    
    if [ -d ".next/server" ]; then
        print_status "Server files generated"
    fi
else
    print_error "Build directory not found"
    exit 1
fi

# Test production server (optional)
echo "Testing production server..."
print_warning "Starting production server on port 3000..."
print_warning "Press Ctrl+C to stop the server and continue"

# Start the production server in background
npm run start &
SERVER_PID=$!

# Wait a moment for server to start
sleep 3

# Test if server is responding
if curl -f http://localhost:3000 > /dev/null 2>&1; then
    print_status "Production server is responding"
else
    print_warning "Production server test skipped or failed"
fi

# Kill the server
kill $SERVER_PID 2>/dev/null || true

# Bundle analysis (optional)
echo "Analyzing bundle size..."
if command -v npx &> /dev/null; then
    # Create a simple bundle analysis
    echo "Build size analysis:"
    du -sh .next/static 2>/dev/null || print_warning "Could not analyze static files"
    du -sh .next/server 2>/dev/null || print_warning "Could not analyze server files"
fi

# Final checks
echo "Running final deployment checks..."

# Check for common issues
if grep -r "console.log" src/ --exclude-dir=node_modules 2>/dev/null; then
    print_warning "Found console.log statements in source code"
fi

if grep -r "debugger" src/ --exclude-dir=node_modules 2>/dev/null; then
    print_warning "Found debugger statements in source code"
fi

# Check package.json for production readiness
if grep -q '"private": true' package.json; then
    print_status "Package is marked as private"
else
    print_warning "Package is not marked as private"
fi

echo ""
print_status "🎉 Deployment test completed successfully!"
echo ""
echo "Next steps:"
echo "1. Commit your changes to git"
echo "2. Push to your repository"
echo "3. Deploy to Vercel using: vercel --prod"
echo "4. Or connect your repository to Vercel for automatic deployments"
echo ""
echo "Vercel deployment command:"
echo "  vercel --prod"
echo ""
echo "For first-time setup:"
echo "  npm install -g vercel"
echo "  vercel login"
echo "  vercel"
echo ""