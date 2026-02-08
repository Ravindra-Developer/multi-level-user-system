import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatTableModule } from '@angular/material/table';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatTabsModule } from '@angular/material/tabs';
import { MatChipsModule } from '@angular/material/chips';
import { MatMenuModule } from '@angular/material/menu';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatDialogModule, MatDialog } from '@angular/material/dialog';
import { AdminService } from '../../core/services/admin.service';
import { AuthService } from '../../core/services/auth.service';
import { User, BalanceSummary } from '../../core/models';

@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatCardModule,
    MatTableModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatTabsModule,
    MatChipsModule,
    MatMenuModule,
    MatProgressSpinnerModule,
    MatSnackBarModule,
    MatDialogModule
  ],
  templateUrl: './admin.component.html',
  styleUrls: ['./admin.component.scss']
})
export class AdminComponent implements OnInit {
  authService = inject(AuthService);
  private adminService = inject(AdminService);
  private snackBar = inject(MatSnackBar);

  nextLevelUsers = signal<User[]>([]);
  allUsers = signal<User[]>([]);
  stats = signal<BalanceSummary | null>(null);
  isLoading = signal(false);
  searchQuery = '';
  currentPage = 1;

  ngOnInit(): void {
    this.loadData();
  }

  loadData(): void {
    this.isLoading.set(true);

    this.adminService.getNextLevelUsers().subscribe({
      next: (response) => {
        if (response.success) {
          this.nextLevelUsers.set(response.users);
        }
      }
    });

    this.loadAllUsers();

    this.adminService.getSummary().subscribe({
      next: (response) => {
        if (response.success) {
          this.stats.set(response);
        }
        this.isLoading.set(false);
      },
      error: () => {
        this.isLoading.set(false);
      }
    });
  }

  searchUsers(): void {
    this.currentPage = 1;
    this.loadAllUsers();
  }

  loadAllUsers(): void {
    this.isLoading.set(true);
    this.adminService.getAllUsers(this.currentPage, 20, this.searchQuery).subscribe({
      next: (response) => {
        if (response.success) {
          if (this.currentPage === 1) {
            this.allUsers.set(response.users);
          } else {
            this.allUsers.update(users => [...users, ...response.users]);
          }
        }
        this.isLoading.set(false);
      },
      error: () => {
        this.isLoading.set(false);
      }
    });
  }

  loadMoreUsers(): void {
    this.currentPage++;
    this.loadAllUsers();
  }

  viewDownline(user: User): void {
    this.adminService.getUserDownline(user._id).subscribe({
      next: (response) => {
        if (response.success) {
          this.snackBar.open(`${user.username} has ${response.totalCount} users in downline`, 'Close', { duration: 3000 });
        }
      }
    });
  }

  creditBalance(user: User): void {
    const amountStr = prompt(`Enter amount to credit to ${user.username}:`);
    if (amountStr) {
      const amount = parseFloat(amountStr);
      if (amount > 0) {
        this.adminService.creditToUser(user._id, amount, 'Admin credit').subscribe({
          next: (response) => {
            if (response.success) {
              this.snackBar.open(response.message, 'Close', { duration: 3000 });
              this.loadData();
            }
          },
          error: (error) => {
            this.snackBar.open(error.error?.message || 'Failed to credit balance', 'Close', { duration: 3000 });
          }
        });
      } else {
        this.snackBar.open('Invalid amount', 'Close', { duration: 3000 });
      }
    }
  }
}
