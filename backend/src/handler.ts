import type { Request, Response } from 'express';

// `userId` et `demo` sont posés par requireSession.
export type AuthRequest = Request<Record<string, string>> & { userId: string; demo: boolean };

export const handler = (run: (req: AuthRequest, res: Response) => Promise<void>) =>
    (req: Request, res: Response) => run(req as AuthRequest, res);
