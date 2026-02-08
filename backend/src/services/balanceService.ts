import mongoose from 'mongoose';
import User, { IUser } from '../models/User';
import Transaction, { ITransaction, TransactionType } from '../models/Transaction';
import { getImmediateParent } from './hierarchyService';
import { notifyBalanceUpdate, notifyNewTransaction } from './sseService';
import env from '../config/env';

export interface TransferResult {
    success: boolean;
    message: string;
    transaction?: ITransaction;
    senderTransaction?: ITransaction;
    commissionTransaction?: ITransaction;
}

export interface BalanceStatement {
    transactions: ITransaction[];
    summary: {
        totalCredits: number;
        totalDebits: number;
        totalCommissionEarned: number;
        totalCommissionPaid: number;
        currentBalance: number;
    };
}

// Self-recharge for admin
export const selfRecharge = async (
    adminId: string,
    amount: number,
    description: string = 'Self recharge'
): Promise<TransferResult> => {
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
        const admin = await User.findById(adminId).session(session);
        if (!admin || admin.role !== 'admin') {
            throw new Error('Only admin can perform self-recharge');
        }

        // Update admin balance
        const newBalance = admin.balance + amount;
        await User.findByIdAndUpdate(adminId, { balance: newBalance }, { session });

        // Create transaction record
        const transaction = await Transaction.create(
            [{
                type: 'self-recharge',
                senderId: null,
                receiverId: adminId,
                amount,
                commission: 0,
                totalAmount: amount,
                receiverBalanceAfter: newBalance,
                description,
            }],
            { session }
        );

        await session.commitTransaction();

        // Notify via SSE
        notifyBalanceUpdate(adminId, newBalance);
        notifyNewTransaction(adminId, transaction[0]);

        return {
            success: true,
            message: `Successfully recharged ₹${amount}`,
            transaction: transaction[0],
        };
    } catch (error: any) {
        await session.abortTransaction();
        return { success: false, message: error.message };
    } finally {
        session.endSession();
    }
};

// Transfer balance to next-level user with commission
export const transferBalance = async (
    senderId: string,
    receiverId: string,
    amount: number,
    description: string = 'Balance transfer'
): Promise<TransferResult> => {
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
        const sender = await User.findById(senderId).session(session);
        const receiver = await User.findById(receiverId).session(session);

        if (!sender || !receiver) {
            throw new Error('Sender or receiver not found');
        }

        // Calculate commission (1% of amount) - Exempt admin from commission
        const commission = sender.role === 'admin' ? 0 : Math.round(amount * env.COMMISSION_RATE * 100) / 100; // Round to 2 decimals
        const totalDeduction = amount + commission;

        // Validate sender has enough balance
        if (sender.balance < totalDeduction) {
            throw new Error(`Insufficient balance. Required: ₹${totalDeduction} (₹${amount} + ₹${commission} commission), Available: ₹${sender.balance}`);
        }

        // Validate receiver is direct child of sender - Skip for admin
        if (sender.role !== 'admin' && receiver.parentId?.toString() !== senderId) {
            throw new Error('You can only transfer to your direct (next-level) users');
        }

        // Get sender's parent for commission
        const senderParent = await getImmediateParent(senderId);

        // Update balances
        const newSenderBalance = sender.balance - totalDeduction;
        const newReceiverBalance = receiver.balance + amount;

        await User.findByIdAndUpdate(senderId, { balance: newSenderBalance }, { session });
        await User.findByIdAndUpdate(receiverId, { balance: newReceiverBalance }, { session });

        // Create single transaction record for transfer
        const transferTxn = await Transaction.create(
            [{
                type: 'transfer',
                senderId,
                receiverId,
                amount,
                commission,
                totalAmount: totalDeduction,
                senderBalanceAfter: newSenderBalance,
                receiverBalanceAfter: newReceiverBalance,
                description: `${description} to ${receiver.username}`,
            }],
            { session }
        );

        let commissionTxn: ITransaction | undefined;

        // Give commission to sender's parent (if exists)
        if (senderParent) {
            const newParentBalance = senderParent.balance + commission;
            await User.findByIdAndUpdate(senderParent._id, { balance: newParentBalance }, { session });

            const parentTxn = await Transaction.create(
                [{
                    type: 'commission',
                    senderId: null, // Hide from sender's statement
                    receiverId: senderParent._id,
                    amount: commission,
                    commission: 0,
                    totalAmount: commission,
                    receiverBalanceAfter: newParentBalance,
                    relatedTransactionId: transferTxn[0]._id, // Link to main transfer
                    description: `Commission from transfer by ${sender.username} (#${transferTxn[0]._id.toString().slice(-6)})`,
                }],
                { session }
            );
            commissionTxn = parentTxn[0];

            // Notify parent via SSE
            notifyBalanceUpdate(senderParent._id.toString(), newParentBalance);
            notifyNewTransaction(senderParent._id.toString(), commissionTxn);
        }

        await session.commitTransaction();

        // Notify via SSE
        notifyBalanceUpdate(senderId, newSenderBalance);
        notifyBalanceUpdate(receiverId, newReceiverBalance);
        notifyNewTransaction(senderId, transferTxn[0]);
        notifyNewTransaction(receiverId, transferTxn[0]);

        return {
            success: true,
            message: `Successfully transferred ₹${amount} to ${receiver.username}. Commission: ₹${commission}`,
            transaction: transferTxn[0],
            senderTransaction: transferTxn[0],
            commissionTransaction: commissionTxn,
        };
    } catch (error: any) {
        await session.abortTransaction();
        return { success: false, message: error.message };
    } finally {
        session.endSession();
    }
};

