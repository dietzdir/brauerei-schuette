import {
  FirestoreDataConverter,
  QueryDocumentSnapshot,
  SnapshotOptions,
  DocumentData,
  collection,
  doc,
  Firestore,
} from "firebase/firestore";
import { Product, Order, UserProfile, StoreSettings, RentalItem } from "@/types";

/**
 * Recursively strips properties with `undefined` values from plain objects and arrays
 * so Firestore writes never fail on unsupported `undefined` field values while preserving
 * non-plain instances such as Firestore `Timestamp`, `Date`, or `FieldValue`.
 */
export function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value !== null && typeof value === "object") {
    const proto = Object.getPrototypeOf(value);
    if (proto === Object.prototype || proto === null) {
      const result: Record<string, unknown> = {};
      for (const [key, val] of Object.entries(value)) {
        if (val !== undefined) {
          result[key] = stripUndefined(val);
        }
      }
      return result as T;
    }
  }
  return value;
}

export const productConverter: FirestoreDataConverter<Product> = {
  toFirestore(product: Product): DocumentData {
    const { id, ...data } = product;
    return stripUndefined(data);
  },
  fromFirestore(
    snapshot: QueryDocumentSnapshot,
    options?: SnapshotOptions
  ): Product {
    const data = snapshot.data(options);
    return stripUndefined({
      id: snapshot.id,
      name: data.name || "",
      category: data.category || "Beer",
      variants: data.variants || [],
      description: data.description,
      ingredients: data.ingredients,
      alcohol: data.alcohol,
      color: data.color,
      flavorProfile: data.flavorProfile,
      depositInfo: data.depositInfo,
      image: data.image,
      isAiGenerated: data.isAiGenerated,
      badge: data.badge,
      isActive: data.isActive !== false,
    });
  },
};

export const rentalItemConverter: FirestoreDataConverter<RentalItem> = {
  toFirestore(rental: RentalItem): DocumentData {
    const { id, ...data } = rental;
    return stripUndefined(data);
  },
  fromFirestore(
    snapshot: QueryDocumentSnapshot,
    options?: SnapshotOptions
  ): RentalItem {
    const data = snapshot.data(options);
    return stripUndefined({
      id: snapshot.id,
      name: data.name || "",
      description: data.description || "",
      image: data.image,
      isAiGenerated: data.isAiGenerated,
      rentalPriceCents: data.rentalPriceCents || 0,
      depositCents: data.depositCents || 0,
      totalStock: typeof data.totalStock === "number" ? data.totalStock : 3,
      isActive: data.isActive !== false,
    });
  },
};

export const orderConverter: FirestoreDataConverter<Order> = {
  toFirestore(order: Order): DocumentData {
    const { id, ...data } = order;
    return stripUndefined(data);
  },
  fromFirestore(
    snapshot: QueryDocumentSnapshot,
    options?: SnapshotOptions
  ): Order {
    const data = snapshot.data(options);
    return stripUndefined({
      id: snapshot.id,
      userId: data.userId || "",
      customerName: data.customerName || "",
      customerEmail: data.customerEmail,
      customerPhone: data.customerPhone,
      street: data.street,
      houseNumber: data.houseNumber,
      zipCode: data.zipCode,
      city: data.city,
      customerType: data.customerType || "private",
      companyName: data.companyName,
      pickupDate: data.pickupDate,
      pickupDateISO: data.pickupDateISO,
      pickupTime: data.pickupTime,
      status: data.status || "pending",
      createdAt: data.createdAt,
      items: data.items || [],
      rentalItems: data.rentalItems || [],
      itemsTotalCents: data.itemsTotalCents,
      depositTotalCents: data.depositTotalCents,
      grandTotalCents: data.grandTotalCents,
    });
  },
};

export const userProfileConverter: FirestoreDataConverter<UserProfile> = {
  toFirestore(profile: UserProfile): DocumentData {
    const { ...data } = profile;
    return stripUndefined(data);
  },
  fromFirestore(
    snapshot: QueryDocumentSnapshot,
    options?: SnapshotOptions
  ): UserProfile {
    const data = snapshot.data(options);
    return stripUndefined({
      uid: snapshot.id,
      customerType: data.customerType || "private",
      companyName: data.companyName,
      displayName: data.displayName,
      photoURL: data.photoURL,
      email: data.email,
      phoneNumber: data.phoneNumber,
      street: data.street,
      houseNumber: data.houseNumber,
      zipCode: data.zipCode,
      city: data.city,
      isAnonymous: data.isAnonymous ?? true,
      createdAt: data.createdAt,
    });
  },
};

export const storeSettingsConverter: FirestoreDataConverter<StoreSettings> = {
  toFirestore(settings: StoreSettings): DocumentData {
    return stripUndefined({ ...settings });
  },
  fromFirestore(
    snapshot: QueryDocumentSnapshot,
    options?: SnapshotOptions
  ): StoreSettings {
    const data = snapshot.data(options);
    return stripUndefined({
      regularDayOfWeek: data?.regularDayOfWeek ?? 5,
      regularOpenTime: data?.regularOpenTime ?? "14:00",
      regularCloseTime: data?.regularCloseTime ?? "19:00",
      exceptions: data?.exceptions ?? [],
      bannerNotice: data?.bannerNotice,
      bannerLookaheadDays: data?.bannerLookaheadDays ?? 14,
    });
  },
};

// Helper methods to get typed collections/documents
export function getProductsCollection(db: Firestore) {
  return collection(db, "products").withConverter(productConverter);
}

export function getRentalsCollection(db: Firestore) {
  return collection(db, "rentals").withConverter(rentalItemConverter);
}

export function getOrdersCollection(db: Firestore) {
  return collection(db, "orders").withConverter(orderConverter);
}

export function getUsersCollection(db: Firestore) {
  return collection(db, "users").withConverter(userProfileConverter);
}

export function getStoreSettingsDoc(db: Firestore) {
  return doc(db, "settings", "store").withConverter(storeSettingsConverter);
}

