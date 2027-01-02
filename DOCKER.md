# Mettre en production

Trois services : `web` (Caddy : HTTPS, interface), `api` et `db`. Seuls les ports 80 et 443 sont ouverts.

Ce guide vise un serveur **Ubuntu 24.04**, ARM64 ou x86, avec l'utilisateur `ubuntu`. Il tient compte des images d'Oracle Cloud. Chaque commande tient sur une ligne.

## 1. Préparer le serveur

Chez l'hébergeur :

- 2 Go de mémoire, 20 Go de disque, connexion par clé SSH.
- Ports 22, 80 et 443 ouverts en TCP. Chez Oracle : *Security List* ou *Network Security Group* du réseau, source `0.0.0.0/0`.
- Sauvegardes et instantanés automatiques du disque **désactivés** : voir « Sauvegardes ». Chez Oracle : aucune *backup policy* sur le *boot volume*.
- Chez le gestionnaire du domaine, un enregistrement `A` vers l'adresse IPv4. Pas d'enregistrement `AAAA` : en IPv6, Docker montrerait tous les visiteurs sous la même adresse et les limites de débit seraient partagées.

Sur le serveur, mettre à jour et n'accepter que les clés SSH :

```bash
sudo apt-get update && sudo NEEDRESTART_MODE=a apt-get full-upgrade -y
sudo NEEDRESTART_MODE=a apt-get install -y ca-certificates curl git openssl rsync cron
printf 'PasswordAuthentication no\nKbdInteractiveAuthentication no\n' | sudo tee /etc/ssh/sshd_config.d/00-cles.conf
sudo sshd -t && sudo systemctl reload ssh
```

Installer Docker [depuis son dépôt officiel](https://docs.docker.com/engine/install/ubuntu/) :

```bash
sudo install -m 0755 -d /etc/apt/keyrings
sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
sudo chmod a+r /etc/apt/keyrings/docker.asc
printf 'Types: deb\nURIs: https://download.docker.com/linux/ubuntu\nSuites: %s\nComponents: stable\nArchitectures: %s\nSigned-By: /etc/apt/keyrings/docker.asc\n' "$(. /etc/os-release && echo "$VERSION_CODENAME")" "$(dpkg --print-architecture)" | sudo tee /etc/apt/sources.list.d/docker.sources
sudo apt-get update && sudo NEEDRESTART_MODE=a apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
sudo usermod -aG docker ubuntu
```

Le groupe `docker` donne à `ubuntu` les mêmes pouvoirs que l'administrateur. Redémarrer, puis se reconnecter :

```bash
sudo reboot
```

### Pare-feu des images Oracle

**Ne rien changer à iptables.** L'image refuse tout sauf SSH dans `INPUT`, et tout dans `FORWARD`. Docker place ses propres règles avant ce refus de `FORWARD`, pour les seuls ports publiés : 80 et 443. Les autres restent fermés, et les règles qui protègent le disque de l'instance restent en place.

- Ne pas utiliser `ufw` : Oracle prévient que l'instance peut ne plus démarrer.
- Ne pas lancer `netfilter-persistent save` ni `reload` : le premier fige les règles de Docker dans le fichier, le second les efface. Si c'est arrivé : `sudo systemctl restart docker`.

### AppArmor

**Ne rien désactiver.** Ubuntu limite les espaces de noms des programmes sans profil, ce qui bloque Chromium lancé directement sur la machine. Ici, il tourne dans un conteneur sous le profil `docker-default`, qui le permet ; `backend/seccomp.json` autorise les appels nécessaires. Inutile donc d'ajouter un profil, `--no-sandbox`, `apparmor=unconfined`, ou de mettre `kernel.apparmor_restrict_unprivileged_userns` à 0.

## 2. Installer

```bash
sudo install -d -o ubuntu -g ubuntu /opt/taskflow
git clone <adresse du dépôt> /opt/taskflow
cd /opt/taskflow
scripts/new-env.sh <domaine>
scripts/update.sh
```

`new-env.sh` crée `.env`, avec des secrets tirés au hasard. Les clés des sites d'offres sont facultatives et se mettent dans ce fichier, directement sur le serveur.

Créer son compte, les inscriptions étant fermées (le mot de passe est demandé, sans s'afficher) :

```bash
docker compose exec api node scripts/create-user.ts <e-mail> "<nom>"
```

## 3. Vérifier, puis ouvrir la démo

```bash
sysctl -n kernel.apparmor_restrict_unprivileged_userns
docker inspect -f '{{.AppArmorProfile}}' taskflow-api-1
docker compose exec -T api node --input-type=module - < e2e-production/renderer.mjs
```

Attendu : `1`, `docker-default`, puis une réponse qui contient `"isolated":true`, avec `filters` plus grand que `own`. Le moteur de PDF est alors dans son bac à sable **sur ce serveur**, AppArmor actif. S'il ne peut pas l'être, Chromium refuse de démarrer et aucun PDF n'est créé.

Vérifier aussi le site en HTTPS et un PDF depuis son compte. Alors seulement, ouvrir la démo :

```bash
sed -i 's/^DEMO_OPEN=.*/DEMO_OPEN=true/' .env && docker compose up -d --wait
```

## Mettre à jour

```bash
scripts/update.sh              # dernière version de main
scripts/update.sh <version>    # une version précise
```

Le script construit pendant que le site reste en ligne, arrête l'API, sauvegarde, migre et vérifie. Si la nouvelle version ne démarre pas, il restaure la sauvegarde dans une nouvelle base et relance la version d'avant. Les espaces de démonstration ouverts à ce moment-là sont alors perdus. La base abîmée reste en place pour comprendre.

## Sauvegardes

**Règle : une sauvegarde ne contient jamais de données de démonstration.** Un visiteur se voit promettre un effacement après 24 h ; une copie le contredirait. `scripts/backup.sh` retire donc ces espaces, et c'est la seule façon de sauvegarder. Les instantanés de l'hébergeur copient tout le disque, démonstrations comprises : ils restent désactivés.

Chaque nuit, en gardant 14 jours :

```bash
(crontab -l 2>/dev/null; echo '0 4 * * * cd /opt/taskflow && KEEP_DAYS=14 scripts/backup.sh >> $HOME/taskflow-backup.log 2>&1') | crontab -
```

Une sauvegarde qui reste sur le serveur disparaît avec lui. La copier ailleurs, par exemple depuis son ordinateur :

```bash
rsync -a --exclude '*.incomplet' ubuntu@<serveur>:taskflow-backups/ ~/taskflow-backups/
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
