// Appels à l'API. La session est un cookie que le navigateur joint tout seul.
export const API_URL: string = import.meta.env.VITE_API_URL || '/api';

export class ApiError extends Error {
  status: number; // 0 si le serveur n'a pas répondu
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

let onSessionLost = () => {};
export const whenSessionLost = (action: () => void) => { onSessionLost = action; };

const call = async <T>(method: string, path: string, body?: object): Promise<T> => {
  let response: Response;
  try {
    response = await fetch(`${API_URL}/${path}`, {
      method,
      credentials: 'include',
      ...(body && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
    });
  } catch {
    throw new ApiError('Le serveur ne répond pas.', 0);
  }
  const data = await response.json().catch(() => null);
  if (response.ok && data) return data as T;
  if (response.status === 401) onSessionLost();
  throw new ApiError(data?.error ?? 'Le serveur a répondu par une erreur.', response.status);
};

export const api = {
  get: <T>(path: string) => call<T>('GET', path),
  post: <T>(path: string, body?: object) => call<T>('POST', path, body),
  put: <T>(path: string, body: object) => call<T>('PUT', path, body),
  del: <T>(path: string) => call<T>('DELETE', path),
};
