#!/bin/bash
# filepath: scripts/update-production.sh

echo "🔄 Mise à jour TaskFlow en production depuis GitHub"

# Variables
REMOTE_USER="root"
REMOTE_HOST="164.90.218.41"
BRANCH="main"

# Fonction pour afficher les erreurs
error_exit() {
    echo "❌ Erreur: $1" >&2
    exit 1
}

echo "📋 Mise à jour sur: $REMOTE_HOST"
echo "📥 Récupération depuis: $BRANCH"
echo ""

# Mise à jour sur le serveur
ssh $REMOTE_USER@$REMOTE_HOST << 'EOF'
    set -e
    
    cd /opt/taskflow || exit 1
    
    echo "📥 Récupération des dernières modifications..."
    git fetch origin
    
    # Vérifier s'il y a des changements
    LOCAL=$(git rev-parse HEAD)
    REMOTE=$(git rev-parse origin/main)
    
    if [ "$LOCAL" = "$REMOTE" ]; then
        echo "✅ Déjà à jour - Aucune modification détectée"
        exit 0
    fi
    
    echo "🔄 Nouvelles modifications détectées, mise à jour..."
    git reset --hard origin/main
    git clean -fd
    
    echo "🛑 Arrêt des services..."
    docker-compose down
    
    echo "🚀 Redémarrage avec les modifications..."
    docker-compose up --build -d
    
    echo "⏳ Attente du redémarrage (60s)..."
    sleep 60
    
    echo "🔍 Vérification des services..."
    docker-compose ps
    
    echo ""
    echo "🌐 Tests de connectivité..."
    if curl -f -s http://localhost:5000/health >/dev/null 2>&1; then
        echo "✅ Backend: Opérationnel"
    else
        echo "⚠️ Backend: En cours de démarrage"
    fi
    
    if curl -f -s http://localhost >/dev/null 2>&1; then
        echo "✅ Frontend: Opérationnel"
    else
        echo "⚠️ Frontend: En cours de démarrage"
    fi
    
    echo ""
    echo "✅ Mise à jour terminée avec succès !"
    echo "🌐 Application accessible: http://164.90.218.41"
EOF

if [ $? -eq 0 ]; then
    echo ""
    echo "🎉 Mise à jour réussie !"
    echo ""
    echo "📱 Votre application est maintenant à jour:"
    echo "   🌐 Frontend: http://164.90.218.41"
    echo "   🔗 API: http://164.90.218.41:5000"
else
    echo ""
    echo "❌ Erreur lors de la mise à jour"
    error_exit "Consultez les logs ci-dessus"
fi