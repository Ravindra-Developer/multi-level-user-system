import { Injectable, signal, computed } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { environment } from '@environments/environment';
import { User, DownlineUser, CreateUserRequest } from '../models';

interface UsersResponse {
    success: boolean;
    users: User[];
    pagination?: {
        page: number;
        limit: number;
        total: number;
        pages: number;
    };
}

interface DownlineResponse {
    success: boolean;
    downline: DownlineUser[];
    totalCount: number;
}

@Injectable({
    providedIn: 'root'
})
export class UserService {
    private apiUrl = environment.apiUrl;

    // Signals
    private nextLevelUsersSignal = signal<User[]>([]);
    private downlineSignal = signal<DownlineUser[]>([]);
    private totalDownlineCountSignal = signal(0);
    private isLoadingSignal = signal(false);

    // Public computed
    nextLevelUsers = computed(() => this.nextLevelUsersSignal());
    downline = computed(() => this.downlineSignal());
    totalDownlineCount = computed(() => this.totalDownlineCountSignal());
    isLoading = computed(() => this.isLoadingSignal());

    constructor(private http: HttpClient) { }

    // Create next-level user
    createUser(data: CreateUserRequest): Observable<{ success: boolean; user: User; message: string }> {
        return this.http.post<{ success: boolean; user: User; message: string }>(
            `${this.apiUrl}/users/create`,
            data,
            { withCredentials: true }
        ).pipe(
            tap(response => {
                if (response.success) {
                    // Add new user to next level list
                    this.nextLevelUsersSignal.update(users => [response.user, ...users]);
                }
            })
        );
    }

    // Get next-level users (direct children)
    getNextLevelUsers(): Observable<UsersResponse> {
        this.isLoadingSignal.set(true);

        return this.http.get<UsersResponse>(`${this.apiUrl}/users/next-level`, {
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

    // Get downline hierarchy
    getDownline(maxDepth: number = 10): Observable<DownlineResponse> {
        this.isLoadingSignal.set(true);

        return this.http.get<DownlineResponse>(`${this.apiUrl}/users/downline`, {
            params: { maxDepth: maxDepth.toString() },
            withCredentials: true
        }).pipe(
            tap(response => {
                this.isLoadingSignal.set(false);
                if (response.success) {
                    this.downlineSignal.set(response.downline);
                    this.totalDownlineCountSignal.set(response.totalCount);
                }
            })
        );
    }

    // Get user by ID
    getUserById(id: string): Observable<{ success: boolean; user: User }> {
        return this.http.get<{ success: boolean; user: User }>(
            `${this.apiUrl}/users/${id}`,
            { withCredentials: true }
        );
    }

    // Change password for next-level user
    changeUserPassword(userId: string, newPassword: string): Observable<{ success: boolean; message: string }> {
        return this.http.put<{ success: boolean; message: string }>(
            `${this.apiUrl}/users/${userId}/password`,
            { newPassword },
            { withCredentials: true }
        );
    }

    // Toggle user status
    toggleUserStatus(userId: string): Observable<{ success: boolean; message: string; isActive: boolean }> {
        return this.http.put<{ success: boolean; message: string; isActive: boolean }>(
            `${this.apiUrl}/users/${userId}/toggle-status`,
            {},
            { withCredentials: true }
        ).pipe(
            tap(response => {
                if (response.success) {
                    // Update in next level list
                    this.nextLevelUsersSignal.update(users =>
                        users.map(u => u._id === userId ? { ...u, isActive: response.isActive } : u)
                    );
                }
            })
        );
    }

    // Clear state
    clearState(): void {
        this.nextLevelUsersSignal.set([]);
        this.downlineSignal.set([]);
        this.totalDownlineCountSignal.set(0);
    }

    // Get children for lazy loading (User)
    getChildren(userId: string): Observable<{ success: boolean; users: DownlineUser[] }> {
        return this.http.get<{ success: boolean; users: DownlineUser[] }>(
            `${this.apiUrl}/users/${userId}/children`,
            { withCredentials: true }
        );
    }

    // Get children for lazy loading (Admin)
    getAdminChildren(userId: string): Observable<{ success: boolean; users: DownlineUser[] }> {
        return this.http.get<{ success: boolean; users: DownlineUser[] }>(
            `${this.apiUrl}/admin/users/${userId}/children`,
            { withCredentials: true }
        );
    }
}
