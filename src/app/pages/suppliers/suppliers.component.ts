import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { CustomisationTabsComponent } from '../../components/customisation-tabs/customisation-tabs.component';
import { EmptyStateComponent } from '../../components/empty-state/empty-state.component';
import { LoadingStateComponent } from '../../components/loading-state/loading-state.component';
import { WorkspaceShellComponent } from '../../components/workspace-shell/workspace-shell.component';
import { Supplier, SupplierDetails } from '../../models/supplier.model';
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
  editingId = signal<string | null>(null);
  form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(2)]],
    legalName: [''],
    contactName: [''],
    email: ['', Validators.email],
    phone: [''],
    website: [''],
    registrationNumber: [''],
    taxNumber: [''],
    paymentTermsDays: [30, Validators.min(0)],
    address: this.fb.nonNullable.group({
      line1: [''],
      line2: [''],
      city: [''],
      province: [''],
      postalCode: [''],
      country: ['South Africa']
    }),
    banking: this.fb.nonNullable.group({
      bankName: [''],
      accountName: [''],
      accountNumber: [''],
      branchCode: [''],
      accountType: ['']
    }),
    notes: ['']
  });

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

  async saveSupplier(): Promise<void> {
    if (this.form.invalid || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }
    const details = supplierDetailsFromForm(this.form.getRawValue());
    const editingId = this.editingId();
    if (this.suppliers().some(supplier => supplier.id !== editingId && supplier.name.toLocaleLowerCase() === details.name.toLocaleLowerCase())) {
      this.form.controls.name.setErrors({ duplicate: true });
      return;
    }

    this.saving.set(true);
    try {
      if (editingId) {
        await this.supplierService.update(this.companyId(), editingId, details);
        this.notifications.success('Supplier updated.');
      } else {
        await this.supplierService.create(this.companyId(), details);
        this.notifications.success('Supplier created.');
      }
      this.cancelEdit();
    } finally {
      this.saving.set(false);
    }
  }

  editSupplier(supplier: Supplier): void {
    this.editingId.set(supplier.id);
    this.form.reset({
      name: supplier.name,
      legalName: supplier.legalName || '',
      contactName: supplier.contactName || '',
      email: supplier.email || '',
      phone: supplier.phone || '',
      website: supplier.website || '',
      registrationNumber: supplier.registrationNumber || '',
      taxNumber: supplier.taxNumber || '',
      paymentTermsDays: supplier.paymentTermsDays ?? 30,
      address: {
        line1: supplier.address?.line1 || '', line2: supplier.address?.line2 || '',
        city: supplier.address?.city || '', province: supplier.address?.province || '',
        postalCode: supplier.address?.postalCode || '', country: supplier.address?.country || 'South Africa'
      },
      banking: {
        bankName: supplier.banking?.bankName || '', accountName: supplier.banking?.accountName || '',
        accountNumber: supplier.banking?.accountNumber || '', branchCode: supplier.banking?.branchCode || '',
        accountType: supplier.banking?.accountType || ''
      },
      notes: supplier.notes || ''
    });
    globalThis.scrollTo({ top: 0, behavior: 'smooth' });
  }

  cancelEdit(): void {
    this.editingId.set(null);
    this.form.reset({ paymentTermsDays: 30, address: { country: 'South Africa' } });
  }

  maskedAccountNumber(supplier: Supplier): string {
    const accountNumber = supplier.banking?.accountNumber?.trim();
    if (!accountNumber) return '';
    return `•••• ${accountNumber.slice(-4)}`;
  }

  formattedAddress(supplier: Supplier): string {
    const address = supplier.address;
    if (!address) return '';
    return [address.line1, address.line2, address.city, address.province, address.postalCode, address.country]
      .filter(Boolean).join(', ');
  }

  async removeSupplier(supplier: Supplier): Promise<void> {
    if (this.saving()) return;
    if (!await this.notifications.confirm(`Remove supplier ${supplier.name}? Historical spending records will keep the saved supplier name.`, 'Remove supplier')) return;
    this.saving.set(true);
    try {
      await this.supplierService.remove(this.companyId(), supplier);
      this.notifications.success('Supplier removed.');
    } finally {
      this.saving.set(false);
    }
  }
}

type SupplierFormValue = ReturnType<SuppliersComponent['form']['getRawValue']>;

export function supplierDetailsFromForm(value: SupplierFormValue): SupplierDetails {
  const clean = (text: string) => text.trim();
  return {
    name: clean(value.name),
    legalName: clean(value.legalName),
    contactName: clean(value.contactName),
    email: clean(value.email),
    phone: clean(value.phone),
    website: clean(value.website),
    registrationNumber: clean(value.registrationNumber),
    taxNumber: clean(value.taxNumber),
    paymentTermsDays: Math.max(0, Number(value.paymentTermsDays) || 0),
    address: {
      line1: clean(value.address.line1), line2: clean(value.address.line2), city: clean(value.address.city),
      province: clean(value.address.province), postalCode: clean(value.address.postalCode), country: clean(value.address.country)
    },
    banking: {
      bankName: clean(value.banking.bankName), accountName: clean(value.banking.accountName),
      accountNumber: clean(value.banking.accountNumber), branchCode: clean(value.banking.branchCode), accountType: clean(value.banking.accountType)
    },
    notes: clean(value.notes)
  };
}
