import type { Request, Response } from 'express';

// `userId` est posé par requireSession.
export type AuthRequest = Request<Record<string, string>> & { userId: string };

export const handler = (run: (req: AuthRequest, res: Response) => Promise<void>) =>
    (req: Request, res: Response) => run(req as AuthRequest, res);
