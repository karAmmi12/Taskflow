// Avant le premier affichage, pour ne pas éblouir en mode sombre. Voir src/ui/theme.ts.
// Un fichier à part : la politique de sécurité de la page refuse les scripts écrits dans le HTML.
const theme = localStorage.getItem('theme');
document.documentElement.classList.toggle('dark',
  theme ? theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches);
