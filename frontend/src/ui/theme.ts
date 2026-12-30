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

export const useTheme = () => {
  const dark = useSyncExternalStore((listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }, isDark);
  const toggle = () => {
    localStorage.setItem(KEY, dark ? 'light' : 'dark');
    apply();
  };
  return { dark, toggle };
};
