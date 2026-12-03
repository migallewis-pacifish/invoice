export interface SupplierAddress {
  line1?: string;
  line2?: string;
  city?: string;
  province?: string;
  postalCode?: string;
  country?: string;
}

export interface SupplierBankingDetails {
  bankName?: string;
  accountName?: string;
  accountNumber?: string;
  branchCode?: string;
  accountType?: string;
}

export interface Supplier {
  id: string;
  name: string;
  legalName?: string;
  contactName?: string;
  email?: string;
  phone?: string;
  website?: string;
  registrationNumber?: string;
  taxNumber?: string;
  paymentTermsDays?: number;
  address?: SupplierAddress;
  banking?: SupplierBankingDetails;
  notes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type SupplierDetails = Omit<Supplier, 'id' | 'createdAt' | 'updatedAt'>;
export type CreateSupplier = SupplierDetails;
