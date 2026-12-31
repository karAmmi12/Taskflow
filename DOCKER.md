# Mettre en production

Trois services : `web` (Caddy : HTTPS, interface), `api` et `db`. Seuls les ports 80 et 443 sont ouverts.

## 1. Préparer le serveur

- Debian 13, 2 Go de mémoire, 20 Go de disque.
- [Docker, depuis son dépôt officiel](https://docs.docker.com/engine/install/debian/), avec le greffon Compose.
- Connexion SSH par clé seulement ; pare-feu de l'hébergeur ouvert sur 22, 80 et 443.
- Sauvegardes et instantanés automatiques de l'hébergeur **désactivés** : voir « Sauvegardes ».
- Chez le gestionnaire du domaine, un enregistrement `A` vers l'adresse IPv4. Pas d'enregistrement `AAAA` : en IPv6, Docker montrerait tous les visiteurs sous la même adresse et les limites de débit seraient partagées.

## 2. Installer

```bash
git clone <adresse du dépôt> /opt/taskflow
cd /opt/taskflow
scripts/new-env.sh <domaine>   # crée .env, avec des secrets tirés au hasard
scripts/update.sh
```

Les clés des sites d'offres sont facultatives et se mettent dans `.env`, directement sur le serveur.

Créer son compte, les inscriptions étant fermées (le mot de passe est demandé, sans s'afficher) :

```bash
docker compose exec api node scripts/create-user.ts <e-mail> <nom>
```

## 3. Vérifier, puis ouvrir la démo

```bash
docker compose exec -T api node --input-type=module - < e2e-production/renderer.mjs
```

La réponse doit contenir `"isolated":true`, et `filters` doit dépasser `own` : le moteur de PDF est bien dans son bac à sable **sur ce serveur**. S'il ne peut pas l'être, Chromium refuse de démarrer et aucun PDF n'est créé.

Vérifier aussi le site en HTTPS et un PDF depuis son compte. Alors seulement, mettre `DEMO_OPEN=true` dans `.env`, puis :

```bash
docker compose up -d --wait
```

## Mettre à jour

```bash
scripts/update.sh              # dernière version de main
scripts/update.sh <version>    # une version précise
```

Le script construit pendant que le site reste en ligne, arrête l'API, sauvegarde, migre et vérifie. Si la nouvelle version ne démarre pas, il restaure la sauvegarde dans une nouvelle base et relance la version d'avant. Les espaces de démonstration ouverts à ce moment-là sont alors perdus. La base abîmée reste en place pour comprendre.

## Sauvegardes

**Règle : une sauvegarde ne contient jamais de données de démonstration.** Un visiteur se voit promettre un effacement après 24 h ; une copie le contredirait. `scripts/backup.sh` retire donc ces espaces, et c'est la seule façon de sauvegarder. Les instantanés de l'hébergeur copient tout le disque, démonstrations comprises : ils restent désactivés.

Chaque nuit, en gardant 14 jours (`crontab -e`) :

```
0 4 * * * cd /opt/taskflow && KEEP_DAYS=14 scripts/backup.sh >> /var/log/taskflow-backup.log 2>&1
```

Une sauvegarde qui reste sur le serveur disparaît avec lui. La copier ailleurs, par exemple depuis son ordinateur :

```bash
rsync -a <serveur>:taskflow-backups/ ~/taskflow-backups/
```

Ces fichiers contiennent des données personnelles : jamais dans Git. Pour restaurer, toujours dans une base nouvelle :

```bash
scripts/restore.sh <sauvegarde> taskflow_restauree
# puis, dans .env : DB_NAME=taskflow_restauree
docker compose up -d --wait
```

## Dépanner

```bash
docker compose ps
docker compose logs --tail 100 api
```

Une base créée avant décembre 2026 n'a pas d'historique de migrations : le démarrage s'arrête sans rien modifier. La sauvegarder, puis lancer une fois `docker compose run --rm api node scripts/baseline.js`.
