import { CommonModule } from '@angular/common';
import { Component, computed, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { WorkspaceShellComponent } from '../../components/workspace-shell/workspace-shell.component';

interface NextStepGroup {
  title: string;
  items: Array<{ id: string; label: string }>;
}

const CHECKLIST_STORAGE_KEY = 'nexus-help-next-steps-v1';

@Component({
  selector: 'app-help',
  standalone: true,
  imports: [CommonModule, RouterLink, WorkspaceShellComponent],
  templateUrl: './help.component.html',
  styleUrl: './help.component.scss'
})
export class HelpComponent {
  readonly nextStepGroups: NextStepGroup[] = [
    { title: 'Core workflows', items: [
      { id: 'supplier-workflow', label: 'Test creating, editing, selecting, and removing suppliers.' },
      { id: 'spending-responsive', label: 'Test Business Spending on desktop, tablet, and mobile.' },
      { id: 'spending-edit', label: 'Add editing for existing Business Spending records.' },
      { id: 'spending-delete-confirm', label: 'Add confirmation before deleting spending records.' },
      { id: 'supplier-search', label: 'Add supplier search and filtering.' },
      { id: 'recurring-spending', label: 'Add recurring spending records.' },
      { id: 'receipt-uploads', label: 'Add receipt and supplier-document uploads.' }
    ]},
    { title: 'Reporting and guidance', items: [
      { id: 'language-review', label: 'Review navigation and terminology for consistency.' },
      { id: 'onboarding-guidance', label: 'Add Projects and Tags guidance to onboarding.' },
      { id: 'help-suppliers-spending', label: 'Add Help documentation for Suppliers and Business Spending.' },
      { id: 'project-profitability', label: 'Add project profitability reporting.' },
      { id: 'spending-reports', label: 'Add spending reports by supplier, tag, project, and category.' },
      { id: 'financial-exports', label: 'Add CSV and PDF exports for financial reports.' },
      { id: 'duplicate-detection', label: 'Add duplicate-spending detection.' }
    ]},
    { title: 'Security and data quality', items: [
      { id: 'supplier-validation', label: 'Validate bank account, VAT, email, website, and phone fields.' },
      { id: 'banking-access', label: 'Restrict access to sensitive supplier banking details.' },
      { id: 'roles-permissions', label: 'Add user roles and permissions for sensitive information.' },
      { id: 'banking-audit', label: 'Add an audit history for supplier banking-detail changes.' },
      { id: 'rules-review', label: 'Review Firebase security rules and indexes.' },
      { id: 'privacy-review', label: 'Complete a security and privacy review before production use.' },
      { id: 'backups', label: 'Add automated backups and recovery documentation.' }
    ]},
    { title: 'Quality and release readiness', items: [
      { id: 'supplier-tests', label: 'Add complete tests for supplier creation and editing.' },
      { id: 'full-tests', label: 'Run the complete automated test suite.' },
      { id: 'accessibility', label: 'Review accessibility, keyboard navigation, and screen-reader labels.' },
      { id: 'app-states', label: 'Review loading, error, empty, and offline states.' },
      { id: 'dependencies', label: 'Review dependency vulnerabilities and deprecated packages.' },
      { id: 'staging-deploy', label: 'Test the deployment workflow in a staging environment.' },
      { id: 'monitoring', label: 'Add monitoring for frontend errors and failed Firebase operations.' }
    ]}
  ];

  readonly completedSteps = signal<Set<string>>(this.loadCompletedSteps());
  readonly totalSteps = this.nextStepGroups.reduce((total, group) => total + group.items.length, 0);
  readonly completedCount = computed(() => this.completedSteps().size);
  readonly completionPercent = computed(() => Math.round((this.completedCount() / this.totalSteps) * 100));

  isCompleted(id: string): boolean { return this.completedSteps().has(id); }

  toggleStep(id: string, completed: boolean): void {
    const next = new Set(this.completedSteps());
    completed ? next.add(id) : next.delete(id);
    this.completedSteps.set(next);
    this.saveCompletedSteps(next);
  }

  resetChecklist(): void {
    this.completedSteps.set(new Set());
    this.saveCompletedSteps(new Set());
  }

  private loadCompletedSteps(): Set<string> {
    if (typeof localStorage === 'undefined') return new Set();
    try {
      const value = JSON.parse(localStorage.getItem(CHECKLIST_STORAGE_KEY) || '[]');
      return new Set(Array.isArray(value) ? value.filter(item => typeof item === 'string') : []);
    } catch { return new Set(); }
  }

  private saveCompletedSteps(steps: Set<string>): void {
    if (typeof localStorage !== 'undefined') localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify([...steps]));
  }
}
