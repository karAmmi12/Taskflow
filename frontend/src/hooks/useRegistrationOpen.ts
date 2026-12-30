import { useEffect, useState } from 'react';
import { authAPI } from '../services/api';

// null tant que l'API n'a pas répondu.
const useRegistrationOpen = () => {
  const [open, setOpen] = useState<boolean | null>(null);

  useEffect(() => {
    authAPI.getConfig()
      .then(({ data }) => setOpen(data.registrationOpen))
      .catch(() => setOpen(null));
  }, []);

  return open;
};

export default useRegistrationOpen;
