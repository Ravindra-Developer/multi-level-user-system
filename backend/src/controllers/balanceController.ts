import { Request, Response } from 'express';
import { User } from '../models';
import {
    selfRecharge,
    transferBalance,
    getBalanceStatement,
    adminCreditBalance,
} from '../services/balanceService';

// Get current balance
export const getBalance = async (req: Request, res: Response): Promise<void> => {
    try {
        const currentUser = req.user!;

        // Get fresh balance from database
        const user = await User.findById(currentUser._id);

        res.json({
            success: true,
            balance: user?.balance || 0,
            currency: '₹',
        });
    } catch (error) {
        console.error('Get balance error:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
};

// Self-recharge (admin only)
export const recharge = async (req: Request, res: Response): Promise<void> => {
    try {
        const currentUser = req.user!;
        const { amount, description } = req.body;

        if (currentUser.role !== 'admin') {
            res.status(403).json({ success: false, message: 'Only admin can self-recharge' });
            return;
        }

        if (!amount || amount <= 0) {
            res.status(400).json({ success: false, message: 'Amount must be greater than 0' });
            return;
        }

        const result = await selfRecharge(
            currentUser._id.toString(),
            amount,
            description || 'Self recharge'
        );

        if (!result.success) {
            res.status(400).json({ success: false, message: result.message });
            return;
        }

        res.json({
            success: true,
            message: result.message,
            transaction: result.transaction,
        });
    } catch (error) {
        console.error('Recharge error:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
};

// Transfer balance
export const transfer = async (req: Request, res: Response): Promise<void> => {
    try {
        const currentUser = req.user!;
        const { receiverId, amount, description } = req.body;

        if (!receiverId || !amount) {
            res.status(400).json({ success: false, message: 'Receiver ID and amount are required' });
            return;
        }

        if (amount <= 0) {
            res.status(400).json({ success: false, message: 'Amount must be greater than 0' });
            return;
        }

        let result;

        if (currentUser.role === 'admin') {
            // Admin transfer - uses special logic (deducts from parent if not direct child)
            result = await adminCreditBalance(
                receiverId,
                amount,
                description || 'Admin transfer',
                currentUser._id.toString()
            );
        } else {
            // Regular user transfer - only to direct downline
            result = await transferBalance(
                currentUser._id.toString(),
                receiverId,
                amount,
                description || 'Balance transfer'
            );
        }

        if (!result.success) {
            res.status(400).json({ success: false, message: result.message });
            return;
        }

        res.json({
            success: true,
            message: result.message,
            transaction: result.transaction,
            senderTransaction: result.senderTransaction,
            commissionTransaction: result.commissionTransaction,
        });
    } catch (error) {
        console.error('Transfer error:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
};

// Get balance statement
export const getStatement = async (req: Request, res: Response): Promise<void> => {
    try {
        const currentUser = req.user!;
        const page = parseInt(req.query.page as string) || 1;
        const limit = parseInt(req.query.limit as string) || 20;

        const statement = await getBalanceStatement(currentUser._id.toString(), page, limit);

        res.json({
            success: true,
            ...statement,
            pagination: {
                page,
                limit,
                hasMore: statement.transactions.length === limit,
            },
        });
    } catch (error) {
        console.error('Get statement error:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
};

// Preview transfer (calculate commission without executing)
export const previewTransfer = async (req: Request, res: Response): Promise<void> => {
    try {
        const currentUser = req.user!;
        const { receiverId, amount } = req.body;

        if (!receiverId || !amount) {
            res.status(400).json({ success: false, message: 'Receiver ID and amount are required' });
            return;
        }

        if (amount <= 0) {
            res.status(400).json({ success: false, message: 'Amount must be greater than 0' });
            return;
        }

        // Get receiver
        const receiver = await User.findById(receiverId).populate('parentId', 'username');
        if (!receiver) {
            res.status(404).json({ success: false, message: 'Receiver not found' });
            return;
        }

        // Verify receiver is direct child - Skip for admin
        if (currentUser.role !== 'admin' && receiver.parentId?._id.toString() !== currentUser._id.toString()) {
            res.status(403).json({
                success: false,
                message: 'You can only transfer to your direct (next-level) users',
            });
            return;
        }

        // Calculate commission (1%) - Exempt admin from commission
        const commissionRate = currentUser.role === 'admin' ? 0 : 0.01;
        const commission = Math.round(amount * commissionRate * 100) / 100;
        const totalDeduction = amount + commission;

        // Determine payer and check balance
        let payerName = 'Your Balance';
        let payerBalance = currentUser.balance;
        let isPayerAdmin = currentUser.role === 'admin';

        if (isPayerAdmin && receiver.level > 1) {
            // For admin transferring to deeper levels, payer is the parent
            if (receiver.parentId) {
                const parent = await User.findById(receiver.parentId._id);
                if (parent) {
                    payerName = `Parent (${parent.username})`;
                    payerBalance = parent.balance;
                }
            }
        }

        res.json({
            success: true,
            preview: {
                amount,
                commission,
                totalDeduction,
                receiverUsername: receiver.username,
                senderBalance: payerBalance, // Display balance of whoever is paying
                payerName, // Send who is paying
                sufficientBalance: payerBalance >= totalDeduction,
            },
        });
    } catch (error) {
        console.error('Preview transfer error:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
};
