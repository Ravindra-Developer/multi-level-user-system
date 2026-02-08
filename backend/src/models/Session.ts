import mongoose, { Document, Schema } from 'mongoose';
import env from '../config/env';

export interface ISession extends Document {
    _id: mongoose.Types.ObjectId;
    sessionId: string;
    captchaToken: string;
    verified: boolean;
    expiresAt: Date;
    createdAt: Date;
}

const SessionSchema = new Schema<ISession>(
    {
        sessionId: {
            type: String,
            required: true,
            unique: true,
            index: true,
        },
        captchaToken: {
            type: String,
            required: true,
        },
        verified: {
            type: Boolean,
            default: false,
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

// TTL index - automatically delete expired sessions
SessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

// Static method to create a new session with auto-expiry
SessionSchema.statics.createSession = async function (
    sessionId: string,
    captchaToken: string
): Promise<ISession> {
    const expiresAt = new Date(Date.now() + env.CAPTCHA_SESSION_EXPIRY_MINUTES * 60 * 1000);
    return this.create({ sessionId, captchaToken, expiresAt });
};

// Static method to verify and mark session as used
SessionSchema.statics.verifySession = async function (sessionId: string): Promise<ISession | null> {
    const session = await this.findOne({
        sessionId,
        verified: false,
        expiresAt: { $gt: new Date() },
    });

    if (session) {
        session.verified = true;
        await session.save();
    }

    return session;
};

const Session = mongoose.model<ISession>('Session', SessionSchema);

export default Session;
