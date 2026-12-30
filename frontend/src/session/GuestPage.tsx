import type { ReactNode } from 'react';
import { APP_NAME } from '../brand';
import Page from '../ui/Page';

// Les pages avant connexion : une colonne étroite, sans menu.
const GuestPage = ({ title, children }: { title: string; children: ReactNode }) => (
  <main className="mx-auto min-h-dvh max-w-md px-5 py-10 sm:py-24">
    <p className="mb-10 text-lg font-extrabold tracking-tight">{APP_NAME}</p>
    <Page title={title}>{children}</Page>
  </main>
);

export default GuestPage;
