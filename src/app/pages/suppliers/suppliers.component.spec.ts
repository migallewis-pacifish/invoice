import { supplierDetailsFromForm } from './suppliers.component';

describe('supplierDetailsFromForm', () => {
  it('normalizes supplier, address, payment, and banking details', () => {
    expect(supplierDetailsFromForm({
      name: '  Acme Supplies ', legalName: ' Acme Supplies (Pty) Ltd ', contactName: ' Jane Doe ',
      email: ' accounts@acme.test ', phone: ' 012 555 0100 ', website: ' https://acme.test ',
      registrationNumber: ' 2026/123 ', taxNumber: ' VAT-123 ', paymentTermsDays: 30,
      address: { line1: ' 1 Main Road ', line2: '', city: ' Cape Town ', province: ' Western Cape ', postalCode: ' 8001 ', country: ' South Africa ' },
      banking: { bankName: ' Example Bank ', accountName: ' Acme Supplies ', accountNumber: ' 1234567890 ', branchCode: ' 123456 ', accountType: ' Current ' },
      notes: ' Preferred delivery on Mondays '
    })).toEqual({
      name: 'Acme Supplies', legalName: 'Acme Supplies (Pty) Ltd', contactName: 'Jane Doe',
      email: 'accounts@acme.test', phone: '012 555 0100', website: 'https://acme.test',
      registrationNumber: '2026/123', taxNumber: 'VAT-123', paymentTermsDays: 30,
      address: { line1: '1 Main Road', line2: '', city: 'Cape Town', province: 'Western Cape', postalCode: '8001', country: 'South Africa' },
      banking: { bankName: 'Example Bank', accountName: 'Acme Supplies', accountNumber: '1234567890', branchCode: '123456', accountType: 'Current' },
      notes: 'Preferred delivery on Mondays'
    });
  });
});
