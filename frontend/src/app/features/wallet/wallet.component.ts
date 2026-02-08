import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { AuthService } from '../../core/services/auth.service';
import { BalanceService } from '../../core/services/balance.service';

@Component({
  selector: 'app-wallet',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule
  ],
  templateUrl: './wallet.component.html',
  styleUrls: ['./wallet.component.scss']
})
export class WalletComponent implements OnInit {
  authService = inject(AuthService);
  private balanceService = inject(BalanceService);

  balance = this.balanceService.balance;
  transactions = this.balanceService.transactions;
  summary = this.balanceService.summary;
  isLoading = signal(false);

  ngOnInit(): void {
    this.loadData();
  }

  loadData(): void {
    this.isLoading.set(true);
    this.balanceService.getStatement(1, 10).subscribe({
      next: () => this.isLoading.set(false),
      error: () => this.isLoading.set(false)
    });
  }

  getTransactionIcon(type: string): string {
    switch (type) {
      case 'credit': return 'arrow_downward';
      case 'debit': return 'arrow_upward';
      case 'commission': return 'stars';
      case 'self-recharge': return 'add_circle';
      default: return 'swap_horiz';
    }
  }
}
