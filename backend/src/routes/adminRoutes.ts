import { Router } from 'express';
import { body, param, query } from 'express-validator';
import {
    getAdminNextLevel,
    getUserDownline,
    creditToUser,
    getSummary,
    getAllUsers,
    getAdminChildrenOfUser,
} from '../controllers/adminController';
import { authenticate, isAdmin } from '../middleware/auth';
import { validate } from '../middleware/validation';

const router = Router();

// All routes require authentication and admin role
router.use(authenticate);
router.use(isAdmin);

/**
 * @swagger
 * tags:
 *   name: Admin
 *   description: Administrative operations
 */

/**
 * @swagger
 * /api/admin/users:
 *   get:
 *     summary: Get all direct next-level users (for admin)
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of next-level users
 */
router.get('/users', getAdminNextLevel);

/**
 * @swagger
 * /api/admin/users/all:
 *   get:
 *     summary: Get all users in the system (paginated)
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 20
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Paginated list of all users
 */
router.get(
    '/users/all',
    validate([
        query('page').optional().isInt({ min: 1 }),
        query('limit').optional().isInt({ min: 1, max: 100000 }),
        query('search').optional().isString(),
    ]),
    getAllUsers
);

/**
 * @swagger
 * /api/admin/users/{id}/downline:
 *   get:
 *     summary: Get downline for any user
 *     tags: [Admin]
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
 *         description: User's downline data
 */
router.get(
    '/users/:id/downline',
    validate([param('id').isMongoId().withMessage('Invalid user ID')]),
    getUserDownline
);

/**
 * @swagger
 * /api/admin/users/{id}/credit:
 *   post:
 *     summary: Credit balance to any user (deduct from admin/parent)
 *     tags: [Admin]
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
 *               - amount
 *             properties:
 *               amount:
 *                 type: number
 *               description:
 *                 type: string
 *     responses:
 *       200:
 *         description: Balance credited successfully
 *       400:
 *         description: Validation error or insufficient balance
 */
router.post(
    '/users/:id/credit',
    validate([
        param('id').isMongoId().withMessage('Invalid user ID'),
        body('amount').isFloat({ gt: 0 }).withMessage('Amount must be greater than 0'),
        body('description').optional().isString(),
    ]),
    creditToUser
);

/**
 * @swagger
 * /api/admin/users/{id}/children:
 *   get:
 *     summary: Get children of any user (for lazy loading)
 *     tags: [Admin]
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
 */
router.get(
    '/users/:id/children',
    validate([param('id').isMongoId().withMessage('Invalid user ID')]),
    getAdminChildrenOfUser
);

/**
 * @swagger
 * /api/admin/summary:
 *   get:
 *     summary: Get global system balance summary
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: System wide balance statistics
 */
router.get('/summary', getSummary);

export default router;
