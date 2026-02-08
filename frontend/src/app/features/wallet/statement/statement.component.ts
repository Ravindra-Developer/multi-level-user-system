import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatTableModule } from '@angular/material/table';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatChipsModule } from '@angular/material/chips';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { BalanceService } from '../../../core/services/balance.service';
import { AuthService } from '../../../core/services/auth.service';
import { Transaction } from '../../../core/models';

@Component({
  selector: 'app-statement',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    MatCardModule,
    MatTableModule,
    MatButtonModule,
    MatIconModule,
    MatChipsModule,
    MatProgressSpinnerModule
  ],
  templateUrl: './statement.component.html',
  styleUrls: ['./statement.component.scss']
})
export class StatementComponent implements OnInit {
  authService = inject(AuthService);
  private balanceService = inject(BalanceService);

  transactions = this.balanceService.transactions;
  summary = this.balanceService.summary;
  isLoading = signal(false);
  hasMore = signal(true);
  currentPage = 1;

  ngOnInit(): void {
    this.loadTransactions();
  }

  loadTransactions(): void {
    this.isLoading.set(true);
    this.balanceService.getStatement(this.currentPage).subscribe({
      next: (response) => {
        this.isLoading.set(false);
        if (response.success) {
          this.hasMore.set(response.pagination.hasMore);
        }
      },
      error: () => {
        this.isLoading.set(false);
      }
    });
  }

  loadMore(): void {
    this.currentPage++;
    this.loadTransactions();
  }

  getTransactionIcon(type: string, isSender: boolean = false): string {
    switch (type) {
      case 'transfer': return isSender ? 'arrow_upward' : 'arrow_downward';
      case 'credit': return 'arrow_downward';
      case 'debit': return 'arrow_upward';
      case 'commission': return 'stars';
      case 'self-recharge': return 'add_circle';
      default: return 'swap_horiz';
    }
  }
}
