// Étapes d'une candidature, dans l'ordre. Mêmes codes que l'enum Step du serveur.
export const STEPS = [
  { code: 'spotted', label: 'Repérée', plural: 'Repérées' },
  { code: 'preparing', label: 'En préparation', plural: 'En préparation' },
  { code: 'sent', label: 'Envoyée', plural: 'Envoyées' },
  { code: 'interview', label: 'Entretien', plural: 'Entretiens' },
  { code: 'proposal', label: 'Proposition', plural: 'Propositions' },
  { code: 'accepted', label: 'Acceptée', plural: 'Acceptées' },
  { code: 'rejected', label: 'Refusée', plural: 'Refusées' },
  { code: 'closed', label: 'Sans suite', plural: 'Sans suite' },
] as const;

export type Step = (typeof STEPS)[number]['code'];

export const stepLabel = (code: Step) => STEPS.find((step) => step.code === code)?.label ?? code;

export const ENDED: readonly Step[] = ['accepted', 'rejected', 'closed'];

// Avant l'envoi, une date de candidature n'a pas de sens.
export const isBeforeSending = (code: Step) => code === 'spotted' || code === 'preparing';
