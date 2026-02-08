import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import env from '../config/env';
import { User, IUser } from '../models';

// Extend Express Request to include user
declare global {
    namespace Express {
        interface Request {
            user?: IUser;
        }
    }
}

interface JwtPayload {
    userId: string;
    role: string;
}

// Authenticate user via JWT in HTTP-only cookie
export const authenticate = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const token = req.cookies?.accessToken;

        if (!token) {
            res.status(401).json({ success: false, message: 'Access denied. No token provided.' });
            return;
        }

        const decoded = jwt.verify(token, env.JWT_SECRET) as JwtPayload;

        const user = await User.findById(decoded.userId);
        if (!user || !user.isActive) {
            res.status(401).json({ success: false, message: 'Invalid token or user deactivated.' });
            return;
        }

        req.user = user;
        next();
    } catch (error: any) {
        if (error.name === 'TokenExpiredError') {
            res.status(401).json({ success: false, message: 'Token expired.', code: 'TOKEN_EXPIRED' });
            return;
        }
        res.status(401).json({ success: false, message: 'Invalid token.' });
    }
};

// Check if user is admin
export const isAdmin = (
    req: Request,
    res: Response,
    next: NextFunction
): void => {
    if (!req.user || req.user.role !== 'admin') {
        res.status(403).json({ success: false, message: 'Access denied. Admin only.' });
        return;
    }
    next();
};

// Check if target user is in requester's downline
export const canAccessUser = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const targetUserId = req.params.id || req.body.userId;
        if (!targetUserId) {
            next();
            return;
        }

        const currentUser = req.user!;

        // Admin can access all users
        if (currentUser.role === 'admin') {
            next();
            return;
        }

        // Check if target is in the downline
        const isInDownline = await isUserInDownline(currentUser._id.toString(), targetUserId);
        if (!isInDownline) {
            res.status(403).json({ success: false, message: 'Access denied. User not in your downline.' });
            return;
        }

        next();
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error checking user access.' });
    }
};

// Helper function to check if a user is in another user's downline
export const isUserInDownline = async (
    parentId: string,
    targetUserId: string
): Promise<boolean> => {
    // Get all users where parentId matches and recursively check
    const queue: string[] = [parentId];
    const visited = new Set<string>();

    while (queue.length > 0) {
        const currentId = queue.shift()!;
        if (visited.has(currentId)) continue;
        visited.add(currentId);

        const children = await User.find({ parentId: currentId }, '_id');
        for (const child of children) {
            if (child._id.toString() === targetUserId) {
                return true;
            }
            queue.push(child._id.toString());
        }
    }

    return false;
};

// Generate JWT access token
export const generateAccessToken = (user: IUser): string => {
    return jwt.sign(
        { userId: user._id, role: user.role },
        env.JWT_SECRET,
        { expiresIn: env.JWT_EXPIRES_IN as any }
    );
};

// Parse JWT expiry to milliseconds
export const getTokenExpiryMs = (expiresIn: string): number => {
    const match = expiresIn.match(/^(\d+)([smhd])$/);
    if (!match) return 15 * 60 * 1000; // Default 15 minutes

    const value = parseInt(match[1], 10);
    const unit = match[2];

    switch (unit) {
        case 's': return value * 1000;
        case 'm': return value * 60 * 1000;
        case 'h': return value * 60 * 60 * 1000;
        case 'd': return value * 24 * 60 * 60 * 1000;
        default: return 15 * 60 * 1000;
    }
};
