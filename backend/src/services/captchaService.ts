import { verify } from 'hcaptcha';
import { v4 as uuidv4 } from 'uuid';
import Session from '../models/Session';
import env from '../config/env';

export interface CaptchaVerifyResult {
    success: boolean;
    sessionId?: string;
    message?: string;
}

// Verify hCaptcha token and create session
export const verifyCaptcha = async (token: string): Promise<CaptchaVerifyResult> => {
    try {
        const result = await verify(env.HCAPTCHA_SECRET_KEY, token);

        if (!result.success) {
            return { success: false, message: 'CAPTCHA verification failed' };
        }

        // Create session tied to this CAPTCHA verification
        const sessionId = uuidv4();
        const expiresAt = new Date(Date.now() + env.CAPTCHA_SESSION_EXPIRY_MINUTES * 60 * 1000);

        await Session.create({
            sessionId,
            captchaToken: token,
            verified: false,
            expiresAt,
        });

        return { success: true, sessionId };
    } catch (error) {
        console.error('CAPTCHA verification error:', error);
        return { success: false, message: 'CAPTCHA verification service error' };
    }
};

// Validate session and mark as used
export const validateAndConsumeSession = async (sessionId: string): Promise<boolean> => {
    try {
        const session = await Session.findOneAndUpdate(
            {
                sessionId,
                verified: false,
                expiresAt: { $gt: new Date() },
            },
            { verified: true },
            { new: true }
        );

        return !!session;
    } catch (error) {
        console.error('Session validation error:', error);
        return false;
    }
};

// Check if session is valid (without consuming)
export const isSessionValid = async (sessionId: string): Promise<boolean> => {
    try {
        const session = await Session.findOne({
            sessionId,
            expiresAt: { $gt: new Date() },
        });

        return !!session;
    } catch (error) {
        return false;
    }
};

// Cleanup expired sessions (manual trigger if needed)
export const cleanupExpiredSessions = async (): Promise<number> => {
    try {
        const result = await Session.deleteMany({
            expiresAt: { $lt: new Date() },
        });
        return result.deletedCount;
    } catch (error) {
        console.error('Session cleanup error:', error);
        return 0;
    }
};
