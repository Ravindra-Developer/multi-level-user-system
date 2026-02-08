export type TransactionType = 'transfer' | 'commission' | 'self-recharge' | 'credit' | 'debit';

export interface Transaction {
    _id: string;
    type: TransactionType;
    senderId?: {
        _id: string;
        username: string;
        email: string;
    };
    receiverId: {
        _id: string;
        username: string;
        email: string;
    };
    amount: number;
    commission: number;
    totalAmount: number;
    senderBalanceAfter?: number;
    receiverBalanceAfter?: number;
    description: string;
    createdAt: Date;
}

export interface TransferRequest {
    receiverId: string;
    amount: number;
    description?: string;
}

export interface TransferPreview {
    amount: number;
    commission: number;
    totalDeduction: number;
    receiverUsername: string;
    senderBalance: number;
    payerName?: string;
    sufficientBalance: boolean;
}

export interface TransferResponse {
    success: boolean;
    message: string;
    transaction?: Transaction;
    senderTransaction?: Transaction;
    commissionTransaction?: Transaction;
}

export interface BalanceStatement {
    transactions: Transaction[];
    summary: {
        totalCredits: number;
        totalDebits: number;
        totalCommissionEarned: number;
        totalCommissionPaid: number;
        currentBalance: number;
    };
    pagination: {
        page: number;
        limit: number;
        hasMore: boolean;
    };
}

export interface BalanceSummary {
    adminBalance: number;
    totalUsers: number;
    totalBalance: number;
    averageBalance: number;
    usersWithZeroBalance: number;
    maxLevel?: number;
}
