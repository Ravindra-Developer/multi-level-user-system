import { Injectable, signal, computed } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { environment } from '@environments/environment';
import { User, DownlineUser, BalanceSummary } from '../models';

interface AdminUsersResponse {
    success: boolean;
    users: User[];
    pagination?: {
        page: number;
        limit: number;
        total: number;
        pages: number;
    };
}

interface UserDownlineResponse {
    success: boolean;
    user: User;
    downline: DownlineUser[];
    totalCount: number;
}

@Injectable({
    providedIn: 'root'
})
export class AdminService {
    private apiUrl = environment.apiUrl;

    // Signals
    private nextLevelUsersSignal = signal<User[]>([]);
    private allUsersSignal = signal<User[]>([]);
    private summarySignal = signal<BalanceSummary | null>(null);
    private isLoadingSignal = signal(false);

    // Public computed
    nextLevelUsers = computed(() => this.nextLevelUsersSignal());
    allUsers = computed(() => this.allUsersSignal());
    summary = computed(() => this.summarySignal());
    isLoading = computed(() => this.isLoadingSignal());

    constructor(private http: HttpClient) { }

    // Get next-level users (admin's direct children)
    getNextLevelUsers(): Observable<AdminUsersResponse> {
        this.isLoadingSignal.set(true);

        return this.http.get<AdminUsersResponse>(`${this.apiUrl}/admin/users`, {
            withCredentials: true
        }).pipe(
            tap(response => {
                this.isLoadingSignal.set(false);
                if (response.success) {
                    this.nextLevelUsersSignal.set(response.users);
                }
            })
        );
    }

    // Get all users (paginated)
    getAllUsers(page: number = 1, limit: number = 20, search?: string): Observable<AdminUsersResponse> {
        this.isLoadingSignal.set(true);

        const params: any = { page: page.toString(), limit: limit.toString() };
        if (search) params.search = search;

        return this.http.get<AdminUsersResponse>(`${this.apiUrl}/admin/users/all`, {
            params,
            withCredentials: true
        }).pipe(
            tap(response => {
                this.isLoadingSignal.set(false);
                if (response.success) {
                    if (page === 1) {
                        this.allUsersSignal.set(response.users);
                    } else {
                        this.allUsersSignal.update(users => [...users, ...response.users]);
                    }
                }
            })
        );
    }

    // Get specific user's downline
    getUserDownline(userId: string, maxDepth: number = 10): Observable<UserDownlineResponse> {
        return this.http.get<UserDownlineResponse>(
            `${this.apiUrl}/admin/users/${userId}/downline`,
            {
                params: { maxDepth: maxDepth.toString() },
                withCredentials: true
            }
        );
    }

    // Credit balance to any user (deduct from parent)
    creditToUser(userId: string, amount: number, description?: string): Observable<{
        success: boolean;
        message: string;
        transaction?: any;
        parentTransaction?: any;
    }> {
        return this.http.post<any>(
            `${this.apiUrl}/admin/users/${userId}/credit`,
            { amount, description },
            { withCredentials: true }
        );
    }

    // Get balance summary
    getSummary(): Observable<{ success: boolean } & BalanceSummary> {
        return this.http.get<{ success: boolean } & BalanceSummary>(
            `${this.apiUrl}/admin/summary`,
            { withCredentials: true }
        ).pipe(
            tap(response => {
                if (response.success) {
                    this.summarySignal.set(response);
                }
            })
        );
    }

    // Clear state
    clearState(): void {
        this.nextLevelUsersSignal.set([]);
        this.allUsersSignal.set([]);
        this.summarySignal.set(null);
    }
}
