import { useSyncExternalStore } from 'react';

// Sans choix enregistré, l'app suit le réglage de l'appareil. index.html applique déjà
// le thème avant le premier affichage : garder les deux d'accord.
const KEY = 'theme';
const system = window.matchMedia('(prefers-color-scheme: dark)');
const listeners = new Set<() => void>();

const isDark = () => {
  const choice = localStorage.getItem(KEY);
  return choice ? choice === 'dark' : system.matches;
};
const apply = () => {
  document.documentElement.classList.toggle('dark', isDark());
  listeners.forEach((listener) => listener());
};
system.addEventListener('change', apply);

export type Choice = 'light' | 'dark' | 'system';

export const useTheme = () => {
  // Le choix compte aussi : « sombre » et « comme l'appareil » peuvent donner le même affichage.
  const [choice, dark] = useSyncExternalStore((listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }, () => `${localStorage.getItem(KEY) ?? 'system'} ${isDark()}`).split(' ') as [Choice, string];
  const choose = (next: Choice) => {
    if (next === 'system') localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, next);
    apply();
  };
  return { dark: dark === 'true', choice, choose, toggle: () => choose(dark === 'true' ? 'light' : 'dark') };
};
