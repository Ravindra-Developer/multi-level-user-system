import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { AuthService } from '../../core/services/auth.service';
import { BalanceService } from '../../core/services/balance.service';
import { UserService } from '../../core/services/user.service';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule
  ],
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.scss']
})
export class DashboardComponent implements OnInit {
  authService = inject(AuthService);
  private balanceService = inject(BalanceService);
  private userService = inject(UserService);

  nextLevelCount = signal(0);
  totalDownline = signal(0);

  ngOnInit(): void {
    this.loadStats();
  }

  loadStats(): void {
    this.userService.getNextLevelUsers().subscribe({
      next: (response) => {
        if (response.success) {
          this.nextLevelCount.set(response.users.length);
        }
      }
    });

    this.userService.getDownline().subscribe({
      next: (response) => {
        if (response.success) {
          this.totalDownline.set(response.totalCount);
        }
      }
    });

    this.balanceService.getBalance().subscribe();
  }
}
