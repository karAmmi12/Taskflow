# Glossaire

Les mots du projet, avec leur nom dans le code.

| Terme | Sens | Dans le code |
|---|---|---|
| **Offre** | Une annonce trouvée par une alerte. Elle reste « à trier » tant qu'elle ne mène à aucune candidature. | `JobOffer` |
| **Alerte** | Une recherche enregistrée, relancée chaque jour ou chaque semaine. | `JobAlert` |
| **Source** | Un site qui fournit des offres : Adzuna, France Travail, ou des exemples en mémoire. | `src/offers/source.ts` |
| **Collecte** | Interroger les sources pour une alerte, retirer les doublons, noter et enregistrer. | `src/offers/collect.ts` |
| **Candidature** | Le suivi d'un poste, de l'annonce repérée jusqu'à sa fin. Plusieurs offres identiques peuvent mener à la même candidature. | `Application`, `src/candidature.ts` |
| **Étape** | Où en est la candidature : repérée, en préparation, envoyée, entretien, proposition. | `Step` |
| **Fin** | Dernière étape : acceptée, refusée, sans suite. | `Step` |
| **Événement** | Un fait daté de la candidature : changement d'étape, relance, entretien ou réponse. | `ApplicationEvent` |
| **Prévu** | Se dit d'un entretien ou d'une relance que personne n'a confirmé, même si la date est passée. | `done: false` |
| **Date à confirmer** | Date reprise de l'ancienne app, qui la remplissait toute seule. | `certainty: to_confirm` |
| **Date inconnue** | Le fait est certain, pas sa date. Elle n'est jamais remplacée par une date plausible. | `certainty: unknown` |
| **Relance** | Message envoyé après un silence. C'est un événement, pas une étape. | `follow_up` |
| **Signe** | Ce qui vient de l'entreprise : réponse, entretien, proposition. | `isSign` dans `frontend/src/domain/thread.ts` |
| **Silence** | Les jours écoulés depuis le dernier signe, ou depuis l'envoi. Une relance ne le rompt pas. | `silence` |
| **Fil** | Une candidature en cours, dessinée sur l'axe des jours. | `Thread` |
| **Tâche** | Une chose à faire, rattachée à une candidature ou libre. | `Task` |
| **Type** | Stage ou emploi. À ne pas confondre avec l'étape, `step` dans le code. | `type` |
| **Profil** | Le parcours de l'utilisateur, une seule fois. Chaque élément y garde le même identifiant. | `UserProfile`, `src/profile.ts` |
| **Document** | Un CV ou une lettre : un contenu enregistré, copié du profil puis modifiable à part. | `GeneratedDocument`, `src/documents/content.ts` |
| **Modèle** | La mise en page d'un CV, à une ou deux colonnes. L'aperçu et le PDF viennent du même HTML. | `src/documents/html.ts` |
| **Espace de démonstration** | Un compte rempli d'une recherche fictive, ouvert par « Essayer » et effacé après 24 h. Sans mot de passe, sans clé, sans vraie source d'offres. | `demoExpiresAt`, `src/demo/space.ts` |
