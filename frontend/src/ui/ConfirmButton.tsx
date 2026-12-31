import { useState } from 'react';
import Button from './Button';

type Props = { label: string; question: string; keep?: string; disabled?: boolean; onConfirm: () => void };

// Demande confirmation sur place, sans fenêtre.
const ConfirmButton = ({ label, question, keep = 'Garder', disabled, onConfirm }: Props) => {
  const [asking, setAsking] = useState(false);
  const [kept, setKept] = useState(false); // Après avoir renoncé, le clavier revient sur le bouton de départ
  if (!asking) return <Button quiet autoFocus={kept} disabled={disabled} onClick={() => setAsking(true)}>{label}</Button>;
  return (
    <span role="group" aria-label={question} className="inline-flex flex-wrap items-center gap-x-4 gap-y-1">
      <span>{question}</span>
      <Button disabled={disabled} onClick={onConfirm}>{label}</Button>
      <Button quiet autoFocus onClick={() => { setAsking(false); setKept(true); }}>{keep}</Button>
    </span>
  );
};

export default ConfirmButton;
