import { Router } from 'express';
import { body, param } from 'express-validator';
import {
    createUser,
    getDownline,
    getNextLevel,
    changeUserPassword,
    getUserById,
    toggleUserStatus,
    getChildrenOfUser,
} from '../controllers/userController';
import { authenticate, canAccessUser } from '../middleware/auth';
import { validate } from '../middleware/validation';

const router = Router();

// All routes require authentication
router.use(authenticate);

/**
 * @swagger
 * tags:
 *   name: Users
 *   description: User management and hierarchy
 */

/**
 * @swagger
 * /api/users/create:
 *   post:
 *     summary: Create a next-level user
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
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
 *             properties:
 *               username:
 *                 type: string
 *               email:
 *                 type: string
 *               password:
 *                 type: string
 *     responses:
 *       201:
 *         description: User created successfully
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 */
router.post(
    '/create',
    validate([
        body('username').isLength({ min: 3, max: 30 }).withMessage('Username must be 3-30 characters'),
        body('email').isEmail().withMessage('Valid email is required'),
        body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
    ]),
    createUser
);

/**
 * @swagger
 * /api/users/downline:
 *   get:
 *     summary: Get user's downline hierarchy
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Downline hierarchy data
 *       401:
 *         description: Unauthorized
 */
router.get('/downline', getDownline);

/**
 * @swagger
 * /api/users/next-level:
 *   get:
 *     summary: Get direct children (next level)
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of next-level users
 *       401:
 *         description: Unauthorized
 */
router.get('/next-level', getNextLevel);

/**
 * @swagger
 * /api/users/{id}/password:
 *   put:
 *     summary: Change password for a next-level user
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: User ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - newPassword
 *             properties:
 *               newPassword:
 *                 type: string
 *     responses:
 *       200:
 *         description: Password changed successfully
 *       400:
 *         description: Validation error or unauthorized to change this user's password
 */
router.put(
    '/:id/password',
    validate([
        param('id').isMongoId().withMessage('Invalid user ID'),
        body('newPassword').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
    ]),
    changeUserPassword
);

/**
 * @swagger
 * /api/users/{id}:
 *   get:
 *     summary: Get user details by ID (if in downline)
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: User ID
 *     responses:
 *       200:
 *         description: User details
 *       403:
 *         description: Unauthorized to access this user
 *       404:
 *         description: User not found
 */
router.get(
    '/:id',
    validate([param('id').isMongoId().withMessage('Invalid user ID')]),
    canAccessUser,
    getUserById
);

/**
 * @swagger
 * /api/users/{id}/children:
 *   get:
 *     summary: Get children of a specific user (for lazy loading)
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: User ID
 *     responses:
 *       200:
 *         description: List of children
 *       403:
 *         description: Unauthorized to access this user
 */
router.get(
    '/:id/children',
    validate([param('id').isMongoId().withMessage('Invalid user ID')]),
    canAccessUser,
    getChildrenOfUser
);

/**
 * @swagger
 * /api/users/{id}/toggle-status:
 *   put:
 *     summary: Toggle user active status
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: User ID
 *     responses:
 *       200:
 *         description: Status updated successfully
 *       403:
 *         description: Unauthorized to modify this user
 */
router.put(
    '/:id/toggle-status',
    validate([param('id').isMongoId().withMessage('Invalid user ID')]),
    toggleUserStatus
);

export default router;
