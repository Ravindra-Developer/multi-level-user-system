import { Routes } from '@angular/router';
import { authGuard, adminGuard, guestGuard } from './core/guards/auth.guard';

export const routes: Routes = [
    {
        path: '',
        redirectTo: 'dashboard',
        pathMatch: 'full'
    },
    {
        path: 'login',
        loadComponent: () => import('./features/auth/login/login.component').then(m => m.LoginComponent),
        canActivate: [guestGuard]
    },
    {
        path: 'dashboard',
        loadComponent: () => import('./features/dashboard/dashboard.component').then(m => m.DashboardComponent),
        canActivate: [authGuard]
    },
    {
        path: 'users',
        children: [
            {
                path: '',
                loadComponent: () => import('./features/users/users-list/users-list.component').then(m => m.UsersListComponent),
                canActivate: [authGuard]
            },
            {
                path: 'create',
                loadComponent: () => import('./features/users/create-user/create-user.component').then(m => m.CreateUserComponent),
                canActivate: [authGuard]
            },
            {
                path: 'hierarchy',
                loadComponent: () => import('./features/users/hierarchy/hierarchy.component').then(m => m.HierarchyComponent),
                canActivate: [authGuard]
            }
        ]
    },
    {
        path: 'wallet',
        children: [
            {
                path: '',
                loadComponent: () => import('./features/wallet/wallet.component').then(m => m.WalletComponent),
                canActivate: [authGuard]
            },
            {
                path: 'transfer',
                loadComponent: () => import('./features/wallet/transfer/transfer.component').then(m => m.TransferComponent),
                canActivate: [authGuard]
            },
            {
                path: 'statement',
                loadComponent: () => import('./features/wallet/statement/statement.component').then(m => m.StatementComponent),
                canActivate: [authGuard]
            }
        ]
    },
    {
        path: 'admin',
        loadComponent: () => import('./features/admin/admin.component').then(m => m.AdminComponent),
        canActivate: [adminGuard]
    },
    {
        path: '**',
        redirectTo: 'dashboard'
    }
];
