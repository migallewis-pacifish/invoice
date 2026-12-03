import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { WorkspaceShellComponent } from '../../components/workspace-shell/workspace-shell.component';

@Component({
  selector: 'app-help',
  standalone: true,
  imports: [CommonModule, RouterLink, WorkspaceShellComponent],
  templateUrl: './help.component.html',
  styleUrl: './help.component.scss'
})
export class HelpComponent {}
