import { DOCUMENT } from '@angular/common';
import { inject, Injectable } from '@angular/core';
import { Functions, httpsCallable } from '@angular/fire/functions';
import { CompanyContextService } from './company-context.service';

interface PayfastCheckout {
  action: string;
  fields: Record<string, string>;
  reference: string;
}

@Injectable({ providedIn: 'root' })
export class MembershipPaymentService {
  private readonly functions = inject(Functions);
  private readonly companyContext = inject(CompanyContextService);
  private readonly document = inject(DOCUMENT);

  async checkout(planId: string, billingCycle: 'monthly' | 'yearly'): Promise<void> {
    const companyId = await this.companyContext.requireCompanyIdOnce();
    const callable = httpsCallable<{ companyId: string; planId: string; billingCycle: string }, PayfastCheckout>(
      this.functions, 'createMembershipPayment'
    );
    const checkout = (await callable({ companyId, planId, billingCycle })).data;
    const form = this.document.createElement('form');
    form.method = 'POST';
    form.action = checkout.action;
    form.hidden = true;
    for (const [name, value] of Object.entries(checkout.fields)) {
      const input = this.document.createElement('input');
      input.type = 'hidden';
      input.name = name;
      input.value = value;
      form.appendChild(input);
    }
    this.document.body.appendChild(form);
    form.submit();
  }
}
