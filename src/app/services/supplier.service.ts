import { inject, Injectable } from '@angular/core';
import { collectionData, Firestore } from '@angular/fire/firestore';
import { addDoc, collection, deleteDoc, doc, orderBy, query, serverTimestamp, updateDoc } from 'firebase/firestore';
import { Observable } from 'rxjs';
import { CreateSupplier, Supplier } from '../models/supplier.model';
import { ActivityService } from './activity.service';

@Injectable({ providedIn: 'root' })
export class SupplierService {
  private readonly db = inject(Firestore);
  private readonly activity = inject(ActivityService);

  list(companyId: string): Observable<Supplier[]> {
    const ref = collection(this.db, `companies/${companyId}/suppliers`);
    return collectionData(query(ref, orderBy('name')), { idField: 'id' }) as Observable<Supplier[]>;
  }

  create(companyId: string, supplier: CreateSupplier): Promise<unknown> {
    const path = `companies/${companyId}/suppliers`;
    return this.activity.track(companyId, 'create', path, `Created supplier ${supplier.name}.`, () =>
      addDoc(collection(this.db, path), {
        ...supplier,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      })
    );
  }

  update(companyId: string, supplierId: string, supplier: CreateSupplier): Promise<unknown> {
    const path = `companies/${companyId}/suppliers/${supplierId}`;
    return this.activity.track(companyId, 'update', path, `Updated supplier ${supplier.name}.`, () =>
      updateDoc(doc(this.db, path), { ...supplier, updatedAt: serverTimestamp() })
    );
  }

  remove(companyId: string, supplier: Supplier): Promise<unknown> {
    const path = `companies/${companyId}/suppliers/${supplier.id}`;
    return this.activity.track(companyId, 'delete', path, `Removed supplier ${supplier.name}.`, () =>
      deleteDoc(doc(this.db, path))
    );
  }
}
