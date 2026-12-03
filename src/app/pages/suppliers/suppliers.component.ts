import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { CustomisationTabsComponent } from '../../components/customisation-tabs/customisation-tabs.component';
import { EmptyStateComponent } from '../../components/empty-state/empty-state.component';
import { LoadingStateComponent } from '../../components/loading-state/loading-state.component';
import { WorkspaceShellComponent } from '../../components/workspace-shell/workspace-shell.component';
import { Supplier } from '../../models/supplier.model';
import { CompanyContextService } from '../../services/company-context.service';
import { NotificationService } from '../../services/notification.service';
import { SupplierService } from '../../services/supplier.service';

@Component({
  selector: 'app-suppliers',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, CustomisationTabsComponent, EmptyStateComponent, LoadingStateComponent, WorkspaceShellComponent],
  templateUrl: './suppliers.component.html',
  styleUrl: './suppliers.component.scss'
})
export class SuppliersComponent {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly companyContext = inject(CompanyContextService);
  private readonly supplierService = inject(SupplierService);
  private readonly notifications = inject(NotificationService);

  companyId = signal('');
  suppliers = signal<Supplier[]>([]);
  sortedSuppliers = computed(() => [...this.suppliers()].sort((left, right) => left.name.localeCompare(right.name)));
  loading = signal(true);
  saving = signal(false);
  form = this.fb.nonNullable.group({ name: ['', [Validators.required, Validators.minLength(2)]] });

  constructor() {
    this.companyContext.currentContext$().subscribe({
      next: ({ companyId }) => {
        this.companyId.set(companyId);
        this.supplierService.list(companyId).subscribe(suppliers => {
          this.suppliers.set(suppliers);
          this.loading.set(false);
        });
      },
      error: error => this.router.navigate([error?.message === 'Not authenticated' ? '/login' : '/register'])
    });
  }

  async addSupplier(): Promise<void> {
    if (this.form.invalid || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }
    const name = this.form.controls.name.value.trim();
    if (this.suppliers().some(supplier => supplier.name.toLocaleLowerCase() === name.toLocaleLowerCase())) {
      this.form.controls.name.setErrors({ duplicate: true });
      return;
    }

    this.saving.set(true);
    try {
      await this.supplierService.create(this.companyId(), { name });
      this.form.reset({ name: '' });
      this.notifications.success('Supplier created.');
    } finally {
      this.saving.set(false);
    }
  }

  async removeSupplier(supplier: Supplier): Promise<void> {
    if (this.saving()) return;
    this.saving.set(true);
    try {
      await this.supplierService.remove(this.companyId(), supplier);
      this.notifications.success('Supplier removed.');
    } finally {
      this.saving.set(false);
    }
  }
}
