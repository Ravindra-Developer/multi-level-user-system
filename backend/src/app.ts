import express, { Application, Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';

import connectDatabase from './config/database';
import env from './config/env';
import { errorHandler } from './middleware/validation';
import {
    authRoutes,
    userRoutes,
    balanceRoutes,
    adminRoutes,
    sseRoutes,
} from './routes';

const app: Application = express();

// Security middleware
app.use(helmet({
    contentSecurityPolicy: false, // Disable for SSE compatibility
}));

// CORS configuration
app.use(cors({
    origin: env.FRONTEND_URL,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
}));

// Rate limiting
const limiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 1000, // Limit each IP to 100 requests per windowMs
    message: { success: false, message: 'Too many requests, please try again later.' },
    standardHeaders: true,
    legacyHeaders: false,
});
app.use('/api/', limiter);

// Body parsing
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true, limit: '10kb' }));

// Cookie parsing
app.use(cookieParser());

/**
 * @swagger
 * /api/health:
 *   get:
 *     summary: System health check
 *     tags: [System]
 *     responses:
 *       200:
 *         description: System is up and running
 */
app.get('/api/health', (req: Request, res: Response) => {
    res.json({
        success: true,
        message: 'Multi-Level User Management System API is running',
        timestamp: new Date().toISOString(),
        environment: env.NODE_ENV,
    });
});

import swaggerUi from 'swagger-ui-express';
import swaggerSpec from './config/swagger';

// API Routes
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/balance', balanceRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/sse', sseRoutes);

// 404 handler
app.use((req: Request, res: Response) => {
    res.status(404).json({ success: false, message: 'Route not found' });
});

// Global error handler
app.use(errorHandler);

// Start server
const startServer = async (): Promise<void> => {
    try {
        // Connect to database
        await connectDatabase();

        // Start Express server
        app.listen(env.PORT, () => {
            console.log(`
╔═══════════════════════════════════════════════════════════╗
║   Multi-Level User Management System                      ║
║   Server running on http://localhost:${env.PORT}               ║
║   Environment: ${env.NODE_ENV.padEnd(39)}║
╚═══════════════════════════════════════════════════════════╝
      `);
        });
    } catch (error) {
        console.error('Failed to start server:', error);
        process.exit(1);
    }
};

startServer();

export default app;
