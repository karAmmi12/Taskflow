#!/bin/bash

echo "🔧 Correction de la connexion backend..."

# Se connecter au serveur et appliquer les corrections
ssh root@164.90.218.41 << 'EOF'
cd /opt/taskflow

echo "🛑 Arrêt des services..."
docker-compose down

echo "⚙️ Correction de la configuration Nginx..."
cat > frontend/nginx.conf << 'NGINX_CONF'
server {
    listen 80;
    server_name localhost;
    root /usr/share/nginx/html;
    index index.html index.htm;

    # Configuration pour SPA
    location / {
        try_files $uri $uri/ /index.html;
        add_header Cache-Control "no-cache, no-store, must-revalidate";
        add_header Pragma "no-cache";
        add_header Expires "0";
    }

    # Proxy pour les appels API - CORRECTION
    location /api/ {
        proxy_pass http://164.90.218.41:5000/api/;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
        proxy_connect_timeout 60s;
        proxy_send_timeout 60s;
        proxy_read_timeout 60s;
    }

    error_page 404 /index.html;
    access_log /var/log/nginx/access.log;
    error_log /var/log/nginx/error.log;
}
NGINX_CONF

echo "⚙️ Correction du docker-compose.yml..."
sed -i 's/- "${BACKEND_PORT}:${BACKEND_PORT}"/- "0.0.0.0:5000:5000"/' docker-compose.yml

echo "⚙️ Mise à jour du .env..."
sed -i 's|VITE_API_URL=.*|VITE_API_URL=http://164.90.218.41:5000/api|' .env

echo "🔥 Suppression des images pour forcer la reconstruction..."
docker rmi taskflow_backend taskflow_frontend 2>/dev/null || true

echo "🚀 Reconstruction et redémarrage..."
docker-compose up --build -d

echo "⏳ Attente du démarrage (90s)..."
sleep 90

echo "🔍 Vérification des services..."
docker-compose ps

echo "🌐 Test de connectivité..."
echo "Backend local:"
curl -s http://localhost:5000/health | head -3

echo ""
echo "Backend externe:"
curl -s http://164.90.218.41:5000/health | head -3

echo ""
echo "Frontend:"
curl -s http://localhost | head -3

echo ""
echo "✅ Correction terminée !"
echo "🌐 Testez votre application sur: http://164.90.218.41"
EOF

echo "🎉 Correction appliquée avec succès !"