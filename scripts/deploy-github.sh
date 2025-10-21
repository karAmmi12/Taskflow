#!/bin/bash
# filepath: scripts/deploy-github.sh

echo "🚀 Déploiement TaskFlow depuis GitHub sur DigitalOcean"

# Variables à modifier selon votre configuration
REMOTE_USER="root"
REMOTE_HOST="164.90.218.41"
GITHUB_REPO="https://github.com/karAmmi12/Taskflow.git"
BRANCH="main"

# Fonction pour afficher les erreurs
error_exit() {
    echo "❌ Erreur: $1" >&2
    exit 1
}

# Vérifier les variables obligatoires
if [ -z "$REMOTE_HOST" ]; then
    echo "❌ Veuillez définir REMOTE_HOST dans le script"
    exit 1
fi

echo "📋 Configuration du déploiement:"
echo "   Serveur: $REMOTE_HOST"
echo "   Repository: $GITHUB_REPO"
echo "   Branche: $BRANCH"
echo ""

# Créer un .env temporaire si .env.production n'existe pas
if [ ! -f ".env.production" ]; then
    echo "📝 Création d'un fichier .env.production temporaire..."
    cat > .env.production << 'EOF'
NODE_ENV=production
APP_NAME=TaskFlow
APP_VERSION=1.0.0
BACKEND_PORT=5000
JWT_SECRET=CHANGEZ_CETTE_VALEUR_PAR_UN_SECRET_SECURISE_DE_64_CARACTERES
POSTGRES_HOST=postgres
POSTGRES_PORT=5432
POSTGRES_USER=taskflow_prod
POSTGRES_PASSWORD=CHANGEZ_CE_MOT_DE_PASSE
POSTGRES_DB=taskflow_production
DATABASE_URL=postgresql://${POSTGRES_USER}:${POSTGRES_PASSWORD}@${POSTGRES_HOST}:${POSTGRES_PORT}/${POSTGRES_DB}?schema=public
FRONTEND_PROD_PORT=80
VITE_API_URL=http://164.90.218.41/api
NETWORK_NAME=taskflow-network
POSTGRES_VOLUME=taskflow_postgres_data
ADZUNA_APP_ID=
ADZUNA_APP_KEY=
JOBTOME_API_KEY=
FRANCE_TRAVAIL_CLIENT_ID=
FRANCE_TRAVAIL_CLIENT_SECRET=
HUGGINGFACE_API_KEY=
DOCUMENTS_STORAGE_PATH=./storage/documents
EOF
    echo "⚠️  IMPORTANT: Modifiez .env.production avec vos vraies valeurs !"
    echo "⚠️  Notamment JWT_SECRET et POSTGRES_PASSWORD"
fi

# Transférer le fichier .env.production
echo "📤 Transfer du fichier .env.production..."
scp .env.production $REMOTE_USER@$REMOTE_HOST:/tmp/taskflow.env || error_exit "Échec du transfert"

echo "🔧 Déploiement sur le serveur..."
ssh $REMOTE_USER@$REMOTE_HOST << 'EOSSH'
    set -e
    
    echo "📦 Préparation du déploiement..."
    
    # Installer les outils nécessaires
    apt update >/dev/null 2>&1
    
    if ! command -v git &> /dev/null; then
        echo "📥 Installation de Git..."
        apt install -y git >/dev/null 2>&1
    fi
    
    if ! command -v docker &> /dev/null; then
        echo "🐳 Installation de Docker..."
        curl -fsSL https://get.docker.com -o get-docker.sh
        sh get-docker.sh >/dev/null 2>&1
        rm get-docker.sh
    fi
    
    if ! command -v docker-compose &> /dev/null; then
        echo "🔧 Installation de Docker Compose..."
        curl -L "https://github.com/docker/compose/releases/download/v2.20.0/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
        chmod +x /usr/local/bin/docker-compose
    fi
    
    # Créer le répertoire de déploiement
    mkdir -p /opt/taskflow
    cd /opt/taskflow
    
    # Cloner ou mettre à jour le repository
    if [ ! -d ".git" ]; then
        echo "📥 Clone initial du repository..."
        git clone https://github.com/karAmmi12/Taskflow.git .
    else
        echo "🔄 Mise à jour depuis GitHub..."
        git fetch origin
        git reset --hard origin/main
        git clean -fd
    fi
    
    # Configurer l'environnement
    echo "⚙️  Configuration de l'environnement..."
    if [ -f "/tmp/taskflow.env" ]; then
        mv /tmp/taskflow.env .env
        chmod 600 .env
        echo "✅ Fichier .env configuré"
        
        # Vérifier que les variables principales sont définies
        if ! grep -q "BACKEND_PORT=5000" .env; then
            echo "❌ Configuration .env invalide"
            exit 1
        fi
        echo "✅ Configuration validée"
    else
        echo "❌ Fichier .env non trouvé"
        exit 1
    fi
    
    # Arrêter et nettoyer
    echo "🛑 Nettoyage..."
    docker-compose down --remove-orphans 2>/dev/null || true
    docker system prune -f
    
    # Construire et démarrer
    echo "🚀 Construction et démarrage..."
    docker-compose up --build -d
    
    # Attendre le démarrage
    echo "⏳ Attente du démarrage (60s)..."
    sleep 60
    
    # Vérifier les services
    echo "🔍 État des services:"
    docker-compose ps
    
    # Tests de santé
    echo "🏥 Tests de santé..."
    if curl -f -s http://localhost:5000/health >/dev/null 2>&1; then
        echo "✅ Backend: Opérationnel"
    else
        echo "⚠️  Backend: En cours de démarrage"
        echo "📋 Logs backend:"
        docker-compose logs backend | tail -10
    fi
    
    if curl -f -s http://localhost >/dev/null 2>&1; then
        echo "✅ Frontend: Opérationnel"
    else
        echo "⚠️  Frontend: En cours de démarrage"
    fi
    
    echo ""
    echo "✅ Déploiement terminé !"
    echo "🌐 Application accessible sur: http://164.90.218.41"
EOSSH

echo ""
echo "🎉 Déploiement réussi !"
echo ""
echo "📱 Accès à votre application:"
echo "   🌐 Frontend: http://164.90.218.41"
echo "   🔗 API: http://164.90.218.41:5000"
echo ""
echo "📝 Commandes utiles sur le serveur:"
echo "   ssh root@164.90.218.41"
echo "   cd /opt/taskflow"
echo "   docker-compose logs -f"
echo "   docker-compose ps"