import { Router } from 'express';
import { body } from 'express-validator';
import {
    getBalance,
    recharge,
    transfer,
    getStatement,
    previewTransfer,
} from '../controllers/balanceController';
import { authenticate } from '../middleware/auth';
import { validate } from '../middleware/validation';

const router = Router();

// All routes require authentication
router.use(authenticate);

/**
 * @swagger
 * tags:
 *   name: Balance
 *   description: Wallet and transaction management
 */

/**
 * @swagger
 * /api/balance:
 *   get:
 *     summary: Get current authenticated user's balance
 *     tags: [Balance]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Current balance data
 *       401:
 *         description: Unauthorized
 */
router.get('/', getBalance);

/**
 * @swagger
 * /api/balance/self-recharge:
 *   post:
 *     summary: Self-recharge balance (Add funds)
 *     tags: [Balance]
 *     security:
 *       - bearerAuth: []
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
 *         description: Balance recharged successfully
 *       400:
 *         description: Invalid amount
 */
router.post(
    '/self-recharge',
    validate([
        body('amount').isFloat({ gt: 0 }).withMessage('Amount must be greater than 0'),
        body('description').optional().isString(),
    ]),
    recharge
);

/**
 * @swagger
 * /api/balance/transfer:
 *   post:
 *     summary: Transfer balance to a next-level user
 *     tags: [Balance]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - receiverId
 *               - amount
 *             properties:
 *               receiverId:
 *                 type: string
 *               amount:
 *                 type: number
 *               description:
 *                 type: string
 *     responses:
 *       200:
 *         description: Transfer successful
 *       400:
 *         description: Validation error or insufficient balance
 */
router.post(
    '/transfer',
    validate([
        body('receiverId').isMongoId().withMessage('Invalid receiver ID'),
        body('amount').isFloat({ gt: 0 }).withMessage('Amount must be greater than 0'),
        body('description').optional().isString(),
    ]),
    transfer
);

/**
 * @swagger
 * /api/balance/preview-transfer:
 *   post:
 *     summary: Preview transfer to calculate commission and total deduction
 *     tags: [Balance]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - receiverId
 *               - amount
 *             properties:
 *               receiverId:
 *                 type: string
 *               amount:
 *                 type: number
 *     responses:
 *       200:
 *         description: Transfer preview data
 *       400:
 *         description: Validation error
 */
router.post(
    '/preview-transfer',
    validate([
        body('receiverId').isMongoId().withMessage('Invalid receiver ID'),
        body('amount').isFloat({ gt: 0 }).withMessage('Amount must be greater than 0'),
    ]),
    previewTransfer
);

/**
 * @swagger
 * /api/balance/statement:
 *   get:
 *     summary: Get balance statement (transaction history)
 *     tags: [Balance]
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
 *     responses:
 *       200:
 *         description: List of transactions and summary
 */
router.get('/statement', getStatement);

export default router;
