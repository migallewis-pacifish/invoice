import { ComponentFixture, TestBed } from '@angular/core/testing';

import { buildExpenseTagKeys, ExpensesComponent, normalizeExpenseCategories } from './expenses.component';
import { ExpensesService } from '../../services/expenses.service';
import { ClientService } from '../../services/client.service';
import { Firestore } from '@angular/fire/firestore';
import { CurrencyService } from '../../services/currency.service';
import { of } from 'rxjs';
import { TagOptionsService } from '../../services/tag-options.service';
import { SupplierService } from '../../services/supplier.service';

describe('ExpensesComponent', () => {
  let component: ExpensesComponent;
  let fixture: ComponentFixture<ExpensesComponent>;
  let expensesService: jasmine.SpyObj<ExpensesService>;
  let supplierService: jasmine.SpyObj<SupplierService>;

  beforeEach(async () => {
    expensesService = jasmine.createSpyObj<ExpensesService>('ExpensesService', [
      'listByClientAndMonth',
      'listCompanyLevelByMonth',
      'updateTags'
    ]);
    expensesService.listByClientAndMonth.and.returnValue(of([]));
    expensesService.listCompanyLevelByMonth.and.returnValue(of([]));
    expensesService.updateTags.and.resolveTo();
    supplierService = jasmine.createSpyObj<SupplierService>('SupplierService', ['list']);
    supplierService.list.and.returnValue(of([]));

    await TestBed.configureTestingModule({
      imports: [ExpensesComponent]
      , providers: [
        { provide: ExpensesService, useValue: expensesService },
        { provide: ClientService, useValue: { clients$: () => of([]) } },
        { provide: Firestore, useValue: {} },
        { provide: CurrencyService, useValue: { defaultCurrency: 'ZAR', symbolFor: () => 'R', normalize: () => 'ZAR', format: (value: number) => `R${value}` } },
        { provide: TagOptionsService, useValue: { options$: () => of([]), resolveTagKeys$: () => of([]) } },
        { provide: SupplierService, useValue: supplierService }
      ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ExpensesComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('does not query Firestore before a company ID is available', () => {
    expect(expensesService.listCompanyLevelByMonth).not.toHaveBeenCalled();
    expect(expensesService.listByClientAndMonth).not.toHaveBeenCalled();
    expect(supplierService.list).not.toHaveBeenCalled();
    expect(component.expenses()).toEqual([]);
  });

  it('renders a no-supplier option while the supplier library is empty', () => {
    const options = Array.from(fixture.nativeElement.querySelectorAll('select[formControlName="supplier"] option')) as HTMLOptionElement[];

    expect(options.map(option => [option.value, option.textContent?.trim()])).toEqual([['', 'No supplier']]);
  });

  it('renders one non-empty option for every expense category', () => {
    const options = Array.from(fixture.nativeElement.querySelectorAll('select[formControlName="category"] option')) as HTMLOptionElement[];

    expect(options.map(option => option.textContent?.trim())).toEqual(component.categories);
    expect(options.every(option => Boolean(option.value.trim()) && Boolean(option.textContent?.trim()))).toBeTrue();
    expect(new Set(options.map(option => option.value)).size).toBe(options.length);
  });

  it('includes selected and structured relationship tags in new expenses', () => {
    component.selectedTags.set([{ key: 'vat:claimable', type: 'vat', label: 'VAT claimable' }]);

    expect(buildExpenseTagKeys(component.selectedTags(), 'client-1', 'project-1', 'Software / Subscriptions')).toEqual([
      'vat:claimable',
      'client:client-1',
      'project:project-1',
      'category:software'
    ]);
  });
});

describe('normalizeExpenseCategories', () => {
  it('removes blank, non-string, and duplicate values', () => {
    expect(normalizeExpenseCategories([' Other ', '', '   ', null, 'Rent', 'Other', undefined])).toEqual([
      'Other',
      'Rent'
    ]);
  });
});
