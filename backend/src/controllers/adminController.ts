import { Request, Response } from 'express';
import { User } from '../models';
import {
    getDownlineHierarchy,
    getNextLevelUsers,
    countDownline,
} from '../services/hierarchyService';
import {
    adminCreditBalance,
    getBalanceSummary,
} from '../services/balanceService';

// Get all next-level users (admin's direct children)
export const getAdminNextLevel = async (req: Request, res: Response): Promise<void> => {
    try {
        const admin = req.user!;

        const nextLevelUsers = await getNextLevelUsers(admin._id.toString());

        res.json({
            success: true,
            users: nextLevelUsers.map((user) => ({
                _id: user._id,
                username: user.username,
                email: user.email,
                level: user.level,
                balance: user.balance,
                isActive: user.isActive,
                childCount: user.childCount,
                createdAt: user.createdAt,
            })),
        });
    } catch (error) {
        console.error('Get admin next level error:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
};

// Get any user's complete downline
export const getUserDownline = async (req: Request, res: Response): Promise<void> => {
    try {
        const { id } = req.params;
        const maxDepth = parseInt(req.query.maxDepth as string) || 10;

        const user = await User.findById(id);
        if (!user) {
            res.status(404).json({ success: false, message: 'User not found' });
            return;
        }

        const downline = await getDownlineHierarchy(id, maxDepth);
        const totalCount = await countDownline(id);

        res.json({
            success: true,
            user: {
                _id: user._id,
                username: user.username,
                email: user.email,
                level: user.level,
                balance: user.balance,
            },
            downline,
            totalCount,
        });
    } catch (error) {
        console.error('Get user downline error:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
};

// Get children of a specific user for lazy loading
export const getAdminChildrenOfUser = async (req: Request, res: Response): Promise<void> => {
    try {
        const { id } = req.params;

        // Note: canAccessUser middleware already verified access if used

        const nextLevelUsers = await getNextLevelUsers(id);

        res.json({
            success: true,
            users: nextLevelUsers.map((user) => ({
                _id: user._id,
                username: user.username,
                email: user.email,
                level: user.level,
                balance: user.balance,
                isActive: user.isActive,
                childCount: user.childCount,
                createdAt: user.createdAt,
            })),
        });
    } catch (error) {
        console.error('Get children of user error:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
};

// Credit balance to any user (deduct from parent)
export const creditToUser = async (req: Request, res: Response): Promise<void> => {
    try {
        const { id } = req.params;
        const { amount, description } = req.body;

        if (!amount || amount <= 0) {
            res.status(400).json({ success: false, message: 'Amount must be greater than 0' });
            return;
        }

        const currentUser = req.user!;
        const result = await adminCreditBalance(id, amount, description || 'Admin credit', currentUser._id.toString());

        if (!result.success) {
            res.status(400).json({ success: false, message: result.message });
            return;
        }

        res.json({
            success: true,
            message: result.message,
            transaction: result.transaction,
            parentTransaction: result.senderTransaction,
        });
    } catch (error) {
        console.error('Credit to user error:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
};

// Get balance summary across all users
export const getSummary = async (req: Request, res: Response): Promise<void> => {
    try {
        const summary = await getBalanceSummary();
        const admin = req.user!;

        res.json({
            success: true,
            adminBalance: admin.balance,
            ...summary,
        });
    } catch (error) {
        console.error('Get summary error:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
};

// Get all users in the system (flat list, paginated)
export const getAllUsers = async (req: Request, res: Response): Promise<void> => {
    try {
        const page = parseInt(req.query.page as string) || 1;
        const limit = parseInt(req.query.limit as string) || 20;
        const search = req.query.search as string;
        const skip = (page - 1) * limit;

        let query: any = { role: 'user' };

        if (search) {
            query.$or = [
                { username: { $regex: search, $options: 'i' } },
                { email: { $regex: search, $options: 'i' } },
            ];
        }

        const users = await User.find(query)
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit)
            .populate('parentId', 'username');

        const total = await User.countDocuments(query);

        res.json({
            success: true,
            users: users.map((user) => ({
                _id: user._id,
                username: user.username,
                email: user.email,
                level: user.level,
                balance: user.balance,
                isActive: user.isActive,
                parentUsername: (user.parentId as any)?.username || 'Admin',
                createdAt: user.createdAt,
            })),
            pagination: {
                page,
                limit,
                total,
                pages: Math.ceil(total / limit),
            },
        });
    } catch (error) {
        console.error('Get all users error:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
};
