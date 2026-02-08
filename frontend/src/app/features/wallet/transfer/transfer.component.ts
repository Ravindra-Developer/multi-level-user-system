import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormControl } from '@angular/forms';
import { Router, ActivatedRoute, RouterLink } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { toSignal } from '@angular/core/rxjs-interop';

import { AuthService } from '../../../core/services/auth.service';
import { BalanceService } from '../../../core/services/balance.service';
import { UserService } from '../../../core/services/user.service';
import { AdminService } from '../../../core/services/admin.service';
import { User, TransferPreview } from '../../../core/models';

@Component({
  selector: 'app-transfer',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    RouterLink,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatAutocompleteModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
    MatSnackBarModule
  ],
  templateUrl: './transfer.component.html',
  styleUrls: ['./transfer.component.scss']
})
export class TransferComponent implements OnInit {
  authService = inject(AuthService);
  private balanceService = inject(BalanceService);
  private userService = inject(UserService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private snackBar = inject(MatSnackBar);

  transferableUsers = signal<User[]>([]);
  selectedUserId = '';
  amount = 0;
  description = '';
  preview = signal<TransferPreview | null>(null);

  userSearchControl = new FormControl<string | User>('');
  private userSearchValue = toSignal(this.userSearchControl.valueChanges, { initialValue: '' });

  filteredUsers = computed(() => {
    const val = this.userSearchValue();
    const query = typeof val === 'string' ? val.toLowerCase() : (val ? (val as User).username.toLowerCase() : '');
    const users = this.transferableUsers();

    if (!query) return users;

    return users.filter(user =>
      user.username.toLowerCase().includes(query) ||
      user.email.toLowerCase().includes(query)
    );
  });

  isRecharge = signal(false);
  isLoading = signal(false);
  errorMessage = signal('');
  successMessage = signal('');

  private adminService = inject(AdminService);

  ngOnInit(): void {
    this.isRecharge.set(this.route.snapshot.queryParams['recharge'] === 'true');

    if (!this.isRecharge()) {
      this.loadUsers();

      // Pre-select user if provided in query params
      const userId = this.route.snapshot.queryParams['userId'];
      if (userId) {
        this.selectedUserId = userId;
      }
    }
  }

  loadUsers(): void {
    const user = this.authService.currentUser();

    if (user?.role === 'admin') {
      this.adminService.getAllUsers(1, 10000).subscribe({
        next: (response: any) => {
          if (response.success) {
            this.transferableUsers.set(response.users);
            if (this.selectedUserId) {
              const user = response.users.find((u: User) => u._id === this.selectedUserId);
              if (user) {
                this.userSearchControl.setValue(user);
              }
            }
          }
        },
        error: (error: any) => {
          console.error('Admin load users error:', error);
          this.errorMessage.set('Failed to load system users');
        }
      });
    } else {
      this.userService.getNextLevelUsers().subscribe({
        next: (response: any) => {
          if (response.success) {
            this.transferableUsers.set(response.users);
            if (this.selectedUserId) {
              const user = response.users.find((u: User) => u._id === this.selectedUserId);
              if (user) {
                this.userSearchControl.setValue(user);
              }
            }
          }
        },
        error: (error: any) => {
          console.error('User load users error:', error);
          this.errorMessage.set('Failed to load your users');
        }
      });
    }
  }

  displayUser(user: User | null): string {
    return user ? user.username : '';
  }

  onUserSelected(event: any): void {
    const user = event.option.value as User;
    this.selectedUserId = user._id;
    if (this.amount > 0) {
      this.loadPreview();
    }
  }

  onUserChange(): void {
    if (this.selectedUserId && this.amount > 0) {
      this.loadPreview();
    }
  }

  onAmountChange(): void {
    if (!this.isRecharge() && this.selectedUserId && this.amount > 0) {
      this.loadPreview();
    }
  }

  loadPreview(): void {
    this.balanceService.previewTransfer(this.selectedUserId, this.amount).subscribe({
      next: (response) => {
        if (response.success) {
          this.preview.set(response.preview);
        }
      }
    });
  }

  onSubmit(): void {
    this.errorMessage.set('');
    this.successMessage.set('');

    if (this.amount <= 0) {
      this.errorMessage.set('Amount must be greater than 0');
      return;
    }

    this.isLoading.set(true);

    if (this.isRecharge()) {
      this.balanceService.selfRecharge(this.amount, this.description || 'Self recharge').subscribe({
        next: (response) => {
          this.isLoading.set(false);
          if (response.success) {
            this.successMessage.set(response.message);
            this.snackBar.open('Recharge successful!', 'Close', { duration: 3000 });
            this.amount = 0;
            this.description = '';
          }
        },
        error: (error) => {
          this.isLoading.set(false);
          this.errorMessage.set(error.error?.message || 'Recharge failed');
        }
      });
    } else {
      if (!this.selectedUserId) {
        this.errorMessage.set('Please select a user');
        this.isLoading.set(false);
        return;
      }

      this.balanceService.transfer({
        receiverId: this.selectedUserId,
        amount: this.amount,
        description: this.description || 'Balance transfer'
      }).subscribe({
        next: (response) => {
          this.isLoading.set(false);
          if (response.success) {
            this.successMessage.set(response.message);
            this.snackBar.open('Transfer successful!', 'Close', { duration: 3000 });
            this.amount = 0;
            this.description = '';
            this.preview.set(null);
          }
        },
        error: (error) => {
          this.isLoading.set(false);
          this.errorMessage.set(error.error?.message || 'Transfer failed');
        }
      });
    }
  }
}
