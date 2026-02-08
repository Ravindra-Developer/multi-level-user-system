import { HttpInterceptorFn, HttpErrorResponse, HttpRequest, HttpHandlerFn, HttpEvent } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { BehaviorSubject, Observable, catchError, filter, switchMap, take, throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';

let isRefreshing = false;
const refreshTokenSubject: BehaviorSubject<boolean | null> = new BehaviorSubject<boolean | null>(null);

export const authInterceptor: HttpInterceptorFn = (req, next) => {
    const authService = inject(AuthService);
    const router = inject(Router);

    // Clone request with credentials
    const authReq = req.clone({
        withCredentials: true
    });

    return next(authReq).pipe(
        catchError((error: HttpErrorResponse) => {
            // Check if it's a 401 error from our API (not the refresh token call itself or public auth calls)
            const isAuthPath = req.url.includes('/auth/login') ||
                req.url.includes('/auth/captcha/verify') ||
                req.url.includes('/auth/logout');

            if (error.status === 401 && !req.url.includes('/auth/refresh-token') && !isAuthPath) {
                if (isRefreshing) {
                    // Queue concurrent requests
                    return refreshTokenSubject.pipe(
                        filter(result => result !== null),
                        take(1),
                        switchMap(() => next(authReq))
                    );
                } else {
                    isRefreshing = true;
                    refreshTokenSubject.next(null);

                    return authService.refreshToken().pipe(
                        switchMap(() => {
                            isRefreshing = false;
                            refreshTokenSubject.next(true);
                            return next(authReq);
                        }),
                        catchError((refreshError) => {
                            isRefreshing = false;
                            refreshTokenSubject.next(false);
                            authService.logout().subscribe(); // Ensure state is cleared
                            return throwError(() => refreshError);
                        })
                    );
                }
            }

            return throwError(() => error);
        })
    );
};
