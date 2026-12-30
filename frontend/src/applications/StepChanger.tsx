import { useState } from 'react';
import { useChange } from '../api/queries';
import type { Application } from '../api/types';
import { STEPS, stepLabel, type Step } from '../domain/steps';
import Button from '../ui/Button';
import Field from '../ui/Field';
import UndoLine from '../ui/UndoLine';

// La suite habituelle, dite du point de vue de l'utilisateur.
const NEXT: Partial<Record<Step, { step: Step; label: string }>> = {
  spotted: { step: 'preparing', label: 'Je la prépare' },
  preparing: { step: 'sent', label: 'Je l’ai envoyée' },
  sent: { step: 'interview', label: 'J’ai un entretien' },
  interview: { step: 'proposal', label: 'J’ai une proposition' },
  proposal: { step: 'accepted', label: 'J’accepte la proposition' },
};

const StepChanger = ({ application }: { application: Application }) => {
  const [previous, setPrevious] = useState<Application | null>(null);
  const change = useChange<{ application: Application }>('applications');
  const path = `applications/${application.id}`;
  const next = NEXT[application.step];

  const move = (step: Step) => change.mutate({ method: 'put', path, body: { step } }, { onSuccess: () => setPrevious(application) });
  // Sauter une étape en crée deux : on retire toutes celles ajoutées, de la dernière à la première.
  const undo = async (before: Application) => {
    const known = new Set(before.events.map(({ id }) => id));
    try {
      for (const { id } of application.events.filter((event) => event.kind === 'step' && !known.has(event.id)).reverse()) {
        await change.mutateAsync({ method: 'del', path: `${path}/events/${id}` });
      }
      setPrevious(null);
    } catch { /* Affiché par UndoLine */ }
  };

  return (
    <div className="mt-6">
      <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
        {next && <Button disabled={change.isPending} onClick={() => move(next.step)}>{next.label}</Button>}
        <Field label="Étape" as="select" value={application.step} disabled={change.isPending} onChange={(event) => move(event.target.value as Step)}>
          {STEPS.map(({ code, label }) => <option key={code} value={code}>{label}</option>)}
        </Field>
      </div>
      <UndoLine
        done={previous && { key: application.step, text: `Étape : ${stepLabel(application.step).toLowerCase()}.`, undo: () => undo(previous) }}
        disabled={change.isPending}
        error={change.error}
      />
    </div>
  );
};

export default StepChanger;
