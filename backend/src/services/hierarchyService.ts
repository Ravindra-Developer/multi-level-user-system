import mongoose from 'mongoose';
import User, { IUser } from '../models/User';

export interface DownlineUser {
    _id: string;
    username: string;
    email: string;
    level: number;
    balance: number;
    isActive: boolean;
    createdAt: Date;
    childCount: number;
    children?: DownlineUser[];
}

// Get complete downline hierarchy (recursive)
export const getDownlineHierarchy = async (
    userId: string,
    maxDepth: number = 10
): Promise<DownlineUser[]> => {
    const buildHierarchy = async (parentId: string, currentDepth: number): Promise<DownlineUser[]> => {
        if (currentDepth > maxDepth) return [];

        const children = await User.find(
            { parentId: new mongoose.Types.ObjectId(parentId) },
            'username email level balance isActive createdAt'
        ).sort({ createdAt: -1 });

        const result: DownlineUser[] = [];

        for (const child of children) {
            const childDownline = await buildHierarchy(child._id.toString(), currentDepth + 1);
            const childCount = await User.countDocuments({ parentId: child._id });
            result.push({
                _id: child._id.toString(),
                username: child.username,
                email: child.email,
                level: child.level,
                balance: child.balance,
                isActive: child.isActive,
                createdAt: child.createdAt,
                childCount: childCount,
                children: childDownline.length > 0 ? childDownline : undefined,
            });
        }

        return result;
    };

    return buildHierarchy(userId, 1);
};

// Get flat list of all downline users
export const getDownlineFlat = async (userId: string): Promise<IUser[]> => {
    const allDownline: IUser[] = [];
    const queue: string[] = [userId];
    const visited = new Set<string>();

    while (queue.length > 0) {
        const currentId = queue.shift()!;
        if (visited.has(currentId)) continue;
        visited.add(currentId);

        const children = await User.find({ parentId: currentId });
        for (const child of children) {
            allDownline.push(child);
            queue.push(child._id.toString());
        }
    }

    return allDownline;
};

// Get direct children (next level) only with child counts
export const getNextLevelUsers = async (userId: string): Promise<any[]> => {
    const children = await User.find({ parentId: userId }).sort({ createdAt: -1 });

    const childrenWithCounts = await Promise.all(children.map(async (child) => {
        const count = await User.countDocuments({ parentId: child._id });
        return {
            ...child.toObject(),
            childCount: count
        };
    }));

    return childrenWithCounts;
};

// Check if target user is a direct child of parent
export const isDirectChild = async (parentId: string, childId: string): Promise<boolean> => {
    const child = await User.findById(childId);
    return child?.parentId?.toString() === parentId;
};

// Check if target user is anywhere in downline
export const isInDownline = async (parentId: string, targetId: string): Promise<boolean> => {
    if (parentId === targetId) return false;

    const queue: string[] = [parentId];
    const visited = new Set<string>();

    while (queue.length > 0) {
        const currentId = queue.shift()!;
        if (visited.has(currentId)) continue;
        visited.add(currentId);

        const children = await User.find({ parentId: currentId }, '_id');
        for (const child of children) {
            if (child._id.toString() === targetId) return true;
            queue.push(child._id.toString());
        }
    }

    return false;
};

// Get parent chain up to admin
export const getParentChain = async (userId: string): Promise<IUser[]> => {
    const chain: IUser[] = [];
    let currentUser = await User.findById(userId);

    while (currentUser && currentUser.parentId) {
        const parent = await User.findById(currentUser.parentId);
        if (parent) {
            chain.push(parent);
            currentUser = parent;
        } else {
            break;
        }
    }

    return chain;
};

// Count total users in downline
export const countDownline = async (userId: string): Promise<number> => {
    const downline = await getDownlineFlat(userId);
    return downline.length;
};

// Get user's immediate parent
export const getImmediateParent = async (userId: string): Promise<IUser | null> => {
    const user = await User.findById(userId);
    if (!user || !user.parentId) return null;
    return User.findById(user.parentId);
};
