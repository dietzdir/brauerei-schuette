import { unstable_cache } from "next/cache";
import { adminDb } from "@/lib/firebase/admin";
import { DEFAULT_STORE_SETTINGS } from "@/lib/openingHours";
import type {
  OpeningHourException,
  Product,
  ProductVariant,
  RentalItem,
  StoreSettings,
} from "@/types";

export interface HomeCatalogData {
  products: Product[];
  rentals: RentalItem[];
  storeSettings: StoreSettings;
  hasError: boolean;
}

function serializeVariant(raw: FirebaseFirestore.DocumentData): ProductVariant {
  const variant: ProductVariant = {
    type: raw.type,
    price: typeof raw.price === "number" ? raw.price : 0,
  };
  if (typeof raw.deposit === "number") variant.deposit = raw.deposit;
  if (typeof raw.sku === "string") variant.sku = raw.sku;
  if (typeof raw.isActive === "boolean") variant.isActive = raw.isActive;
  return variant;
}

function serializeProduct(id: string, data: FirebaseFirestore.DocumentData): Product {
  const product: Product = {
    id,
    name: typeof data.name === "string" ? data.name : "",
    category: data.category === "Lemonade" ? "Lemonade" : "Beer",
    variants: Array.isArray(data.variants) ? data.variants.map(serializeVariant) : [],
    isActive: data.isActive !== false,
  };

  if (typeof data.description === "string") product.description = data.description;
  if (typeof data.ingredients === "string") product.ingredients = data.ingredients;
  if (typeof data.alcohol === "string") product.alcohol = data.alcohol;
  if (typeof data.color === "string") product.color = data.color;
  if (typeof data.flavorProfile === "string") product.flavorProfile = data.flavorProfile;
  if (typeof data.depositInfo === "string") product.depositInfo = data.depositInfo;
  if (typeof data.image === "string") product.image = data.image;
  if (typeof data.isAiGenerated === "boolean") product.isAiGenerated = data.isAiGenerated;
  if (typeof data.badge === "string") product.badge = data.badge;

  return product;
}

function serializeRental(id: string, data: FirebaseFirestore.DocumentData): RentalItem {
  const rental: RentalItem = {
    id,
    name: typeof data.name === "string" ? data.name : "",
    rentalPriceCents: typeof data.rentalPriceCents === "number" ? data.rentalPriceCents : 0,
    depositCents: typeof data.depositCents === "number" ? data.depositCents : 0,
    totalStock: typeof data.totalStock === "number" ? data.totalStock : 3,
    isActive: data.isActive !== false,
  };

  if (typeof data.description === "string") rental.description = data.description;
  if (typeof data.image === "string") rental.image = data.image;
  if (typeof data.isAiGenerated === "boolean") rental.isAiGenerated = data.isAiGenerated;

  return rental;
}

function serializeException(raw: FirebaseFirestore.DocumentData): OpeningHourException {
  const exception: OpeningHourException = {
    id: typeof raw.id === "string" ? raw.id : "",
    date: typeof raw.date === "string" ? raw.date : "",
    type:
      raw.type === "special_open" || raw.type === "altered_hours"
        ? raw.type
        : "closed",
  };

  if (typeof raw.openTime === "string") exception.openTime = raw.openTime;
  if (typeof raw.closeTime === "string") exception.closeTime = raw.closeTime;
  if (typeof raw.note === "string") exception.note = raw.note;

  return exception;
}

function serializeStoreSettings(data?: FirebaseFirestore.DocumentData): StoreSettings {
  if (!data) {
    return { ...DEFAULT_STORE_SETTINGS, exceptions: [] };
  }

  return {
    regularDayOfWeek:
      typeof data.regularDayOfWeek === "number"
        ? data.regularDayOfWeek
        : DEFAULT_STORE_SETTINGS.regularDayOfWeek,
    regularOpenTime:
      typeof data.regularOpenTime === "string"
        ? data.regularOpenTime
        : DEFAULT_STORE_SETTINGS.regularOpenTime,
    regularCloseTime:
      typeof data.regularCloseTime === "string"
        ? data.regularCloseTime
        : DEFAULT_STORE_SETTINGS.regularCloseTime,
    exceptions: Array.isArray(data.exceptions)
      ? data.exceptions.map(serializeException)
      : [],
    bannerNotice:
      typeof data.bannerNotice === "string"
        ? data.bannerNotice
        : DEFAULT_STORE_SETTINGS.bannerNotice,
    bannerLookaheadDays:
      typeof data.bannerLookaheadDays === "number"
        ? data.bannerLookaheadDays
        : DEFAULT_STORE_SETTINGS.bannerLookaheadDays,
  };
}

async function fetchHomeCatalogUncached(): Promise<HomeCatalogData> {
  try {
    const [productsSnap, rentalsSnap, settingsSnap] = await Promise.all([
      adminDb.collection("products").get(),
      adminDb.collection("rentals").get(),
      adminDb.collection("storeSettings").doc("openingHours").get(),
    ]);

    const products: Product[] = [];
    productsSnap.forEach((docSnap) => {
      const prod = serializeProduct(docSnap.id, docSnap.data());
      if (prod.isActive !== false) {
        products.push(prod);
      }
    });

    const rentals: RentalItem[] = [];
    rentalsSnap.forEach((docSnap) => {
      const rental = serializeRental(docSnap.id, docSnap.data());
      if (rental.isActive !== false) {
        rentals.push(rental);
      }
    });

    const storeSettings = serializeStoreSettings(
      settingsSnap.exists ? settingsSnap.data() : undefined
    );

    return {
      products,
      rentals,
      storeSettings,
      hasError: false,
    };
  } catch (error) {
    console.error("Failed to fetch home catalog on server:", error);
    return {
      products: [],
      rentals: [],
      storeSettings: { ...DEFAULT_STORE_SETTINGS, exceptions: [] },
      hasError: true,
    };
  }
}

export const getCachedHomeCatalog = unstable_cache(
  fetchHomeCatalogUncached,
  ["home-catalog-v1"],
  {
    tags: ["catalog"],
    revalidate: 60,
  }
);
