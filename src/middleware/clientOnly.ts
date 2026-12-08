import { NextFunction, Request, Response } from 'express';
import { IUser } from '../models/User';

/** Routes for a client's own account only. */
export const isClientRequest = (req: Request & { user?: IUser }, res: Response, next: NextFunction): void => {
  if (req.user?.role === 'client') next();
  else res.status(403).json({ success: false, message: 'Only client accounts can use this' });
};
