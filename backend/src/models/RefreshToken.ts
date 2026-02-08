import mongoose, { Document, Schema } from 'mongoose';
import crypto from 'crypto';

export interface IRefreshToken extends Document {
    _id: mongoose.Types.ObjectId;
    userId: mongoose.Types.ObjectId;
    token: string;
    expiresAt: Date;
    createdAt: Date;
}

const RefreshTokenSchema = new Schema<IRefreshToken>(
    {
        userId: {
            type: Schema.Types.ObjectId,
            ref: 'User',
            required: true,
            index: true,
        },
        token: {
            type: String,
            required: true,
            unique: true,
        },
        expiresAt: {
            type: Date,
            required: true,
        },
    },
    {
        timestamps: { createdAt: true, updatedAt: false },
    }
);

// TTL index - automatically delete expired tokens
RefreshTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

// Static method to generate a secure token
RefreshTokenSchema.statics.generateToken = function (): string {
    return crypto.randomBytes(64).toString('hex');
};

// Static method to hash token for storage
RefreshTokenSchema.statics.hashToken = function (token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex');
};

// Pre-save hook to hash the token
RefreshTokenSchema.pre('save', function (next) {
    if (this.isNew) {
        this.token = crypto.createHash('sha256').update(this.token).digest('hex');
    }
    next();
});

const RefreshToken = mongoose.model<IRefreshToken>('RefreshToken', RefreshTokenSchema);

export default RefreshToken;
