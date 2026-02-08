import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { UserService } from '../../../core/services/user.service';
import { AuthService } from '../../../core/services/auth.service';
import { DownlineUser } from '../../../core/models';
import { TreeGraphComponent } from './tree-graph.component';
import { ViewChildren, QueryList } from '@angular/core';
import { TreeNodeComponent } from './tree-node.component';

@Component({
  selector: 'app-hierarchy',
  standalone: true,
  imports: [
    CommonModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
    TreeGraphComponent
  ],
  templateUrl: './hierarchy.component.html',
  styleUrls: ['./hierarchy.component.scss']
})
export class HierarchyComponent implements OnInit {
  private userService = inject(UserService);
  private authService = inject(AuthService);

  @ViewChildren(TreeNodeComponent) nodeComponents!: QueryList<TreeNodeComponent>;

  downline = signal<DownlineUser[]>([]);
  totalCount = signal(0);
  isLoading = signal(true);

  ngOnInit(): void {
    this.loadHierarchy();
  }

  loadHierarchy(): void {
    this.isLoading.set(true);
    // Initially load next level only (lazy loading approach)
    this.userService.getNextLevelUsers().subscribe({
      next: (response) => {
        this.isLoading.set(false);
        if (response.success) {
          // Convert User[] to DownlineUser[]
          const initialNodes: DownlineUser[] = response.users.map(u => ({
            ...u,
            childCount: (u as any).childCount || 0,
            children: []
          }));
          this.downline.set(initialNodes);
          // For admin, we might want the total system count, but for user, it's their downline count
          // Since the previous response didn't have totalCount, we can fetch it separately if needed
          // or just use the number of direct children as a starting point.
        }
      },
      error: () => {
        this.isLoading.set(false);
      }
    });
  }

  onNodeExpand(node: DownlineUser): void {
    const isAdmin = this.authService.isAdmin();
    const request = isAdmin ?
      this.userService.getAdminChildren(node._id) :
      this.userService.getChildren(node._id);

    request.subscribe({
      next: (response) => {
        if (response.success) {
          node.children = response.users.map(u => ({
            ...u,
            children: []
          }));
        }
        node.loading = false;
        this.downline.update(d => [...d]);
      },
      error: () => {
        node.loading = false;
        this.downline.update(d => [...d]);
      }
    });
  }
}
