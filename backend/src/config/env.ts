import dotenv from 'dotenv';
import path from 'path';

// Load environment variables
dotenv.config({ path: path.join(__dirname, '../../../.env') });

interface EnvConfig {
    PORT: number;
    NODE_ENV: string;
    MONGODB_URI: string;
    JWT_SECRET: string;
    JWT_EXPIRES_IN: string;
    REFRESH_TOKEN_SECRET: string;
    REFRESH_TOKEN_EXPIRES_IN: string;
    HCAPTCHA_SITE_KEY: string;
    HCAPTCHA_SECRET_KEY: string;
    CAPTCHA_SESSION_EXPIRY_MINUTES: number;
    FRONTEND_URL: string;
    COMMISSION_RATE: number;
}

const env: EnvConfig = {
    PORT: parseInt(process.env.PORT || '3000', 10),
    NODE_ENV: process.env.NODE_ENV || 'development',
    MONGODB_URI: process.env.MONGODB_URI || '',
    JWT_SECRET: process.env.JWT_SECRET || 'default_jwt_secret',
    JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '15m',
    REFRESH_TOKEN_SECRET: process.env.REFRESH_TOKEN_SECRET || 'default_refresh_secret',
    REFRESH_TOKEN_EXPIRES_IN: process.env.REFRESH_TOKEN_EXPIRES_IN || '7d',
    HCAPTCHA_SITE_KEY: process.env.HCAPTCHA_SITE_KEY || '',
    HCAPTCHA_SECRET_KEY: process.env.HCAPTCHA_SECRET_KEY || '',
    CAPTCHA_SESSION_EXPIRY_MINUTES: parseInt(process.env.CAPTCHA_SESSION_EXPIRY_MINUTES || '5', 10),
    FRONTEND_URL: process.env.FRONTEND_URL || 'http://localhost:4200',
    COMMISSION_RATE: parseFloat(process.env.COMMISSION_RATE || '0.01'),
};

// Validate required environment variables
const requiredEnvVars = ['MONGODB_URI', 'JWT_SECRET', 'REFRESH_TOKEN_SECRET'];
for (const varName of requiredEnvVars) {
    if (!env[varName as keyof EnvConfig]) {
        console.error(`Missing required environment variable: ${varName}`);
        process.exit(1);
    }
}

export default env;
