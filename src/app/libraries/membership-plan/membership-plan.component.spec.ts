import { ComponentFixture, TestBed } from '@angular/core/testing';

import { MembershipPlanComponent } from './membership-plan.component';
import { MembershipPaymentService } from '../../services/membership-payment.service';

describe('MembershipPlanComponent', () => {
  let component: MembershipPlanComponent;
  let fixture: ComponentFixture<MembershipPlanComponent>;
  const payments = jasmine.createSpyObj<MembershipPaymentService>('MembershipPaymentService', ['checkout']);

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MembershipPlanComponent],
      providers: [{ provide: MembershipPaymentService, useValue: payments }]
    })
    .compileComponents();

    fixture = TestBed.createComponent(MembershipPlanComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('starts PayFast checkout for the selected plan', async () => {
    payments.checkout.and.resolveTo();
    await component.onPlanSelected(component.plans()[0]);
    expect(payments.checkout).toHaveBeenCalledWith('basic', 'monthly');
  });
});
