import { useCallback, useEffect, useRef, useState } from 'react';

const PAUSE = 700; // ms sans frappe avant d'enregistrer

// Enregistre après une pause dans la frappe, un envoi à la fois, toujours le dernier état.
// `flush` attend que tout soit enregistré ; il échoue si l'enregistrement échoue.
export const useAutosave = <T, R>(value: T, save: (value: T) => Promise<R>, onSaved: (result: R) => void) => {
  const latest = useRef({ value, save, onSaved });
  const saved = useRef(value);
  const running = useRef<Promise<void> | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [settled, setSettled] = useState(value);

  useEffect(() => { latest.current = { value, save, onSaved }; });

  const flush = useCallback((): Promise<void> => {
    if (running.current) return running.current;
    const run = (async () => {
      try {
        while (saved.current !== latest.current.value) {
          const sent = latest.current.value;
          const result = await latest.current.save(sent);
          saved.current = sent;
          setSettled(() => sent);
          setError(null);
          latest.current.onSaved(result);
        }
      } catch (failure) {
        setError(failure as Error);
        throw failure;
      }
    })();
    // Libéré après coup : sans rien à enregistrer, `run` est déjà fini à cette ligne.
    running.current = run;
    const release = () => { running.current = null; };
    run.then(release, release);
    return run;
  }, []);

  useEffect(() => {
    if (value === saved.current) return undefined;
    const timer = setTimeout(() => flush().catch(() => {}), PAUSE);
    return () => clearTimeout(timer);
  }, [value, flush]);

  // Quitter l'écran enregistre ce qui reste ; fermer l'onglet prévient.
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => { if (saved.current !== latest.current.value) event.preventDefault(); };
    window.addEventListener('beforeunload', warn);
    return () => {
      window.removeEventListener('beforeunload', warn);
      flush().catch(() => {});
    };
  }, [flush]);

  return { flush, error, pending: settled !== value };
};
