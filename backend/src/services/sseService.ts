import { Response } from 'express';
import { ITransaction } from '../models/Transaction';

interface SSEClient {
    userId: string;
    res: Response;
}

// Store active SSE connections
const clients: Map<string, SSEClient[]> = new Map();

// Add a new SSE client
export const addClient = (userId: string, res: Response): void => {
    const client: SSEClient = { userId, res };

    if (!clients.has(userId)) {
        clients.set(userId, []);
    }
    clients.get(userId)!.push(client);

    // Set up SSE headers
    res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
        'X-Accel-Buffering': 'no', // Disable nginx buffering
    });

    // Send initial connection message
    res.write(`data: ${JSON.stringify({ type: 'connected', message: 'SSE connection established' })}\n\n`);

    // Keep connection alive with heartbeat
    const heartbeat = setInterval(() => {
        res.write(`: heartbeat\n\n`);
    }, 30000);

    // Clean up on disconnect
    res.on('close', () => {
        clearInterval(heartbeat);
        removeClient(userId, res);
    });
};

// Remove a client
export const removeClient = (userId: string, res: Response): void => {
    const userClients = clients.get(userId);
    if (userClients) {
        const index = userClients.findIndex((client) => client.res === res);
        if (index !== -1) {
            userClients.splice(index, 1);
        }
        if (userClients.length === 0) {
            clients.delete(userId);
        }
    }
};

// Send event to specific user
export const sendToUser = (userId: string, event: string, data: any): void => {
    const userClients = clients.get(userId);
    if (userClients) {
        const message = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
        userClients.forEach((client) => {
            try {
                client.res.write(message);
            } catch (error) {
                console.error('Error sending SSE message:', error);
                removeClient(userId, client.res);
            }
        });
    }
};

// Notify balance update
export const notifyBalanceUpdate = (userId: string, newBalance: number): void => {
    sendToUser(userId, 'balance_update', {
        type: 'balance_update',
        balance: newBalance,
        timestamp: new Date().toISOString(),
    });
};

// Notify new transaction
export const notifyNewTransaction = (userId: string, transaction: ITransaction): void => {
    sendToUser(userId, 'new_transaction', {
        type: 'new_transaction',
        transaction: {
            _id: transaction._id,
            type: transaction.type,
            senderId: transaction.senderId,
            receiverId: transaction.receiverId,
            amount: transaction.amount,
            commission: transaction.commission,
            totalAmount: transaction.totalAmount,
            description: transaction.description,
            createdAt: transaction.createdAt,
        },
        timestamp: new Date().toISOString(),
    });
};

// Get active connection count
export const getActiveConnections = (): number => {
    let count = 0;
    clients.forEach((userClients) => {
        count += userClients.length;
    });
    return count;
};

// Check if user is connected
export const isUserConnected = (userId: string): boolean => {
    const userClients = clients.get(userId);
    return !!userClients && userClients.length > 0;
};
