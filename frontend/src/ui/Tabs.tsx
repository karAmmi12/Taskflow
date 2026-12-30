import { NavLink } from 'react-router-dom';

type Props = { label: string; tabs: { to: string; label: string }[] };

const Tabs = ({ label, tabs }: Props) => (
  <nav aria-label={label} className="mt-6 flex gap-6 overflow-x-auto border-b border-line sm:mt-8 sm:gap-8">
    {tabs.map((tab) => (
      <NavLink
        key={tab.to}
        to={tab.to}
        end
        className={({ isActive }) => `-mb-px grid min-h-11 shrink-0 place-items-center border-b-2 font-medium ${
          isActive ? 'border-ink' : 'border-transparent text-soft hover:text-ink'}`}
      >
        {tab.label}
      </NavLink>
    ))}
  </nav>
);

export default Tabs;
