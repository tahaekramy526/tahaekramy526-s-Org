import type { Request, Response, NextFunction } from 'express';
import type { AuthRequest } from './authMiddleware.ts';

interface Bucket {
  timestamps: number[];
}

const buckets = new Map<string, Bucket>();

export function createRateLimiter(options: {
  windowMs: number;
  maxRequests: number;
  prefix: string;
}) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const authReq = req as AuthRequest;
    const identity = authReq.user?.uid || req.ip || 'anonymous';
    const key = `${options.prefix}:${identity}`;
    const now = Date.now();
    const cutoff = now - options.windowMs;

    const bucket = buckets.get(key) ?? { timestamps: [] };
    bucket.timestamps = bucket.timestamps.filter((t) => t > cutoff);

    if (bucket.timestamps.length >= options.maxRequests) {
      res.status(429).json({
        error: 'Too many requests. Please wait before trying again.',
      });
      return;
    }

    bucket.timestamps.push(now);
    buckets.set(key, bucket);
    next();
  };
}
