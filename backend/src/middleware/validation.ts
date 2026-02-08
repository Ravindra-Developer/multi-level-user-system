import { Request, Response, NextFunction } from 'express';
import { validationResult, ValidationChain } from 'express-validator';

// Validation middleware wrapper
export const validate = (validations: ValidationChain[]) => {
    return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        // Run all validations
        await Promise.all(validations.map((validation) => validation.run(req)));

        const errors = validationResult(req);
        if (errors.isEmpty()) {
            next();
            return;
        }

        res.status(400).json({
            success: false,
            message: 'Validation failed',
            errors: errors.array().map((err) => ({
                field: 'path' in err ? err.path : 'unknown',
                message: err.msg,
            })),
        });
    };
};

// Common error handler
export const errorHandler = (
    err: Error,
    req: Request,
    res: Response,
    next: NextFunction
): void => {
    console.error('Error:', err);

    // Mongoose validation error
    if (err.name === 'ValidationError') {
        res.status(400).json({
            success: false,
            message: 'Validation Error',
            errors: err.message,
        });
        return;
    }

    // MongoDB duplicate key error
    if ((err as any).code === 11000) {
        res.status(409).json({
            success: false,
            message: 'Duplicate entry. This record already exists.',
        });
        return;
    }

    // Default server error
    res.status(500).json({
        success: false,
        message: 'Internal server error',
    });
};

// Async handler wrapper to catch errors
export const asyncHandler = (fn: Function) => {
    return (req: Request, res: Response, next: NextFunction) => {
        Promise.resolve(fn(req, res, next)).catch(next);
    };
};
