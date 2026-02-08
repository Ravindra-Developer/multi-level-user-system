import { Injectable, signal, computed } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { environment } from '@environments/environment';
import {
    Transaction,
    TransferRequest,
    TransferPreview,
    TransferResponse,
    BalanceStatement,
    BalanceSummary
} from '../models';

@Injectable({
    providedIn: 'root'
})
export class BalanceService {
    private apiUrl = environment.apiUrl;

    // Signals
    private balanceSignal = signal<number>(0);
    private transactionsSignal = signal<Transaction[]>([]);
    private summarySignal = signal<BalanceStatement['summary'] | null>(null);
    private isLoadingSignal = signal(false);

    // Public computed
    balance = computed(() => this.balanceSignal());
    transactions = computed(() => this.transactionsSignal());
    summary = computed(() => this.summarySignal());
    isLoading = computed(() => this.isLoadingSignal());

    constructor(private http: HttpClient) { }

    // Get current balance
    getBalance(): Observable<{ success: boolean; balance: number; currency: string }> {
        return this.http.get<{ success: boolean; balance: number; currency: string }>(
            `${this.apiUrl}/balance`,
            { withCredentials: true }
        ).pipe(
            tap(response => {
                if (response.success) {
                    this.balanceSignal.set(response.balance);
                }
            })
        );
    }

    // Self-recharge (admin only)
    selfRecharge(amount: number, description?: string): Observable<TransferResponse> {
        return this.http.post<TransferResponse>(
            `${this.apiUrl}/balance/self-recharge`,
            { amount, description },
            { withCredentials: true }
        ).pipe(
            tap(response => {
                if (response.success && response.transaction) {
                    this.balanceSignal.set(response.transaction.receiverBalanceAfter!);
                    this.transactionsSignal.update(txns => [response.transaction!, ...txns]);
                }
            })
        );
    }

    // Preview transfer (calculate commission)
    previewTransfer(receiverId: string, amount: number): Observable<{ success: boolean; preview: TransferPreview }> {
        return this.http.post<{ success: boolean; preview: TransferPreview }>(
            `${this.apiUrl}/balance/preview-transfer`,
            { receiverId, amount },
            { withCredentials: true }
        );
    }

    // Transfer balance to next-level user
    transfer(data: TransferRequest): Observable<TransferResponse> {
        this.isLoadingSignal.set(true);

        return this.http.post<TransferResponse>(
            `${this.apiUrl}/balance/transfer`,
            data,
            { withCredentials: true }
        ).pipe(
            tap(response => {
                this.isLoadingSignal.set(false);
                if (response.success && response.senderTransaction) {
                    this.balanceSignal.set(response.senderTransaction.senderBalanceAfter!);
                    this.transactionsSignal.update(txns => [response.senderTransaction!, ...txns]);
                }
            })
        );
    }

    // Get balance statement
    getStatement(page: number = 1, limit: number = 20): Observable<BalanceStatement & { success: boolean }> {
        this.isLoadingSignal.set(true);

        return this.http.get<BalanceStatement & { success: boolean }>(
            `${this.apiUrl}/balance/statement`,
            {
                params: { page: page.toString(), limit: limit.toString() },
                withCredentials: true
            }
        ).pipe(
            tap(response => {
                this.isLoadingSignal.set(false);
                if (response.success) {
                    if (page === 1) {
                        this.transactionsSignal.set(response.transactions);
                    } else {
                        this.transactionsSignal.update(txns => [...txns, ...response.transactions]);
                    }
                    this.summarySignal.set(response.summary);
                    this.balanceSignal.set(response.summary.currentBalance);
                }
            })
        );
    }

    // Update balance from SSE
    updateBalance(newBalance: number): void {
        this.balanceSignal.set(newBalance);
    }

    // Add transaction from SSE
    addTransaction(transaction: Transaction): void {
        this.transactionsSignal.update(txns => [transaction, ...txns]);
    }

    // Clear state
    clearState(): void {
        this.balanceSignal.set(0);
        this.transactionsSignal.set([]);
        this.summarySignal.set(null);
    }
}
