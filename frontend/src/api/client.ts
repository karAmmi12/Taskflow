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

const send = async (method: string, path: string, body?: object): Promise<Response> => {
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
  if (response.ok) return response;
  if (response.status === 401) onSessionLost();
  const data = await response.json().catch(() => null);
  throw new ApiError(data?.error ?? UNREADABLE, response.status);
};

const UNREADABLE = 'Le serveur a répondu par une erreur.';
const call = async <T>(method: string, path: string, body?: object): Promise<T> => {
  const response = await send(method, path, body);
  const data = await response.json().catch(() => null);
  if (!data) throw new ApiError(UNREADABLE, response.status);
  return data as T;
};

export const api = {
  get: <T>(path: string) => call<T>('GET', path),
  post: <T>(path: string, body?: object) => call<T>('POST', path, body),
  put: <T>(path: string, body: object) => call<T>('PUT', path, body),
  file: async (path: string) => (await send('GET', path)).blob(),
  del: <T>(path: string) => call<T>('DELETE', path),
};
