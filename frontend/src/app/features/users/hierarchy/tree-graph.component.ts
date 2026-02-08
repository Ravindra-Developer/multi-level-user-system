import { Component, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DownlineUser } from '../../../core/models';
import { TreeNodeComponent } from './tree-node.component';

@Component({
  selector: 'app-tree-graph',
  standalone: true,
  imports: [CommonModule, TreeNodeComponent],
  templateUrl: './tree-graph.component.html',
  styleUrls: ['./tree-graph.component.scss']
})
export class TreeGraphComponent {
  @Input() rootNodes: DownlineUser[] = [];
  @Output() nodeExpand = new EventEmitter<DownlineUser>();

  onNodeExpand(node: DownlineUser) {
    this.nodeExpand.emit(node);
  }
}
