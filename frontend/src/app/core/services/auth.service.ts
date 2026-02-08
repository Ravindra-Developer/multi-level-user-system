import { Injectable, signal, computed } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, tap, catchError, of } from 'rxjs';
import { environment } from '@environments/environment';
import { User, LoginRequest, LoginResponse, CaptchaResponse } from '../models';

@Injectable({
    providedIn: 'root'
})
export class AuthService {
    private apiUrl = environment.apiUrl;

    // Signals for reactive state management
    private currentUserSignal = signal<User | null>(null);
    private isLoadingSignal = signal(false);
    private isInitializedSignal = signal(false);
    private captchaSessionSignal = signal<string | null>(null);
    private captchaExpirySignal = signal<Date | null>(null);

    // Public computed values
    currentUser = computed(() => this.currentUserSignal());
    isAuthenticated = computed(() => this.currentUserSignal() !== null);
    isAdmin = computed(() => this.currentUserSignal()?.role === 'admin');
    isLoading = computed(() => this.isLoadingSignal());
    isInitialized = computed(() => this.isInitializedSignal());
    captchaSession = computed(() => this.captchaSessionSignal());
    isCaptchaValid = computed(() => {
        const expiry = this.captchaExpirySignal();
        return expiry !== null && expiry > new Date();
    });

    constructor(
        private http: HttpClient,
        private router: Router
    ) {
        // Hydrate state from localStorage
        const savedUser = localStorage.getItem('user');
        if (savedUser) {
            try {
                const user = JSON.parse(savedUser);
                this.currentUserSignal.set(user);
            } catch (e) {
                console.error('Failed to parse user from localStorage', e);
                localStorage.removeItem('user');
            }
        }
        this.isInitializedSignal.set(true);
    }

    // Verify hCaptcha and get session
    verifyCaptcha(token: string): Observable<CaptchaResponse> {
        return this.http.post<CaptchaResponse>(`${this.apiUrl}/auth/captcha/verify`, { token })
            .pipe(
                tap(response => {
                    if (response.success && response.sessionId) {
                        this.captchaSessionSignal.set(response.sessionId);
                        const expiryMs = (response.expiresIn || 300) * 1000;
                        this.captchaExpirySignal.set(new Date(Date.now() + expiryMs));
                    }
                })
            );
    }

    // Login
    login(credentials: LoginRequest): Observable<LoginResponse> {
        this.isLoadingSignal.set(true);

        return this.http.post<LoginResponse>(`${this.apiUrl}/auth/login`, credentials, {
            withCredentials: true
        }).pipe(
            tap(response => {
                this.isLoadingSignal.set(false);
                if (response.success && response.user) {
                    localStorage.setItem('user', JSON.stringify(response.user));
                    this.currentUserSignal.set(response.user);
                    this.clearCaptchaSession();
                }
            }),
            catchError(error => {
                this.isLoadingSignal.set(false);
                throw error;
            })
        );
    }

    // Logout
    logout(): Observable<any> {
        return this.http.post(`${this.apiUrl}/auth/logout`, {}, {
            withCredentials: true
        }).pipe(
            tap(() => {
                this.currentUserSignal.set(null);
                localStorage.removeItem('user');
                this.router.navigate(['/login']);
            }),
            catchError(error => {
                // Clear local state anyway
                this.currentUserSignal.set(null);
                localStorage.removeItem('user');
                this.router.navigate(['/login']);
                return of(null);
            })
        );
    }

    // Refresh token
    refreshToken(): Observable<any> {
        return this.http.post(`${this.apiUrl}/auth/refresh-token`, {}, {
            withCredentials: true
        });
    }

    // Check auth status (on app load) - Returns promise for APP_INITIALIZER
    checkAuthStatus(): Promise<void> {
        this.isLoadingSignal.set(true);

        return new Promise((resolve) => {
            this.http.get<{ success: boolean; user: User }>(`${this.apiUrl}/auth/me`, {
                withCredentials: true
            }).subscribe({
                next: (response) => {
                    if (response.success && response.user) {
                        this.currentUserSignal.set(response.user);
                    }
                    this.isInitializedSignal.set(true);
                    this.isLoadingSignal.set(false);
                    resolve();
                },
                error: (error) => {
                    console.log('Not authenticated or server down');
                    this.currentUserSignal.set(null);
                    this.isInitializedSignal.set(true);
                    this.isLoadingSignal.set(false);
                    resolve(); // Resolve anyway to let app load
                }
            });
        });
    }

    // Clear captcha session
    clearCaptchaSession(): void {
        this.captchaSessionSignal.set(null);
        this.captchaExpirySignal.set(null);
    }

    // Update user in state (after balance change, etc.)
    updateUser(updates: Partial<User>): void {
        const current = this.currentUserSignal();
        if (current) {
            this.currentUserSignal.set({ ...current, ...updates });
        }
    }

    // Get current user value (non-reactive)
    getCurrentUser(): User | null {
        return this.currentUserSignal();
    }
}
