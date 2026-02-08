export interface User {
    _id: string;
    username: string;
    email: string;
    role: 'admin' | 'user';
    level: number;
    balance: number;
    parentId?: string;
    parentUsername?: string;
    isActive: boolean;
    createdAt: Date;
    updatedAt?: Date;
}

export interface LoginRequest {
    username: string;
    password: string;
    sessionId: string;
}

export interface LoginResponse {
    success: boolean;
    message: string;
    user?: User;
}

export interface CreateUserRequest {
    username: string;
    email: string;
    password: string;
}

export interface DownlineUser {
    _id: string;
    username: string;
    email: string;
    level: number;
    balance: number;
    isActive: boolean;
    createdAt: Date;
    childCount: number;
    children?: DownlineUser[];
    loading?: boolean;
}

export interface CaptchaResponse {
    success: boolean;
    sessionId?: string;
    expiresIn?: number;
    message?: string;
}
