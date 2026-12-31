# Sécurité

Pour signaler une faille, ouvrir un [avis privé sur GitHub](../../security/advisories/new) plutôt qu'un ticket public.

## Secrets

Ils vivent dans `.env`, sur le serveur, lisible par son seul propriétaire. `scripts/new-env.sh` les tire au hasard et ne les affiche pas. Aucun fichier `.env` ne va dans Git.

## Comptes

- Inscriptions fermées par défaut. Mots de passe hachés avec bcrypt.
- Session dans un cookie signé, illisible par la page, envoyé seulement en HTTPS et jamais par un autre site.
- Connexions ratées, inscriptions et recherches limitées par adresse ou par compte.
- Chaque lecture et chaque écriture est filtrée par compte.

## Démo publique

Un espace par visiteur, sans mot de passe, effacé après 24 h ou dès qu'on la quitte. Aucune clé, aucun appel aux sites d'offres. Nombre d'espaces, de PDF et de modifications limité.

## PDF

Le texte saisi est échappé avant d'entrer dans la page. Le moteur de rendu tourne sans script, sans réseau, sans les secrets du serveur, dans le bac à sable de Chromium ; sans bac à sable, il refuse de démarrer. `backend/test/isolation.test.ts` essaie d'en sortir.

## Serveur

- Seuls les ports 80 et 443 sont ouverts ; la base n'a aucun accès à Internet.
- L'API et le site tournent sans droit d'administrateur, sans capacité Linux ajoutée hormis l'écoute des ports web, sur un disque en lecture seule.
- `backend/seccomp.json` est le profil par défaut de Docker, plus les quatre appels système que demande le bac à sable de Chromium (`clone`, `unshare`, `setns`, `chroot`). En contrepartie, le noyau du serveur doit rester à jour.
- Les sauvegardes excluent les espaces de démonstration.

`npm run test:prod` vérifie ces points sur la vraie configuration.
