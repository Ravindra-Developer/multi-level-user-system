import { Request, Response } from 'express';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { User, RefreshToken } from '../models';
import { verifyCaptcha, validateAndConsumeSession } from '../services/captchaService';
import { generateAccessToken, getTokenExpiryMs } from '../middleware/auth';
import env from '../config/env';

// Verify hCaptcha and create session
export const verifyCaptchaController = async (req: Request, res: Response): Promise<void> => {
    try {
        const { token } = req.body;

        if (!token) {
            res.status(400).json({ success: false, message: 'CAPTCHA token is required' });
            return;
        }

        const result = await verifyCaptcha(token);

        if (!result.success) {
            res.status(400).json({ success: false, message: result.message });
            return;
        }

        res.json({
            success: true,
            sessionId: result.sessionId,
            expiresIn: env.CAPTCHA_SESSION_EXPIRY_MINUTES * 60, // seconds
        });
    } catch (error) {
        console.error('CAPTCHA verification error:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
};

// Login with CAPTCHA session verification
export const login = async (req: Request, res: Response): Promise<void> => {
    try {
        const { username, password, sessionId } = req.body;

        if (!username || !password || !sessionId) {
            res.status(400).json({
                success: false,
                message: 'Username, password, and CAPTCHA session are required',
            });
            return;
        }

        // Validate CAPTCHA session
        const isValidSession = await validateAndConsumeSession(sessionId);
        if (!isValidSession) {
            res.status(400).json({
                success: false,
                message: 'Invalid or expired CAPTCHA session. Please complete CAPTCHA again.',
                code: 'CAPTCHA_EXPIRED',
            });
            return;
        }

        // Find user
        const user = await User.findOne({ username: username.toLowerCase() }).select('+password');
        if (!user) {
            res.status(401).json({ success: false, message: 'Invalid credentials' });
            return;
        }

        // Check if user is active
        if (!user.isActive) {
            res.status(401).json({ success: false, message: 'Account is deactivated' });
            return;
        }

        // Verify password
        const isMatch = await user.comparePassword(password);
        if (!isMatch) {
            res.status(401).json({ success: false, message: 'Invalid credentials' });
            return;
        }

        // Generate tokens
        const accessToken = generateAccessToken(user);
        const refreshTokenValue = crypto.randomBytes(64).toString('hex');

        // Calculate expiry
        const refreshExpiresAt = new Date(Date.now() + getTokenExpiryMs(env.REFRESH_TOKEN_EXPIRES_IN));

        // Store refresh token (hashed)
        await RefreshToken.create({
            userId: user._id,
            token: refreshTokenValue, // Will be hashed by pre-save hook
            expiresAt: refreshExpiresAt,
        });

        // Set HTTP-only cookies
        res.cookie('accessToken', accessToken, {
            httpOnly: true,
            secure: env.NODE_ENV === 'production',
            sameSite: 'lax',
            maxAge: getTokenExpiryMs(env.JWT_EXPIRES_IN),
        });

        res.cookie('refreshToken', refreshTokenValue, {
            httpOnly: true,
            secure: env.NODE_ENV === 'production',
            sameSite: 'lax',
            path: '/api/auth/refresh-token',
            maxAge: getTokenExpiryMs(env.REFRESH_TOKEN_EXPIRES_IN),
        });

        res.json({
            success: true,
            message: 'Login successful',
            user: {
                _id: user._id,
                username: user.username,
                email: user.email,
                role: user.role,
                level: user.level,
                balance: user.balance,
            },
        });
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
};

// Refresh access token
export const refreshToken = async (req: Request, res: Response): Promise<void> => {
    try {
        const refreshTokenValue = req.cookies?.refreshToken;

        if (!refreshTokenValue) {
            res.status(401).json({ success: false, message: 'No refresh token provided' });
            return;
        }

        // Hash the token to compare
        const hashedToken = crypto.createHash('sha256').update(refreshTokenValue).digest('hex');

        // Find the refresh token
        const storedToken = await RefreshToken.findOne({
            token: hashedToken,
            expiresAt: { $gt: new Date() },
        });

        if (!storedToken) {
            res.status(401).json({ success: false, message: 'Invalid or expired refresh token' });
            return;
        }

        // Get user
        const user = await User.findById(storedToken.userId);
        if (!user || !user.isActive) {
            res.status(401).json({ success: false, message: 'User not found or deactivated' });
            return;
        }

        // Generate new access token
        const accessToken = generateAccessToken(user);

        // Set new access token cookie
        res.cookie('accessToken', accessToken, {
            httpOnly: true,
            secure: env.NODE_ENV === 'production',
            sameSite: 'lax',
            maxAge: getTokenExpiryMs(env.JWT_EXPIRES_IN),
        });

        res.json({
            success: true,
            message: 'Token refreshed successfully',
        });
    } catch (error) {
        console.error('Refresh token error:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
};

// Logout
export const logout = async (req: Request, res: Response): Promise<void> => {
    try {
        const refreshTokenValue = req.cookies?.refreshToken;

        if (refreshTokenValue) {
            // Hash and delete from database
            const hashedToken = crypto.createHash('sha256').update(refreshTokenValue).digest('hex');
            await RefreshToken.deleteOne({ token: hashedToken });
        }

        // Clear cookies
        res.clearCookie('accessToken');
        res.clearCookie('refreshToken', { path: '/api/auth/refresh-token' });

        res.json({ success: true, message: 'Logged out successfully' });
    } catch (error) {
        console.error('Logout error:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
};

// Get current user info
export const getMe = async (req: Request, res: Response): Promise<void> => {
    try {
        const user = req.user!;

        res.json({
            success: true,
            user: {
                _id: user._id,
                username: user.username,
                email: user.email,
                role: user.role,
                level: user.level,
                balance: user.balance,
                parentId: user.parentId,
                isActive: user.isActive,
                createdAt: user.createdAt,
            },
        });
    } catch (error) {
        console.error('Get me error:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
};

// Create admin (one-time setup)
export const createAdmin = async (req: Request, res: Response): Promise<void> => {
    try {
        const { username, email, password, secretKey } = req.body;

        // Validate secret key (simple protection for admin creation)
        if (secretKey !== process.env.ADMIN_SETUP_SECRET) {
            res.status(403).json({ success: false, message: 'Invalid secret key' });
            return;
        }

        // Check if admin already exists
        const existingAdmin = await User.findOne({ role: 'admin' });
        if (existingAdmin) {
            res.status(400).json({ success: false, message: 'Admin already exists' });
            return;
        }

        // Create admin
        const admin = await User.create({
            username: username.toLowerCase(),
            email: email.toLowerCase(),
            password,
            role: 'admin',
            parentId: null,
            level: 0,
            balance: 0,
        });

        res.status(201).json({
            success: true,
            message: 'Admin created successfully',
            user: {
                _id: admin._id,
                username: admin.username,
                email: admin.email,
                role: admin.role,
            },
        });
    } catch (error: any) {
        console.error('Create admin error:', error);
        if (error.code === 11000) {
            res.status(400).json({ success: false, message: 'Username or email already exists' });
            return;
        }
        res.status(500).json({ success: false, message: 'Server error' });
    }
};
