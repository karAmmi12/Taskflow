import Button from './Button';

type Props = { done: { key: string; text: string; undo: () => void } | null; disabled?: boolean; error?: Error | null };

// Dit ce qui vient d'être fait, avec de quoi revenir en arrière.
const UndoLine = ({ done, disabled, error }: Props) => (
  <>
    <div role="status" className="text-soft">
      {done && (
        <p className="mt-3">
          {done.text}{' '}
          {/* Le bouton utilisé vient souvent de disparaître : le clavier reprend ici. */}
          <Button key={done.key} quiet autoFocus disabled={disabled} onClick={done.undo}>Annuler</Button>
        </p>
      )}
    </div>
    {error && <p role="alert" className="mt-3">Rien n'a été enregistré. {error.message}</p>}
  </>
);

export default UndoLine;
