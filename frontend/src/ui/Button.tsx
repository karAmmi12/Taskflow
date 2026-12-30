import type { ButtonHTMLAttributes } from 'react';

type Props = ButtonHTMLAttributes<HTMLButtonElement> & { quiet?: boolean };

const Button = ({ quiet = false, className = '', ...props }: Props) => (
  <button
    type="button"
    className={`min-h-11 cursor-pointer font-semibold transition-colors disabled:cursor-default disabled:opacity-50 ${
      quiet
        ? 'px-1 underline underline-offset-4 decoration-line hover:decoration-ink'
        : 'rounded-md border border-ink px-4 hover:bg-ink hover:text-paper'
    } ${className}`}
    {...props}
  />
);

export default Button;
