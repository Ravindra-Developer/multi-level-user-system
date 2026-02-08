import { Injectable, NgZone, OnDestroy, inject } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { environment } from '@environments/environment';
import { AuthService } from './auth.service';
import { BalanceService } from './balance.service';
import { Transaction } from '../models';

interface SSEMessage {
    type: string;
    balance?: number;
    transaction?: Transaction;
    timestamp: string;
}

@Injectable({
    providedIn: 'root'
})
export class SseService implements OnDestroy {
    private eventSource: EventSource | null = null;
    private reconnectAttempts = 0;
    private maxReconnectAttempts = 5;
    private reconnectDelay = 3000;
    private snackBar = inject(MatSnackBar);

    constructor(
        private ngZone: NgZone,
        private authService: AuthService,
        private balanceService: BalanceService
    ) { }

    // Connect to SSE endpoint
    connect(): void {
        if (this.eventSource) {
            this.disconnect();
        }

        const url = `${environment.apiUrl}/sse/events`;

        try {
            this.eventSource = new EventSource(url, { withCredentials: true });

            this.eventSource.onopen = () => {
                console.log('SSE connection established');
                this.reconnectAttempts = 0;
            };

            this.eventSource.onerror = (error) => {
                console.error('SSE connection error:', error);
                this.handleError();
            };

            // Listen for balance updates
            this.eventSource.addEventListener('balance_update', (event: MessageEvent) => {
                this.ngZone.run(() => {
                    try {
                        const data: SSEMessage = JSON.parse(event.data);
                        if (data.balance !== undefined) {
                            const oldBalance = this.balanceService.balance();
                            this.balanceService.updateBalance(data.balance);
                            this.authService.updateUser({ balance: data.balance });

                            // Only show toast if balance actually changed
                            if (oldBalance !== data.balance) {
                                const diff = data.balance - oldBalance;
                                if (diff > 0) {
                                    this.snackBar.open(`Received ₹${diff.toFixed(2)}! New balance: ₹${data.balance.toFixed(2)}`, 'OK', {
                                        duration: 4000,
                                        panelClass: ['toast-success']
                                    });
                                }
                            }
                        }
                    } catch (e) {
                        console.error('Error parsing balance update:', e);
                    }
                });
            });

            // Listen for new transactions
            this.eventSource.addEventListener('new_transaction', (event: MessageEvent) => {
                this.ngZone.run(() => {
                    try {
                        const data: SSEMessage = JSON.parse(event.data);
                        if (data.transaction) {
                            this.balanceService.addTransaction(data.transaction);

                            // Show generic notification for any transaction
                            const currentUserId = this.authService.currentUser()?._id;
                            const isReceiver = (typeof data.transaction.receiverId === 'string' ? data.transaction.receiverId : data.transaction.receiverId._id) === currentUserId;

                            if (!isReceiver) {
                                // For non-receivers (senders/parents), notify about the debit
                                this.snackBar.open(`Balance Update: ₹${data.transaction.totalAmount.toFixed(2)} deducted from your account.`, 'OK', {
                                    duration: 5000,
                                    panelClass: ['toast-warning']
                                });
                            }
                        }
                    } catch (e) {
                        console.error('Error parsing transaction:', e);
                    }
                });
            });

            // Handle generic messages
            this.eventSource.onmessage = (event: MessageEvent) => {
                this.ngZone.run(() => {
                    try {
                        const data = JSON.parse(event.data);
                        console.log('SSE message received:', data);
                    } catch (e) {
                        // Ignore heartbeat messages
                    }
                });
            };
        } catch (error) {
            console.error('Failed to create SSE connection:', error);
        }
    }

    // Disconnect from SSE
    disconnect(): void {
        if (this.eventSource) {
            this.eventSource.close();
            this.eventSource = null;
        }
    }

    // Handle connection errors
    private handleError(): void {
        this.disconnect();

        if (this.reconnectAttempts < this.maxReconnectAttempts) {
            this.reconnectAttempts++;
            console.log(`Attempting to reconnect (${this.reconnectAttempts}/${this.maxReconnectAttempts})...`);

            setTimeout(() => {
                if (this.authService.isAuthenticated()) {
                    this.connect();
                }
            }, this.reconnectDelay * this.reconnectAttempts);
        } else {
            console.error('Max reconnection attempts reached');
        }
    }

    // Check if connected
    isConnected(): boolean {
        return this.eventSource !== null && this.eventSource.readyState === EventSource.OPEN;
    }

    ngOnDestroy(): void {
        this.disconnect();
    }
}
