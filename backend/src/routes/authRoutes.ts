import { Router } from 'express';
import { body } from 'express-validator';
import {
    verifyCaptchaController,
    login,
    logout,
    refreshToken,
    getMe,
    createAdmin,
} from '../controllers/authController';
import { authenticate } from '../middleware/auth';
import { validate } from '../middleware/validation';

const router = Router();

/**
 * @swagger
 * tags:
 *   name: Auth
 *   description: Authentication management
 */

/**
 * @swagger
 * /api/auth/captcha/verify:
 *   post:
 *     summary: Verify CAPTCHA token
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - token
 *             properties:
 *               token:
 *                 type: string
 *                 description: hCaptcha token
 *     responses:
 *       200:
 *         description: CAPTCHA verified successfully
 *       400:
 *         description: Invalid token
 */
router.post(
    '/captcha/verify',
    validate([body('token').notEmpty().withMessage('CAPTCHA token is required')]),
    verifyCaptchaController
);

/**
 * @swagger
 * /api/auth/login:
 *   post:
 *     summary: Login user
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - username
 *               - password
 *               - sessionId
 *             properties:
 *               username:
 *                 type: string
 *               password:
 *                 type: string
 *               sessionId:
 *                 type: string
 *     responses:
 *       200:
 *         description: Login successful
 *       401:
 *         description: Invalid credentials
 *       403:
 *         description: CAPTCHA verification failed
 */
router.post(
    '/login',
    validate([
        body('username').notEmpty().withMessage('Username is required'),
        body('password').notEmpty().withMessage('Password is required'),
        body('sessionId').notEmpty().withMessage('CAPTCHA session is required'),
    ]),
    login
);

/**
 * @swagger
 * /api/auth/refresh-token:
 *   post:
 *     summary: Refresh access token
 *     tags: [Auth]
 *     responses:
 *       200:
 *         description: Token refreshed
 *       401:
 *         description: Unauthorized
 */
router.post('/refresh-token', refreshToken);

/**
 * @swagger
 * /api/auth/logout:
 *   post:
 *     summary: Logout user
 *     tags: [Auth]
 *     responses:
 *       200:
 *         description: Logout successful
 */
router.post('/logout', logout);

/**
 * @swagger
 * /api/auth/me:
 *   get:
 *     summary: Get current authenticated user
 *     tags: [Auth]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: User information
 *       401:
 *         description: Unauthorized
 */
router.get('/me', authenticate, getMe);

/**
 * @swagger
 * /api/auth/create-admin:
 *   post:
 *     summary: Create initial admin (one-time setup)
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - username
 *               - email
 *               - password
 *               - secretKey
 *             properties:
 *               username:
 *                 type: string
 *               email:
 *                 type: string
 *               password:
 *                 type: string
 *               secretKey:
 *                 type: string
 *     responses:
 *       201:
 *         description: Admin created successfully
 *       400:
 *         description: Validation error
 *       403:
 *         description: Forbidden (admin already exists)
 */
router.post(
    '/create-admin',
    validate([
        body('username').isLength({ min: 3, max: 30 }).withMessage('Username must be 3-30 characters'),
        body('email').isEmail().withMessage('Valid email is required'),
        body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
        body('secretKey').notEmpty().withMessage('Secret key is required'),
    ]),
    createAdmin
);

export default router;
