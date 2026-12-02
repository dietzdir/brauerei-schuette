import { ContainerType, Order } from "@/types";
import { formatContainerType } from "@/lib/utils";

const ISO_DATE_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;
const GERMAN_DATE_REGEX = /(\d{2})\.(\d{2})\.(\d{4})/;

const SHORT_WEEKDAYS_DE = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
const LONG_WEEKDAYS_DE = [
  "Sonntag",
  "Montag",
  "Dienstag",
  "Mittwoch",
  "Donnerstag",
  "Freitag",
  "Samstag",
];

const CONTAINER_SORT_RANK: Record<string, number> = {
  "0.75l bottle": 1,
  "0.75l bottle (6-crate)": 2,
  "0.33l bottle": 3,
  "5l keg": 4,
  "10l keg": 5,
  "30l keg": 6,
  "50l keg": 7,
};

export const CRATE_BOTTLE_COUNT = 6;

export function isValidISODate(value?: string | null): boolean {
  if (!value || !ISO_DATE_REGEX.test(value.trim())) return false;
  const [, yStr, mStr, dStr] = value.trim().match(ISO_DATE_REGEX)!;
  const y = Number(yStr);
  const m = Number(mStr);
  const d = Number(dStr);
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

/**
 * Extracts "YYYY-MM-DD" from a German display date such as "Freitag, 04.12.2026"
 * or returns the string directly if it is already a valid ISO date.
 */
export function parsePickupDateToISO(pickupDate?: string | null): string | null {
  if (!pickupDate) return null;
  const trimmed = pickupDate.trim();
  if (isValidISODate(trimmed)) {
    return trimmed;
  }
  const match = trimmed.match(GERMAN_DATE_REGEX);
  if (!match) return null;
  const [, dd, mm, yyyy] = match;
  const iso = `${yyyy}-${mm}-${dd}`;
  return isValidISODate(iso) ? iso : null;
}

/**
 * Resolves the canonical "YYYY-MM-DD" pickup date of an order, falling back
 * to parsing `pickupDate` for legacy orders without `pickupDateISO`.
 */
export function resolveOrderPickupISO(
  order: Pick<Order, "pickupDateISO" | "pickupDate">
): string | null {
  if (order.pickupDateISO && isValidISODate(order.pickupDateISO)) {
    return order.pickupDateISO.trim();
  }
  return parsePickupDateToISO(order.pickupDate);
}

export function formatShortDayChipLabel(isoDate: string, referenceYear?: number): string {
  if (!isValidISODate(isoDate)) return isoDate;
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  const weekday = SHORT_WEEKDAYS_DE[dt.getDay()];
  const dd = String(d).padStart(2, "0");
  const mm = String(m).padStart(2, "0");
  if (referenceYear && y !== referenceYear) {
    return `${weekday} ${dd}.${mm}.${String(y).slice(-2)}`;
  }
  return `${weekday} ${dd}.${mm}.`;
}

export function formatLongPickupDateFromISO(isoDate: string): string {
  if (!isValidISODate(isoDate)) return isoDate;
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  const weekday = LONG_WEEKDAYS_DE[dt.getDay()];
  const dd = String(d).padStart(2, "0");
  const mm = String(m).padStart(2, "0");
  return `${weekday}, ${dd}.${mm}.${y}`;
}

/**
 * Derives the last word of `customerName` as the surname sort key.
 */
export function extractSurnameSortKey(customerName?: string | null): string {
  const cleaned = (customerName || "").trim();
  if (!cleaned) return "";
  const parts = cleaned.split(/\s+/);
  return parts[parts.length - 1];
}

/**
 * Sorts orders for a pickup day:
 * 1. Open / Ready orders (`pending` or `ready`) come before `completed` orders.
 * 2. Within each group, sorted alphabetically by surname (last word of `customerName`),
 *    then full `customerName`, then `id`.
 */
export function sortOrdersForPickupView(orders: Order[]): Order[] {
  return [...orders].sort((a, b) => {
    const aCompleted = a.status === "completed" ? 1 : 0;
    const bCompleted = b.status === "completed" ? 1 : 0;
    if (aCompleted !== bCompleted) {
      return aCompleted - bCompleted;
    }

    const aSurname = extractSurnameSortKey(a.customerName);
    const bSurname = extractSurnameSortKey(b.customerName);
    const surnameCmp = aSurname.localeCompare(bSurname, "de", { sensitivity: "base" });
    if (surnameCmp !== 0) return surnameCmp;

    const fullCmp = (a.customerName || "").localeCompare(b.customerName || "", "de", {
      sensitivity: "base",
    });
    if (fullCmp !== 0) return fullCmp;

    return (a.id || "").localeCompare(b.id || "");
  });
}

export interface StockQuantityFormat {
  /** Primary quantity label, e.g. "84 Flaschen" or "3 Fässer" */
  quantityText: string;
  /** Crate conversion for 0.75l bottles, e.g. "14 Kästen (6er)" or "2 Kästen (6er) + 3 einzeln" */
  crateConversionText?: string;
  /** Combined single-line text for tables & printouts */
  combinedText: string;
}

/**
 * Formats aggregated warehouse quantities, converting 0.75l bottle counts into 6-bottle crates
 * with remainders (e.g. "84 Flaschen = 14 Kästen (6er)" or "15 Flaschen = 2 Kästen (6er) + 3 einzeln").
 */
export function formatStockQuantity(
  variantType: ContainerType | string,
  totalQuantity: number
): StockQuantityFormat {
  if (variantType === "0.75l bottle") {
    const bottleWord = totalQuantity === 1 ? "Flasche" : "Flaschen";
    const quantityText = `${totalQuantity} ${bottleWord}`;
    const crates = Math.floor(totalQuantity / CRATE_BOTTLE_COUNT);
    const remainder = totalQuantity % CRATE_BOTTLE_COUNT;

    if (crates === 0) {
      return {
        quantityText,
        crateConversionText: `${totalQuantity} einzeln`,
        combinedText: `${quantityText} (einzeln)`,
      };
    }

    const crateWord = crates === 1 ? "Kasten" : "Kästen";
    const crateConversionText =
      remainder === 0
        ? `${crates} ${crateWord} (6er)`
        : `${crates} ${crateWord} (6er) + ${remainder} einzeln`;

    return {
      quantityText,
      crateConversionText,
      combinedText: `${quantityText} = ${crateConversionText}`,
    };
  }

  if (variantType === "0.75l bottle (6-crate)") {
    const crateWord = totalQuantity === 1 ? "Kasten" : "Kästen";
    const bottles = totalQuantity * CRATE_BOTTLE_COUNT;
    const quantityText = `${bottles} Flaschen`;
    const crateConversionText = `${totalQuantity} ${crateWord} (6er)`;
    return {
      quantityText,
      crateConversionText,
      combinedText: `${quantityText} = ${crateConversionText}`,
    };
  }

  if (variantType === "0.33l bottle") {
    const bottleWord = totalQuantity === 1 ? "Flasche" : "Flaschen";
    const quantityText = `${totalQuantity} ${bottleWord}`;
    return {
      quantityText,
      combinedText: quantityText,
    };
  }

  if (typeof variantType === "string" && variantType.includes("keg")) {
    const kegWord = totalQuantity === 1 ? "Fass" : "Fässer";
    const quantityText = `${totalQuantity} ${kegWord}`;
    return {
      quantityText,
      combinedText: quantityText,
    };
  }

  const quantityText = `${totalQuantity} Stück`;
  return {
    quantityText,
    combinedText: quantityText,
  };
}

export interface AggregatedProductStockRow {
  key: string;
  productId: string;
  productName: string;
  variantType: ContainerType | string;
  variantLabel: string;
  totalQuantity: number;
  formatted: StockQuantityFormat;
}

export interface AggregatedRentalStockRow {
  rentalId: string;
  rentalName: string;
  totalQuantity: number;
}

export interface PickupStockSummary {
  activeOrderCount: number;
  completedOrderCount: number;
  productRows: AggregatedProductStockRow[];
  rentalRows: AggregatedRentalStockRow[];
}

/**
 * Aggregates warehouse picking totals across active (`pending` + `ready`) orders only.
 * Completed orders are excluded from warehouse picking totals per specification.
 */
export function aggregatePickupStock(orders: Order[]): PickupStockSummary {
  const productMap = new Map<
    string,
    {
      productId: string;
      productName: string;
      variantType: ContainerType | string;
      totalQuantity: number;
    }
  >();
  const rentalMap = new Map<string, { rentalId: string; rentalName: string; totalQuantity: number }>();

  let activeOrderCount = 0;
  let completedOrderCount = 0;

  for (const order of orders) {
    if (order.status === "completed") {
      completedOrderCount += 1;
      continue;
    }
    activeOrderCount += 1;

    for (const item of order.items || []) {
      if (!item || item.quantity <= 0) continue;
      const key = `${item.productId}::${item.variantType}`;
      const existing = productMap.get(key);
      if (existing) {
        existing.totalQuantity += item.quantity;
      } else {
        productMap.set(key, {
          productId: item.productId,
          productName: item.productName,
          variantType: item.variantType,
          totalQuantity: item.quantity,
        });
      }
    }

    for (const rental of order.rentalItems || []) {
      if (!rental) continue;
      const qty = typeof rental.quantity === "number" && rental.quantity > 0 ? rental.quantity : 1;
      const existing = rentalMap.get(rental.rentalId);
      if (existing) {
        existing.totalQuantity += qty;
      } else {
        rentalMap.set(rental.rentalId, {
          rentalId: rental.rentalId,
          rentalName: rental.rentalName,
          totalQuantity: qty,
        });
      }
    }
  }

  const productRows: AggregatedProductStockRow[] = Array.from(productMap.entries())
    .map(([key, val]) => ({
      key,
      productId: val.productId,
      productName: val.productName,
      variantType: val.variantType,
      variantLabel: formatContainerType(val.variantType),
      totalQuantity: val.totalQuantity,
      formatted: formatStockQuantity(val.variantType, val.totalQuantity),
    }))
    .sort((a, b) => {
      const nameCmp = a.productName.localeCompare(b.productName, "de", { sensitivity: "base" });
      if (nameCmp !== 0) return nameCmp;
      const rankA = CONTAINER_SORT_RANK[a.variantType] ?? 99;
      const rankB = CONTAINER_SORT_RANK[b.variantType] ?? 99;
      return rankA - rankB;
    });

  const rentalRows: AggregatedRentalStockRow[] = Array.from(rentalMap.values()).sort((a, b) =>
    a.rentalName.localeCompare(b.rentalName, "de", { sensitivity: "base" })
  );

  return {
    activeOrderCount,
    completedOrderCount,
    productRows,
    rentalRows,
  };
}

export interface OrderCashBreakdown {
  goodsCents: number;
  bottleDepositCents: number;
  rentalFeeCents: number;
  rentalDepositCents: number;
  /** Total including goods, bottle deposit, rental fee, and on-site rental caution */
  totalCollectibleCents: number;
}

/**
 * Calculates the itemized on-site cash register breakdown for an order:
 * Warenwert, Pfand, Miete, Kaution, and Gesamtbetrag.
 */
export function calculateOrderCashBreakdown(order: Order): OrderCashBreakdown {
  const goodsCents = (order.items || []).reduce(
    (sum, item) => sum + item.unitPrice * item.quantity,
    0
  );

  const computedItemDeposit = (order.items || []).reduce(
    (sum, item) => sum + (item.depositPrice || 0) * item.quantity,
    0
  );
  const bottleDepositCents =
    computedItemDeposit > 0 ? computedItemDeposit : order.depositTotalCents || 0;

  const rentalFeeCents = (order.rentalItems || []).reduce(
    (sum, r) => sum + r.rentalPriceCents * (r.quantity || 1),
    0
  );

  const rentalDepositCents = (order.rentalItems || []).reduce(
    (sum, r) => sum + (r.depositCents || 0) * (r.quantity || 1),
    0
  );

  const totalCollectibleCents =
    goodsCents + bottleDepositCents + rentalFeeCents + rentalDepositCents;

  return {
    goodsCents,
    bottleDepositCents,
    rentalFeeCents,
    rentalDepositCents,
    totalCollectibleCents,
  };
}
