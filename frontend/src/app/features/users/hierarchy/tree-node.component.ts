import { Component, Input, Output, EventEmitter, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { DownlineUser } from '../../../core/models';

@Component({
  selector: 'app-tree-node',
  standalone: true,
  imports: [CommonModule, MatCardModule, MatIconModule, MatButtonModule, MatProgressSpinnerModule],
  templateUrl: './tree-node.component.html',
  styleUrls: ['./tree-node.component.scss']
})
export class TreeNodeComponent {
  @Input() node!: DownlineUser;
  @Output() expand = new EventEmitter<DownlineUser>();

  isExpanded = false;

  toggleExpand() {
    this.isExpanded = !this.isExpanded;

    // Only fetch if expanding and no children loaded yet
    if (this.isExpanded && (!this.node.children || this.node.children.length === 0)) {
      this.node.loading = true;
      this.expand.emit(this.node);
    }
  }

  onChildExpand(node: DownlineUser) {
    this.expand.emit(node);
  }
}
