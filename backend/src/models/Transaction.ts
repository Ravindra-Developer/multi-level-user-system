import mongoose, { Document, Schema } from 'mongoose';

export type TransactionType = 'transfer' | 'commission' | 'self-recharge' | 'credit' | 'debit';

export interface ITransaction extends Document {
    _id: mongoose.Types.ObjectId;
    type: TransactionType;
    senderId: mongoose.Types.ObjectId | null;
    receiverId: mongoose.Types.ObjectId;
    amount: number;
    commission: number;
    totalAmount: number;
    senderBalanceAfter?: number;
    receiverBalanceAfter?: number;
    relatedTransactionId?: mongoose.Types.ObjectId;
    description: string;
    createdAt: Date;
}

const TransactionSchema = new Schema<ITransaction>(
    {
        type: {
            type: String,
            enum: ['transfer', 'commission', 'self-recharge', 'credit', 'debit'],
            required: true,
        },
        senderId: {
            type: Schema.Types.ObjectId,
            ref: 'User',
            default: null,
            index: true,
        },
        receiverId: {
            type: Schema.Types.ObjectId,
            ref: 'User',
            required: true,
            index: true,
        },
        amount: {
            type: Number,
            required: true,
            min: [0.01, 'Amount must be greater than 0'],
        },
        commission: {
            type: Number,
            default: 0,
            min: 0,
        },
        totalAmount: {
            type: Number,
            required: true,
            min: 0,
        },
        senderBalanceAfter: {
            type: Number,
        },
        receiverBalanceAfter: {
            type: Number,
        },
        relatedTransactionId: {
            type: Schema.Types.ObjectId,
            ref: 'Transaction',
            index: true,
        },
        description: {
            type: String,
            default: '',
            maxlength: 500,
        },
    },
    {
        timestamps: { createdAt: true, updatedAt: false },
        toJSON: { virtuals: true },
        toObject: { virtuals: true },
    }
);

// Indexes for efficient queries
TransactionSchema.index({ senderId: 1, createdAt: -1 });
TransactionSchema.index({ receiverId: 1, createdAt: -1 });
TransactionSchema.index({ type: 1 });
TransactionSchema.index({ createdAt: -1 });

// Virtual for sender
TransactionSchema.virtual('sender', {
    ref: 'User',
    localField: 'senderId',
    foreignField: '_id',
    justOne: true,
});

// Virtual for receiver
TransactionSchema.virtual('receiver', {
    ref: 'User',
    localField: 'receiverId',
    foreignField: '_id',
    justOne: true,
});

const Transaction = mongoose.model<ITransaction>('Transaction', TransactionSchema);

export default Transaction;
