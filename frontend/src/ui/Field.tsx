import { useId, type InputHTMLAttributes, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';

// `optional` se dit dans les formulaires où d'autres champs sont obligatoires.
type Common = { label: string; hint?: string; optional?: boolean; className?: string };
type Props = Common & (
  | ({ as?: 'input' } & InputHTMLAttributes<HTMLInputElement>)
  | ({ as: 'textarea' } & TextareaHTMLAttributes<HTMLTextAreaElement>)
  | ({ as: 'select' } & SelectHTMLAttributes<HTMLSelectElement>)
);

const box = 'mt-1 block w-full rounded-md border border-soft bg-paper px-3 text-base text-ink';

const Field = ({ label, hint, optional = false, className = '', ...props }: Props) => {
  const id = useId();
  const shared = { id, 'aria-describedby': hint && `${id}-aide` };
  const { as, ...rest } = props;
  return (
    <div className={className}>
      <label htmlFor={id} className="font-medium">
        {label}{optional && <span className="font-normal text-soft"> (facultatif)</span>}
      </label>
      {as === 'textarea' && <textarea rows={5} {...rest as TextareaHTMLAttributes<HTMLTextAreaElement>} {...shared} className={`${box} py-2`} />}
      {as === 'select' && <select {...rest as SelectHTMLAttributes<HTMLSelectElement>} {...shared} className={`${box} min-h-11`} />}
      {(!as || as === 'input') && <input {...rest as InputHTMLAttributes<HTMLInputElement>} {...shared} className={`${box} min-h-11`} />}
      {hint && <p id={`${id}-aide`} className="mt-1 text-sm text-soft">{hint}</p>}
    </div>
  );
};

export default Field;
