import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { fail } from '../types/api';

// JWT_SECRET existence is guaranteed by the startup guard in server.ts
const JWT_SECRET = process.env.JWT_SECRET as string;

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** Mirrors the `Role` enum in packages/database/prisma/schema.prisma */
type UserRole = 'USER' | 'ADMIN' | 'SUPERADMIN';

interface JwtPayload {
  userId: string;
  role: UserRole;
  iat: number;
  exp: number;
}

/** Extend Express Request so downstream route handlers are fully type-safe */
export interface AuthRequest extends Request {
  user?: JwtPayload;
}

// ---------------------------------------------------------------------------
// Middleware
// ---------------------------------------------------------------------------
export const requireAuth = (req: AuthRequest, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json(fail('UNAUTHORIZED', 'No token provided.'));
  }

  const token = authHeader.split(' ')[1];

  try {
    const payload = jwt.verify(token, JWT_SECRET) as JwtPayload;
    req.user = payload;
    next();
  } catch {
    return res.status(401).json(fail('INVALID_TOKEN', 'Token is invalid or has expired.'));
  }
};