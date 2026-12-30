import type { UseQueryResult } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import Button from './Button';

type Props<T> = { query: UseQueryResult<T>; children: (data: T) => ReactNode };

// Les trois états d'une lecture : en cours, impossible, arrivée.
const Loaded = <T,>({ query, children }: Props<T>) => {
  if (query.data !== undefined) return children(query.data);
  if (query.isError) {
    return (
      <p role="alert" className="mt-8">
        Chargement impossible. {query.error.message} <Button quiet onClick={() => query.refetch()}>Réessayer</Button>
      </p>
    );
  }
  return <p className="mt-8 text-soft">Chargement…</p>;
};

export default Loaded;
