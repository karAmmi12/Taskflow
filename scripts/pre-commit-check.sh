#!/bin/bash
# Script de vérification avant commit

echo "🔍 Vérification de sécurité avant commit..."

# Vérifier qu'aucun fichier sensible n'est stagé
SENSITIVE_FILES=(
    ".env"
    ".env.production"
    "backend/.env"
    "frontend/.env"
    "*.log"
    "storage/documents/*.pdf"
    "node_modules/"
)

echo "🔒 Vérification des fichiers sensibles..."
for pattern in "${SENSITIVE_FILES[@]}"; do
    if git diff --cached --name-only | grep -q "$pattern"; then
        echo "❌ ERREUR: Fichier sensible détecté: $pattern"
        echo "   Retirez-le avec: git reset HEAD $pattern"
        exit 1
    fi
done

# Vérifier les secrets potentiels dans le code
echo "🔍 Recherche de secrets potentiels..."
if git diff --cached | grep -E "(password|secret|key|token)" | grep -v "// filepath:" | grep -v "CHANGEZ"; then
    echo "⚠️  ATTENTION: Potentiels secrets détectés dans le code"
    echo "   Vérifiez manuellement les fichiers ci-dessus"
    read -p "Continuer quand même ? (y/N): " -n 1 -r
    echo
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        exit 1
    fi
fi

# Vérifier le .gitignore
echo "📋 Vérification du .gitignore..."
if [ ! -f ".gitignore" ]; then
    echo "❌ ERREUR: Fichier .gitignore manquant"
    exit 1
fi

# Vérifier que .env est bien ignoré
if ! grep -q "^\.env$" .gitignore; then
    echo "❌ ERREUR: .env n'est pas dans le .gitignore"
    exit 1
fi

echo "✅ Vérifications de sécurité réussies"
echo "🚀 Vous pouvez committer en sécurité"