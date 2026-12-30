import { useEffect, type ReactNode } from 'react';
import { APP_NAME } from '../brand';

type Props = { title: string; intro?: ReactNode; children: ReactNode };

// Titre de la page et de l'onglet.
const Page = ({ title, intro, children }: Props) => {
  useEffect(() => { document.title = `${title}, ${APP_NAME}`; }, [title]);
  return (
    <>
      <h1 className="text-[1.6875rem] font-extrabold leading-tight tracking-[-0.03em] sm:text-5xl">{title}</h1>
      {intro && <div className="mt-2 text-lg text-soft sm:text-xl">{intro}</div>}
      {children}
    </>
  );
};

export default Page;
