#!/bin/bash

# Configuration
PROJECT_ROOT=$(pwd)
USER=$(whoami)
SERVICES_DIR="/etc/systemd/system"

# App configurations: name, directory, port
APPS=(
    "landing:landing:3000"
    "webtools:webtools:3001"
)

echo "Setting up systemd services for Webtools Monorepo..."
echo "Project Root: $PROJECT_ROOT"
echo "User: $USER"

for app_info in "${APPS[@]}"; do
    IFS=":" read -r NAME DIR PORT <<< "$app_info"
    SERVICE_NAME="webtools-$NAME.service"
    
    echo "Processing $NAME (Port: $PORT)..."

    # Create service file from template
    sed -e "s|{{APP_NAME}}|$NAME|g" \
        -e "s|{{USER}}|$USER|g" \
        -e "s|{{PROJECT_ROOT}}|$PROJECT_ROOT|g" \
        -e "s|{{APP_DIR}}|$DIR|g" \
        -e "s|{{PORT}}|$PORT|g" \
        deploy/webtools.service.template > "deploy/$SERVICE_NAME"

    echo "Created deploy/$SERVICE_NAME"
done

echo ""
echo "To install these services, run the following commands as root:"
echo "------------------------------------------------------------"
for app_info in "${APPS[@]}"; do
    IFS=":" read -r NAME DIR PORT <<< "$app_info"
    SERVICE_NAME="webtools-$NAME.service"
    echo "sudo cp $PROJECT_ROOT/deploy/$SERVICE_NAME $SERVICES_DIR/"
    echo "sudo systemctl daemon-reload"
    echo "sudo systemctl enable $SERVICE_NAME"
    echo "sudo systemctl start $SERVICE_NAME"
    echo ""
done
