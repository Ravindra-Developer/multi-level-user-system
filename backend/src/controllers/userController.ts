import { Request, Response } from 'express';
import bcrypt from 'bcrypt';
import { User } from '../models';
import {
    getDownlineHierarchy,
    getNextLevelUsers,
    isDirectChild,
    countDownline,
} from '../services/hierarchyService';

// Create next-level user
export const createUser = async (req: Request, res: Response): Promise<void> => {
    try {
        const currentUser = req.user!;
        const { username, email, password } = req.body;

        if (!username || !email || !password) {
            res.status(400).json({ success: false, message: 'Username, email, and password are required' });
            return;
        }

        // Create user with current user as parent
        const newUser = await User.create({
            username: username.toLowerCase(),
            email: email.toLowerCase(),
            password,
            role: 'user',
            parentId: currentUser._id,
            level: currentUser.level + 1,
            balance: 0,
        });

        res.status(201).json({
            success: true,
            message: 'User created successfully',
            user: {
                _id: newUser._id,
                username: newUser.username,
                email: newUser.email,
                level: newUser.level,
                balance: newUser.balance,
                createdAt: newUser.createdAt,
            },
        });
    } catch (error: any) {
        console.error('Create user error:', error);
        if (error.code === 11000) {
            res.status(400).json({ success: false, message: 'Username or email already exists' });
            return;
        }
        res.status(500).json({ success: false, message: 'Server error' });
    }
};

// Get own downline hierarchy
export const getDownline = async (req: Request, res: Response): Promise<void> => {
    try {
        const currentUser = req.user!;
        const maxDepth = parseInt(req.query.maxDepth as string) || 10;

        const downline = await getDownlineHierarchy(currentUser._id.toString(), maxDepth);
        const totalCount = await countDownline(currentUser._id.toString());

        res.json({
            success: true,
            downline,
            totalCount,
        });
    } catch (error) {
        console.error('Get downline error:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
};

// Get direct children (next level) only
export const getNextLevel = async (req: Request, res: Response): Promise<void> => {
    try {
        const currentUser = req.user!;

        const nextLevelUsers = await getNextLevelUsers(currentUser._id.toString());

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
        console.error('Get next level error:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
};

// Change password for next-level user
export const changeUserPassword = async (req: Request, res: Response): Promise<void> => {
    try {
        const currentUser = req.user!;
        const { id } = req.params;
        const { newPassword } = req.body;

        if (!newPassword || newPassword.length < 6) {
            res.status(400).json({ success: false, message: 'Password must be at least 6 characters' });
            return;
        }

        // Check if target is a direct child
        const isChild = await isDirectChild(currentUser._id.toString(), id);
        if (!isChild) {
            res.status(403).json({
                success: false,
                message: 'You can only change password for your direct (next-level) users',
            });
            return;
        }

        // Hash new password
        const salt = await bcrypt.genSalt(12);
        const hashedPassword = await bcrypt.hash(newPassword, salt);

        await User.findByIdAndUpdate(id, { password: hashedPassword });

        res.json({ success: true, message: 'Password changed successfully' });
    } catch (error) {
        console.error('Change password error:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
};

// Get user details (if in downline)
export const getUserById = async (req: Request, res: Response): Promise<void> => {
    try {
        const { id } = req.params;

        const user = await User.findById(id);
        if (!user) {
            res.status(404).json({ success: false, message: 'User not found' });
            return;
        }

        // Note: canAccessUser middleware already verified access

        res.json({
            success: true,
            user: {
                _id: user._id,
                username: user.username,
                email: user.email,
                level: user.level,
                balance: user.balance,
                isActive: user.isActive,
                createdAt: user.createdAt,
            },
        });
    } catch (error) {
        console.error('Get user error:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
};

// Toggle user active status (for admin or parent)
export const toggleUserStatus = async (req: Request, res: Response): Promise<void> => {
    try {
        const currentUser = req.user!;
        const { id } = req.params;

        // Check if target is a direct child or admin
        if (currentUser.role !== 'admin') {
            const isChild = await isDirectChild(currentUser._id.toString(), id);
            if (!isChild) {
                res.status(403).json({
                    success: false,
                    message: 'You can only toggle status for your direct (next-level) users',
                });
                return;
            }
        }

        const user = await User.findById(id);
        if (!user) {
            res.status(404).json({ success: false, message: 'User not found' });
            return;
        }

        user.isActive = !user.isActive;
        await user.save();

        res.json({
            success: true,
            message: `User ${user.isActive ? 'activated' : 'deactivated'} successfully`,
            isActive: user.isActive,
        });
    } catch (error) {
        console.error('Toggle user status error:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
};

// Get children of a specific user for lazy loading
export const getChildrenOfUser = async (req: Request, res: Response): Promise<void> => {
    try {
        const { id } = req.params;

        // Note: canAccessUser middleware already verified access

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
