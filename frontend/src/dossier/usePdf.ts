import { useMutation } from '@tanstack/react-query';
import { api } from '../api/client';

// Passe par le code plutôt que par un lien : un échec se dit dans la page au lieu d'enregistrer un fichier vide.
export const usePdf = () => useMutation({
  mutationFn: async ({ id, title }: { id: string; title: string }) => {
    const url = URL.createObjectURL(await api.file(`documents/${id}/pdf`));
    const link = Object.assign(document.createElement('a'), { href: url, download: `${title}.pdf` });
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  },
});
