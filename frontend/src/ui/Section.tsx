import { useId, type ReactNode } from 'react';

type Props = { title: string; aside?: ReactNode; children: ReactNode };

const Section = ({ title, aside, children }: Props) => {
  const id = useId();
  return (
    <section aria-labelledby={id} className="mt-14 sm:mt-20">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h2 id={id} className="text-xl font-bold sm:text-2xl tracking-tight">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
};

export default Section;
