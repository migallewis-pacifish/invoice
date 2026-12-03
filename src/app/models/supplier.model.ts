export interface Supplier {
  id: string;
  name: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type CreateSupplier = Pick<Supplier, 'name'>;
