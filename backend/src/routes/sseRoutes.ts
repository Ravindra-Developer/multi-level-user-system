import { Router, Request, Response } from 'express';
import { authenticate } from '../middleware/auth';
import { addClient } from '../services/sseService';

const router = Router();

// SSE endpoint for real-time updates
router.get('/events', authenticate, (req: Request, res: Response) => {
    const userId = req.user!._id.toString();

    // Add client to SSE service
    addClient(userId, res);

    // Handle client disconnect
    req.on('close', () => {
        // Client disconnected - cleanup is handled in sseService
    });
});

// Health check for SSE
router.get('/health', (req: Request, res: Response) => {
    res.json({ success: true, message: 'SSE service is running' });
});

export default router;
