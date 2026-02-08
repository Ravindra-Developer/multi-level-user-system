import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatTableModule } from '@angular/material/table';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatChipsModule } from '@angular/material/chips';
import { MatMenuModule } from '@angular/material/menu';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { UserService } from '../../../core/services/user.service';
import { AdminService } from '../../../core/services/admin.service';
import { AuthService } from '../../../core/services/auth.service';
import { User } from '../../../core/models';

@Component({
  selector: 'app-users-list',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    MatCardModule,
    MatTableModule,
    MatButtonModule,
    MatIconModule,
    MatChipsModule,
    MatMenuModule,
    MatProgressSpinnerModule,
    MatDialogModule,
    MatSnackBarModule
  ],
  templateUrl: './users-list.component.html',
  styleUrls: ['./users-list.component.scss']
})
export class UsersListComponent implements OnInit {
  private userService = inject(UserService);
  private adminService = inject(AdminService);
  private authService = inject(AuthService);
  private snackBar = inject(MatSnackBar);

  users = signal<User[]>([]);
  isLoading = signal(true);

  ngOnInit(): void {
    this.loadUsers();
  }

  loadUsers(): void {
    this.isLoading.set(true);
    const currentUser = this.authService.currentUser();

    if (currentUser?.role === 'admin') {
      this.adminService.getAllUsers(1, 10000).subscribe({
        next: (response) => {
          this.isLoading.set(false);
          if (response.success) {
            this.users.set(response.users);
          }
        },
        error: () => {
          this.isLoading.set(false);
          this.snackBar.open('Failed to load system users', 'Close', { duration: 3000 });
        }
      });
    } else {
      this.userService.getNextLevelUsers().subscribe({
        next: (response) => {
          this.isLoading.set(false);
          if (response.success) {
            this.users.set(response.users);
          }
        },
        error: () => {
          this.isLoading.set(false);
          this.snackBar.open('Failed to load users', 'Close', { duration: 3000 });
        }
      });
    }
  }

  changePassword(user: User): void {
    const newPassword = prompt(`Enter new password for ${user.username}:`);
    if (newPassword && newPassword.length >= 6) {
      this.userService.changeUserPassword(user._id, newPassword).subscribe({
        next: (response) => {
          if (response.success) {
            this.snackBar.open('Password changed successfully', 'Close', { duration: 3000 });
          }
        },
        error: (error) => {
          this.snackBar.open(error.error?.message || 'Failed to change password', 'Close', { duration: 3000 });
        }
      });
    } else if (newPassword) {
      this.snackBar.open('Password must be at least 6 characters', 'Close', { duration: 3000 });
    }
  }

  toggleStatus(user: User): void {
    this.userService.toggleUserStatus(user._id).subscribe({
      next: (response) => {
        if (response.success) {
          this.users.update(users =>
            users.map(u => u._id === user._id ? { ...u, isActive: response.isActive } : u)
          );
          this.snackBar.open(response.message, 'Close', { duration: 3000 });
        }
      },
      error: (error) => {
        this.snackBar.open(error.error?.message || 'Failed to toggle status', 'Close', { duration: 3000 });
      }
    });
  }
}