// Admin credits balance to any user (deduct from parent)
export const adminCreditBalance = async (
    targetUserId: string,
    amount: number,
    description: string,
    performerId: string // The admin/parent performing the action
): Promise<TransferResult> => {
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
        const targetUser = await User.findById(targetUserId).session(session);
        if (!targetUser) {
            await session.abortTransaction();
            return { success: false, message: 'Target user not found' };
        }

        // Determine source of funds
        // If level 1, deduct from the specific admin performing the action.
        // If deeper, deduct from immediate parent.
        let sourceUser: IUser | null;
        if (targetUser.level === 1) {
            sourceUser = await User.findById(performerId).session(session);
            if (!sourceUser || sourceUser.role !== 'admin') {
                await session.abortTransaction();
                return { success: false, message: 'Performer is not a valid admin or not found' };
            }
        } else {
            // Level > 1: Deduct from immediate parent
            if (!targetUser.parentId) {
                await session.abortTransaction();
                return { success: false, message: 'User has no parent but is level > 1' };
            }
            sourceUser = await User.findById(targetUser.parentId).session(session);
            if (!sourceUser) {
                throw new Error('Immediate parent not found');
            }
        }

        // Check source has enough balance
        if (sourceUser.balance < amount) {
            const label = sourceUser.role === 'admin' ? 'Admin' : `Parent (${sourceUser.username})`;
            throw new Error(`${label} has insufficient balance. Required: ₹${amount}, Available: ₹${sourceUser.balance}`);
        }

        // Update balances
        const newSourceBalance = sourceUser.balance - amount;
        const newTargetBalance = targetUser.balance + amount;

        await User.findByIdAndUpdate(sourceUser._id, { balance: newSourceBalance }, { session });
        await User.findByIdAndUpdate(targetUserId, { balance: newTargetBalance }, { session });

        // Create single transaction record for admin credit
        const creditTxn = await Transaction.create(
            [{
                type: 'transfer',
                senderId: sourceUser._id,
                receiverId: targetUserId,
                amount,
                commission: 0,
                totalAmount: amount,
                senderBalanceAfter: newSourceBalance,
                receiverBalanceAfter: newTargetBalance,
                description: `${description} to ${targetUser.username} (by admin)`,
            }],
            { session }
        );

        await session.commitTransaction();

        // Notify via SSE
        notifyBalanceUpdate(sourceUser._id.toString(), newSourceBalance);
        notifyBalanceUpdate(targetUserId, newTargetBalance);
        notifyNewTransaction(sourceUser._id.toString(), creditTxn[0]);
        notifyNewTransaction(targetUserId, creditTxn[0]);

        return {
            success: true,
            message: `Successfully credited ₹${amount} to ${targetUser.username}. Deducted from ${sourceUser.username}`,
            transaction: creditTxn[0],
            senderTransaction: creditTxn[0],
        };
    } catch (error: any) {
        await session.abortTransaction();
        return { success: false, message: error.message };
    } finally {
        session.endSession();
    }
};

// Get balance statement for a user
export const getBalanceStatement = async (
    userId: string,
    page: number = 1,
    limit: number = 20
): Promise<BalanceStatement> => {
    const skip = (page - 1) * limit;

    // Simplified Query: Get any transaction where this user is involved
    const query = {
        $or: [{ senderId: userId }, { receiverId: userId }]
    };

    // Get paginated transactions
    const transactions = await Transaction.find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('senderId', 'username email')
        .populate('receiverId', 'username email');

    // Get all transactions for summary
    const allTransactions = await Transaction.find(query);

    let totalCredits = 0;
    let totalDebits = 0;
    let totalCommissionEarned = 0;
    let totalCommissionPaid = 0;

    for (const txn of allTransactions) {
        const isReceiver = txn.receiverId.toString() === userId;
        const isSender = txn.senderId?.toString() === userId;

        if (isReceiver) {
            if (txn.type === 'commission') {
                totalCommissionEarned += txn.amount;
            } else {
                totalCredits += txn.amount;
            }
        }

        if (isSender && txn.type !== 'commission') {
            totalDebits += txn.totalAmount;
            totalCommissionPaid += txn.commission || 0;
        }
    }

    const user = await User.findById(userId);

    return {
        transactions,
        summary: {
            totalCredits,
            totalDebits,
            totalCommissionEarned,
            totalCommissionPaid,
            currentBalance: user?.balance || 0,
        },
    };
};

// Get balance summary for admin
export const getBalanceSummary = async (): Promise<{
    totalUsers: number;
    totalBalance: number;
    averageBalance: number;
    usersWithZeroBalance: number;
}> => {
    const users = await User.find({ role: 'user' });
    const totalUsers = users.length;
    const totalBalance = users.reduce((sum, user) => sum + user.balance, 0);
    const averageBalance = totalUsers > 0 ? totalBalance / totalUsers : 0;
    const usersWithZeroBalance = users.filter((user) => user.balance === 0).length;

    return {
        totalUsers,
        totalBalance,
        averageBalance: Math.round(averageBalance * 100) / 100,
        usersWithZeroBalance,
    };
};
