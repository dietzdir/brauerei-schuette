"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Order, StoreSettings } from "@/types";
import { Button } from "@/components/ui/button";
import { formatContainerType, formatOrderDateTime, formatPrice } from "@/lib/utils";
import {
  calculatePickupSlots,
  DEFAULT_STORE_SETTINGS,
  getGermanTodayISODate,
  subscribeStoreSettings,
} from "@/lib/openingHours";
import {
  aggregatePickupStock,
  calculateOrderCashBreakdown,
  formatLongPickupDateFromISO,
  formatShortDayChipLabel,
  resolveOrderPickupISO,
  sortOrdersForPickupView,
} from "@/lib/pickupGrouping";
import {
  AlertTriangle,
  Building,
  Calendar as CalendarIcon,
  Check,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Layers,
  Mail,
  MapPin,
  PackageCheck,
  Phone,
  Printer,
  RotateCcw,
  User,
  Wrench,
} from "lucide-react";

type FilterChipKey = "overdue" | "all_open" | string; // string = ISO date "YYYY-MM-DD"

interface PickupDayOrdersViewProps {
  orders: Order[];
  onUpdateOrderStatus: (
    orderId: string,
    newStatus: "pending" | "ready" | "completed",
    options?: { previousStatus?: "pending" | "ready" | "completed"; customerName?: string }
  ) => Promise<void>;
  generateMailtoLink: (order: Order) => string;
}

interface DayChipItem {
  isoDate: string;
  shortLabel: string;
  longLabel: string;
  timeRange?: string;
  activeCount: number;
  completedCount: number;
}

export function PickupDayOrdersView({
  orders,
  onUpdateOrderStatus,
  generateMailtoLink,
}: PickupDayOrdersViewProps) {
  const [storeSettings, setStoreSettings] = useState<StoreSettings>(DEFAULT_STORE_SETTINGS);
  const [selectedChip, setSelectedChip] = useState<FilterChipKey | null>(null);
  const [expandedAddresses, setExpandedAddresses] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const unsub = subscribeStoreSettings((settings) => {
      setStoreSettings(settings);
    });
    return () => unsub();
  }, []);

  const todayISO = useMemo(() => getGermanTodayISODate(), []);
  const currentYear = useMemo(() => Number(todayISO.slice(0, 4)), [todayISO]);

  const upcomingSlots = useMemo(
    () => calculatePickupSlots(storeSettings, 4),
    [storeSettings]
  );

  const slotByISO = useMemo(() => {
    const map = new Map<string, { formattedDate: string; timeRange: string }>();
    for (const slot of calculatePickupSlots(storeSettings, 12)) {
      map.set(slot.dateStr, {
        formattedDate: slot.formattedDate,
        timeRange: slot.timeRange,
      });
    }
    return map;
  }, [storeSettings]);

  // Partition orders into overdue, per-ISO-date buckets, and all_open
  const { overdueOrders, allOpenOrders, dayChips, ordersByISO } = useMemo(() => {
    const overdue: Order[] = [];
    const allOpen: Order[] = [];
    const byISO = new Map<string, Order[]>();

    for (const order of orders) {
      const iso = resolveOrderPickupISO(order);
      const isActive = order.status === "pending" || order.status === "ready";

      if (isActive) {
        allOpen.push(order);
      }

      if (!iso) {
        // Legacy or missing pickupDate: surface in overdue if still open so nothing gets lost
        if (isActive) {
          overdue.push(order);
        }
        continue;
      }

      if (iso < todayISO) {
        if (isActive) {
          overdue.push(order);
        }
      } else {
        const list = byISO.get(iso) || [];
        list.push(order);
        byISO.set(iso, list);
      }
    }

    // Ensure upcoming 4 pickup slots always appear as selectable day chips
    const chipISOSet = new Set<string>();
    for (const slot of upcomingSlots) {
      if (slot.dateStr >= todayISO) {
        chipISOSet.add(slot.dateStr);
      }
    }
    for (const iso of byISO.keys()) {
      if (iso >= todayISO) {
        chipISOSet.add(iso);
      }
    }

    const sortedISOs = Array.from(chipISOSet).sort();
    const chips: DayChipItem[] = sortedISOs.map((iso) => {
      const bucket = byISO.get(iso) || [];
      let activeCount = 0;
      let completedCount = 0;
      let sampleTimeRange: string | undefined;

      for (const ord of bucket) {
        if (ord.status === "completed") completedCount += 1;
        else activeCount += 1;
        if (!sampleTimeRange && ord.pickupTime) {
          sampleTimeRange = ord.pickupTime;
        }
      }

      const slotMeta = slotByISO.get(iso);
      return {
        isoDate: iso,
        shortLabel: formatShortDayChipLabel(iso, currentYear),
        longLabel: slotMeta?.formattedDate || formatLongPickupDateFromISO(iso),
        timeRange: slotMeta?.timeRange || sampleTimeRange,
        activeCount,
        completedCount,
      };
    });

    return {
      overdueOrders: overdue,
      allOpenOrders: allOpen,
      dayChips: chips,
      ordersByISO: byISO,
    };
  }, [orders, todayISO, upcomingSlots, slotByISO, currentYear]);

  // Default to the next upcoming pickup day (first chronological dayChip)
  const defaultChipKey: FilterChipKey = useMemo(() => {
    const nextSlotISO = upcomingSlots[0]?.dateStr;
    if (nextSlotISO && dayChips.some((c) => c.isoDate === nextSlotISO)) {
      return nextSlotISO;
    }
    if (dayChips.length > 0) {
      return dayChips[0].isoDate;
    }
    if (overdueOrders.length > 0) {
      return "overdue";
    }
    return "all_open";
  }, [upcomingSlots, dayChips, overdueOrders.length]);

  const activeChipKey: FilterChipKey = useMemo(() => {
    if (!selectedChip) return defaultChipKey;
    if (selectedChip === "overdue" && overdueOrders.length === 0) {
      return defaultChipKey;
    }
    if (
      selectedChip !== "overdue" &&
      selectedChip !== "all_open" &&
      !dayChips.some((c) => c.isoDate === selectedChip)
    ) {
      return defaultChipKey;
    }
    return selectedChip;
  }, [selectedChip, defaultChipKey, overdueOrders.length, dayChips]);

  const activeDayChipMeta = useMemo(
    () => dayChips.find((c) => c.isoDate === activeChipKey) || null,
    [dayChips, activeChipKey]
  );

  const visibleOrders = useMemo(() => {
    let raw: Order[] = [];
    if (activeChipKey === "overdue") {
      raw = overdueOrders;
    } else if (activeChipKey === "all_open") {
      raw = allOpenOrders;
    } else {
      raw = ordersByISO.get(activeChipKey) || [];
    }
    return sortOrdersForPickupView(raw);
  }, [activeChipKey, overdueOrders, allOpenOrders, ordersByISO]);

  const stockSummary = useMemo(() => aggregatePickupStock(visibleOrders), [visibleOrders]);

  const viewHeading = useMemo(() => {
    if (activeChipKey === "overdue") {
      return {
        title: "Überfällige Reservierungen",
        subtitle: "Offene und abholbereite Bestellungen vergangener Abholtage",
      };
    }
    if (activeChipKey === "all_open") {
      return {
        title: "Alle offenen Reservierungen",
        subtitle: "Gesamtübersicht über alle ausstehenden Abholtermine",
      };
    }
    return {
      title: activeDayChipMeta?.longLabel || formatLongPickupDateFromISO(activeChipKey),
      subtitle: activeDayChipMeta?.timeRange
        ? `Abholzeitfenster: ${activeDayChipMeta.timeRange}`
        : "Ausgewählter Abholtag",
    };
  }, [activeChipKey, activeDayChipMeta]);

  const toggleAddress = (orderId: string) => {
    setExpandedAddresses((prev) => ({
      ...prev,
      [orderId]: !prev[orderId],
    }));
  };

  const handleCheckboxToggle = (order: Order) => {
    if (order.status === "completed") {
      void onUpdateOrderStatus(order.id, "ready", {
        previousStatus: "completed",
        customerName: order.customerName,
      });
    } else {
      void onUpdateOrderStatus(order.id, "completed", {
        previousStatus: order.status,
        customerName: order.customerName,
      });
    }
  };

  const handlePrint = () => {
    if (typeof window !== "undefined") {
      window.print();
    }
  };

  const printTimestamp = useMemo(
    () =>
      new Date().toLocaleString("de-DE", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [visibleOrders.length, activeChipKey]
  );

  const hasStockItems =
    stockSummary.productRows.length > 0 || stockSummary.rentalRows.length > 0;

  return (
    <div className="space-y-6">
      {/* =====================================================================
          SCREEN VIEW (hidden when printing)
          ===================================================================== */}
      <div className="space-y-6 print:hidden">
        {/* 1. Day Filter Chip Bar */}
        <div className="bg-white border border-[#c8d3d5] p-3 sm:p-4 shadow-xs space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#505c5f] flex items-center gap-1.5">
              <CalendarIcon className="size-3.5 text-[#00A8BC]" aria-hidden="true" />
              Abholtag wählen
            </span>
            <span className="text-[11px] font-semibold text-[#505c5f] tabular-nums">
              Offen gesamt: {allOpenOrders.length}
            </span>
          </div>

          <div
            role="group"
            aria-label="Abholtage filtern"
            className="flex flex-wrap items-center gap-2"
          >
            {/* Leftmost Warning Chip: Overdue */}
            {overdueOrders.length > 0 && (
              <button
                type="button"
                aria-pressed={activeChipKey === "overdue"}
                onClick={() => setSelectedChip("overdue")}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold uppercase tracking-wider border transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-[#00A8BC] focus-visible:outline-none tabular-nums ${
                  activeChipKey === "overdue"
                    ? "bg-[#ba1a1a] text-white border-[#ba1a1a] shadow-xs"
                    : "bg-red-50 text-[#93000a] border-red-300 hover:bg-red-100"
                }`}
              >
                <AlertTriangle className="size-3.5 shrink-0" aria-hidden="true" />
                <span>Überfällig ({overdueOrders.length})</span>
              </button>
            )}

            {/* Upcoming Pickup Day Chips */}
            {dayChips.map((chip) => {
              const isSelected = activeChipKey === chip.isoDate;
              return (
                <button
                  key={chip.isoDate}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setSelectedChip(chip.isoDate)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold uppercase tracking-wider border transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-[#00A8BC] focus-visible:outline-none tabular-nums ${
                    isSelected
                      ? "bg-[#0f4851] text-white border-[#0f4851] shadow-xs"
                      : "bg-[#f9f9f9] text-[#0f4851] border-[#c8d3d5] hover:bg-[#eeeeee]"
                  }`}
                >
                  <span>
                    {chip.shortLabel} ({chip.activeCount})
                  </span>
                  {chip.activeCount === 0 && chip.completedCount > 0 && (
                    <Check
                      className={`size-3.5 shrink-0 ${
                        isSelected ? "text-[#00A8BC]" : "text-emerald-700"
                      }`}
                      aria-label={`${chip.completedCount} abgeschlossen`}
                    />
                  )}
                </button>
              );
            })}

            {/* Rightmost Overview Chip: All Open */}
            <button
              type="button"
              aria-pressed={activeChipKey === "all_open"}
              onClick={() => setSelectedChip("all_open")}
              className={`ml-auto inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold uppercase tracking-wider border transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-[#00A8BC] focus-visible:outline-none tabular-nums ${
                activeChipKey === "all_open"
                  ? "bg-[#0f4851] text-white border-[#0f4851] shadow-xs"
                  : "bg-white text-[#505c5f] border-[#c8d3d5] hover:bg-[#eeeeee] hover:text-[#0f4851]"
              }`}
            >
              <Layers className="size-3.5 shrink-0" aria-hidden="true" />
              <span>Alle offenen ({allOpenOrders.length})</span>
            </button>
          </div>
        </div>

        {/* 2. Warehouse Picking Summary (Lagersumme) + Print Button */}
        <section
          aria-labelledby="warehouse-summary-heading"
          className="bg-white border border-[#c8d3d5] shadow-xs"
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-4 sm:p-5 border-b border-[#c8d3d5] bg-[#f4f7f8]">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <ClipboardList className="size-4 text-[#00A8BC] shrink-0" aria-hidden="true" />
                <h2
                  id="warehouse-summary-heading"
                  className="font-heading text-xl sm:text-2xl uppercase tracking-wide text-[#0f4851]"
                >
                  Packliste · {viewHeading.title}
                </h2>
              </div>
              <p className="text-xs font-semibold text-[#505c5f] mt-0.5">
                {viewHeading.subtitle} ·{" "}
                <span className="text-[#0f4851] font-bold tabular-nums">
                  {stockSummary.activeOrderCount} offen/abholbereit
                </span>
                {stockSummary.completedOrderCount > 0 && (
                  <span className="text-[#505c5f] tabular-nums">
                    {" "}
                    · {stockSummary.completedOrderCount} ausgegeben
                  </span>
                )}
              </p>
            </div>

            <Button
              type="button"
              variant="outline"
              disabled={visibleOrders.length === 0}
              onClick={handlePrint}
              className="rounded-none border-[#0f4851] bg-white text-[#0f4851] hover:bg-[#0f4851] hover:text-white font-bold uppercase tracking-wider text-xs h-9 px-4 gap-2 shrink-0 cursor-pointer"
            >
              <Printer className="size-4" aria-hidden="true" />
              <span>Packliste drucken</span>
            </Button>
          </div>

          <div className="p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#0f4851]">
                Lagersumme zur Bereitstellung (nur offene &amp; abholbereite Reservierungen)
              </h3>
            </div>

            {!hasStockItems ? (
              <div className="border border-dashed border-[#c8d3d5] bg-[#f9f9f9] p-6 text-center">
                <p className="text-xs font-bold uppercase tracking-wider text-[#505c5f]">
                  {visibleOrders.length === 0
                    ? "Für diese Auswahl liegen noch keine Reservierungen vor."
                    : "Alle reservierten Artikel dieses Abholtags wurden bereits ausgegeben."}
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {stockSummary.productRows.length > 0 && (
                  <div className="overflow-x-auto border border-[#c8d3d5]">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-[#0f4851] text-white uppercase tracking-wider text-[10px] font-bold">
                          <th className="py-2.5 px-3">Sorte</th>
                          <th className="py-2.5 px-3">Gebinde</th>
                          <th className="py-2.5 px-3 text-right">Benötigte Menge / Kästen</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#c8d3d5]">
                        {stockSummary.productRows.map((row) => (
                          <tr key={row.key} className="hover:bg-[#f9f9f9]">
                            <td className="py-2.5 px-3 font-bold text-[#0f4851]">
                              {row.productName}
                            </td>
                            <td className="py-2.5 px-3 font-medium text-[#505c5f]">
                              {row.variantLabel}
                            </td>
                            <td className="py-2.5 px-3 text-right font-bold text-[#1a1c1c] tabular-nums">
                              {row.formatted.crateConversionText ? (
                                <span>
                                  <span className="text-[#505c5f] font-semibold">
                                    {row.formatted.quantityText} ={" "}
                                  </span>
                                  <span className="text-[#0f4851] bg-[#f0f7f8] border border-[#00A8BC]/40 px-2 py-0.5">
                                    {row.formatted.crateConversionText}
                                  </span>
                                </span>
                              ) : (
                                <span className="text-[#0f4851]">{row.formatted.quantityText}</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {stockSummary.rentalRows.length > 0 && (
                  <div className="bg-[#f0f7f8] border border-[#00A8BC]/50 p-3.5 space-y-2">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#0f4851] flex items-center gap-1.5">
                      <Wrench className="size-3.5 text-[#00A8BC]" aria-hidden="true" />
                      <span>Zubehör &amp; Verleih bereitstellen</span>
                    </div>
                    <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                      {stockSummary.rentalRows.map((rental) => (
                        <li
                          key={rental.rentalId}
                          className="flex items-center justify-between bg-white border border-[#c8d3d5] px-3 py-2 text-xs"
                        >
                          <span className="font-bold text-[#0f4851]">{rental.rentalName}</span>
                          <span className="font-bold text-[#00A8BC] tabular-nums">
                            {rental.totalQuantity}×
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>

        {/* 3. Customer Blocks (Alphabetical by Surname, Open before Completed) */}
        <section aria-labelledby="customer-handout-heading" className="space-y-3">
          <div className="flex items-center justify-between">
            <h3
              id="customer-handout-heading"
              className="text-xs font-bold uppercase tracking-wider text-[#505c5f]"
            >
              Kunden-Ausgabeliste ({visibleOrders.length}) · alphabetisch nach Nachname
            </h3>
          </div>

          {visibleOrders.length === 0 ? (
            <div className="rounded-none border border-dashed border-[#c8d3d5] p-10 text-center bg-white">
              <p className="text-xs font-bold uppercase tracking-wider text-[#505c5f]">
                Keine Reservierungen für diese Auswahl vorhanden.
              </p>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {visibleOrders.map((order) => {
                const isCompleted = order.status === "completed";
                const isReady = order.status === "ready";
                const hasAddress = Boolean(
                  order.street || order.houseNumber || order.zipCode || order.city
                );
                const isAddressOpen = Boolean(expandedAddresses[order.id]);
                const cash = calculateOrderCashBreakdown(order);
                const hasRentals = Boolean(order.rentalItems && order.rentalItems.length > 0);
                const resolvedISO = resolveOrderPickupISO(order);
                const isOrderOverdue =
                  !isCompleted && resolvedISO !== null && resolvedISO < todayISO;

                return (
                  <article
                    key={order.id}
                    aria-label={`Reservierung von ${order.customerName}`}
                    className={`flex flex-col justify-between rounded-none border p-5 shadow-xs transition-[opacity,border-color,background-color] duration-150 ${
                      isCompleted
                        ? "bg-[#f4f6f6] border-dashed border-[#c8d3d5] opacity-75"
                        : isOrderOverdue
                        ? "bg-white border-red-300 hover:border-red-400"
                        : "bg-white border-[#c8d3d5] hover:border-[#00A8BC]/60"
                    }`}
                  >
                    <div>
                      {/* Top Status & Quick Handout Checkbox Row */}
                      <div className="mb-3 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={isCompleted}
                              onChange={() => handleCheckboxToggle(order)}
                              aria-label={`Ausgabe für ${order.customerName} abgeschlossen`}
                              className="size-4.5 accent-[#0f4851] rounded-none cursor-pointer"
                            />
                            <span
                              className={`rounded-none px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest ${
                                isCompleted
                                  ? "bg-emerald-800 text-white"
                                  : isReady
                                  ? "bg-[#00A8BC] text-white"
                                  : "bg-[#0f4851] text-white"
                              }`}
                            >
                              {isCompleted
                                ? "ABGEHOLT"
                                : isReady
                                ? "ABHOLBEREIT"
                                : "OFFEN"}
                            </span>
                          </label>
                        </div>

                        <span
                          className="text-[11px] font-semibold text-[#505c5f] tabular-nums"
                          title={`Bestelleingang: ${formatOrderDateTime(order.createdAt, order.id)}`}
                        >
                          #{order.id.slice(0, 8).toUpperCase()}
                        </span>
                      </div>

                      {/* Customer Name & Type */}
                      <div className="mb-3">
                        <h4
                          className={`font-heading text-xl uppercase tracking-wide leading-tight ${
                            isCompleted ? "line-through text-[#505c5f]" : "text-[#0f4851]"
                          }`}
                        >
                          {order.customerName}
                        </h4>

                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-semibold text-[#505c5f]">
                          {order.customerType === "business" ? (
                            <span className="inline-flex items-center gap-1 text-[#0f4851]">
                              <Building className="size-3 text-[#00A8BC]" aria-hidden="true" />
                              {order.companyName
                                ? `Geschäftskunde · ${order.companyName}`
                                : "Geschäftskunde"}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1">
                              <User className="size-3 text-[#00A8BC]" aria-hidden="true" />
                              Privatkunde
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Pickup Date Banner (highlighted when in multi-day chips or overdue) */}
                      {order.pickupDate && (
                        <div
                          className={`mb-3 px-2.5 py-1.5 border flex items-center gap-2 text-xs font-bold tabular-nums ${
                            isOrderOverdue
                              ? "bg-red-50 border-red-300 text-[#93000a]"
                              : "bg-[#f9f9f9] border-[#c8d3d5] text-[#0f4851]"
                          }`}
                        >
                          <CalendarIcon
                            className={`size-3.5 shrink-0 ${
                              isOrderOverdue ? "text-[#ba1a1a]" : "text-[#00A8BC]"
                            }`}
                            aria-hidden="true"
                          />
                          <span>
                            {order.pickupDate}
                            {order.pickupTime ? ` (${order.pickupTime})` : ""}
                          </span>
                        </div>
                      )}

                      {/* Compact Contact Bar + Collapsible Address */}
                      <div className="mb-3 rounded-none bg-[#f9f9f9] px-3 py-2 text-xs text-[#505c5f] border border-[#c8d3d5] space-y-1.5">
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                          {order.customerPhone && (
                            <a
                              href={`tel:${order.customerPhone}`}
                              className="inline-flex items-center gap-1 text-[#0f4851] hover:text-[#00A8BC] hover:underline font-bold tabular-nums"
                            >
                              <Phone className="size-3.5 text-[#00A8BC] shrink-0" aria-hidden="true" />
                              <span>{order.customerPhone}</span>
                            </a>
                          )}

                          {order.customerEmail && (
                            <a
                              href={generateMailtoLink(order)}
                              className="inline-flex items-center gap-1 text-[#00A8BC] hover:underline font-semibold break-all"
                              title={order.customerEmail}
                            >
                              <Mail className="size-3.5 shrink-0" aria-hidden="true" />
                              <span>E-Mail senden</span>
                            </a>
                          )}
                        </div>

                        {hasAddress && (
                          <div className="pt-1 border-t border-[#e2e8e9]">
                            <button
                              type="button"
                              onClick={() => toggleAddress(order.id)}
                              aria-expanded={isAddressOpen}
                              className="w-full flex items-center justify-between text-[11px] font-semibold text-[#505c5f] hover:text-[#0f4851] cursor-pointer"
                            >
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="size-3 text-[#00A8BC] shrink-0" aria-hidden="true" />
                                <span>
                                  {order.city ? `Adresse (${order.city})` : "Adresse anzeigen"}
                                </span>
                              </span>
                              {isAddressOpen ? (
                                <ChevronUp className="size-3.5" aria-hidden="true" />
                              ) : (
                                <ChevronDown className="size-3.5" aria-hidden="true" />
                              )}
                            </button>

                            {isAddressOpen && (
                              <div className="mt-1.5 pl-4 text-xs text-[#1a1c1c] leading-snug">
                                {(order.street || order.houseNumber) && (
                                  <div>
                                    {order.street} {order.houseNumber}
                                  </div>
                                )}
                                {(order.zipCode || order.city) && (
                                  <div>
                                    {order.zipCode} {order.city}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Ordered Items List */}
                      <div className="mb-3 space-y-1.5">
                        <h5 className="text-[11px] font-bold uppercase tracking-wider text-[#0f4851]">
                          Artikel
                        </h5>
                        <ul className="text-xs text-[#1a1c1c] space-y-1">
                          {order.items.map((item, idx) => (
                            <li
                              key={idx}
                              className="flex justify-between gap-2 border-b border-[#eceff0] pb-1 last:border-0"
                            >
                              <span>
                                <strong className="tabular-nums">{item.quantity}×</strong>{" "}
                                {item.productName}{" "}
                                <span className="text-[10px] text-[#505c5f]">
                                  ({formatContainerType(item.variantType)})
                                </span>
                              </span>
                              <span className="font-semibold text-[#0f4851] tabular-nums shrink-0">
                                {formatPrice(item.unitPrice * item.quantity)}
                              </span>
                            </li>
                          ))}

                          {order.rentalItems &&
                            order.rentalItems.map((rental, rIdx) => {
                              const qty = rental.quantity || 1;
                              const totalRental = rental.rentalPriceCents * qty;
                              const totalDep = (rental.depositCents || 0) * qty;

                              return (
                                <li
                                  key={`rental-${rIdx}`}
                                  className="flex justify-between items-start gap-2 border border-[#00A8BC]/40 bg-[#f0f7f8] p-2"
                                >
                                  <div>
                                    <span className="font-bold text-[#0f4851] flex items-center gap-1">
                                      <Wrench
                                        className="size-3 text-[#00A8BC] shrink-0"
                                        aria-hidden="true"
                                      />
                                      <span className="tabular-nums">{qty}×</span> {rental.rentalName}
                                    </span>
                                    <span className="text-[10px] text-[#505c5f] block">
                                      {totalDep > 0
                                        ? `Mietgerät (zzgl. ${formatPrice(totalDep)} Kaution)`
                                        : "Mietgerät (ohne Kaution)"}
                                    </span>
                                  </div>
                                  <span className="font-bold text-[#0f4851] tabular-nums shrink-0">
                                    {formatPrice(totalRental)}
                                  </span>
                                </li>
                              );
                            })}
                        </ul>
                      </div>

                      {/* Cash Register Helper (Kassenhilfe) */}
                      <div className="bg-[#f9f9f9] border border-[#c8d3d5] p-2.5 text-xs space-y-1 tabular-nums">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-[#505c5f] mb-1">
                          Kassenhilfe (Zahlung vor Ort)
                        </div>
                        {order.items.length > 0 && (
                          <>
                            <div className="flex justify-between text-[#505c5f]">
                              <span>Warenwert:</span>
                              <span className="font-semibold text-[#1a1c1c]">
                                {formatPrice(cash.goodsCents)}
                              </span>
                            </div>
                            <div className="flex justify-between text-[#505c5f]">
                              <span>Pfand:</span>
                              <span className="font-semibold text-[#1a1c1c]">
                                {formatPrice(cash.bottleDepositCents)}
                              </span>
                            </div>
                          </>
                        )}
                        {hasRentals && (
                          <>
                            <div className="flex justify-between text-[#505c5f]">
                              <span>Miete:</span>
                              <span className="font-semibold text-[#1a1c1c]">
                                {formatPrice(cash.rentalFeeCents)}
                              </span>
                            </div>
                            <div className="flex justify-between text-[#505c5f]">
                              <span>Kaution:</span>
                              <span className="font-semibold text-[#1a1c1c]">
                                {formatPrice(cash.rentalDepositCents)}
                              </span>
                            </div>
                          </>
                        )}
                        <div className="flex justify-between items-center pt-1.5 mt-1 border-t border-[#c8d3d5] font-bold text-[#0f4851] text-sm">
                          <span>Gesamtbetrag:</span>
                          <span>{formatPrice(cash.totalCollectibleCents)}</span>
                        </div>
                      </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="mt-4 flex flex-col gap-2 border-t border-[#c8d3d5] pt-3">
                      {isCompleted ? (
                        <Button
                          type="button"
                          variant="outline"
                          className="w-full rounded-none border-[#c8d3d5] bg-white text-[#0f4851] hover:bg-[#eeeeee] font-bold uppercase tracking-wider text-xs h-8 gap-1.5 cursor-pointer"
                          onClick={() =>
                            onUpdateOrderStatus(order.id, "ready", {
                              previousStatus: "completed",
                              customerName: order.customerName,
                            })
                          }
                        >
                          <RotateCcw className="size-3.5" aria-hidden="true" />
                          <span>Wieder öffnen (Abholbereit)</span>
                        </Button>
                      ) : (
                        <>
                          {order.status === "pending" ? (
                            <Button
                              type="button"
                              className="w-full bg-[#00A8BC] hover:bg-[#0092a4] text-white rounded-none font-bold uppercase tracking-wider text-xs h-9 shadow-xs cursor-pointer"
                              onClick={() =>
                                onUpdateOrderStatus(order.id, "ready", {
                                  previousStatus: "pending",
                                  customerName: order.customerName,
                                })
                              }
                            >
                              Als Abholbereit markieren
                            </Button>
                          ) : (
                            <Button
                              type="button"
                              variant="outline"
                              className="w-full rounded-none border-[#c8d3d5] bg-white text-[#0f4851] hover:bg-[#eeeeee] font-bold uppercase tracking-wider text-xs h-9 cursor-pointer"
                              onClick={() =>
                                onUpdateOrderStatus(order.id, "pending", {
                                  previousStatus: "ready",
                                  customerName: order.customerName,
                                })
                              }
                            >
                              Zurück auf OFFEN setzen
                            </Button>
                          )}

                          <Button
                            type="button"
                            variant="outline"
                            className="w-full rounded-none border-[#0f4851] bg-[#0f4851] text-white hover:bg-[#174e56] font-bold uppercase tracking-wider text-xs h-9 gap-1.5 cursor-pointer"
                            onClick={() =>
                              onUpdateOrderStatus(order.id, "completed", {
                                previousStatus: order.status,
                                customerName: order.customerName,
                              })
                            }
                          >
                            <PackageCheck className="size-3.5" aria-hidden="true" />
                            <span>Als Abgeschlossen markieren</span>
                          </Button>
                        </>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* =====================================================================
          PRINT VIEW (A4 Black-and-White, No Images, Page Break Before Customers)
          ===================================================================== */}
      <div className="hidden print:block text-black bg-white">
        {/* Print Header */}
        <div className="border-b-2 border-black pb-3 mb-5 flex items-end justify-between">
          <div>
            <div className="text-[10pt] font-bold uppercase tracking-widest">
              Handwerksbrauerei Schütte · Pack- &amp; Ausgabeliste
            </div>
            <h1 className="text-[18pt] font-bold uppercase leading-tight mt-0.5">
              {viewHeading.title}
            </h1>
            <p className="text-[10pt] mt-0.5">{viewHeading.subtitle}</p>
          </div>
          <div className="text-right text-[9pt] tabular-nums">
            <div>Stand: {printTimestamp} Uhr</div>
            <div>
              Offen/Abholbereit: <strong>{stockSummary.activeOrderCount}</strong> · Abgeholt:{" "}
              <strong>{stockSummary.completedOrderCount}</strong>
            </div>
          </div>
        </div>

        {/* Print Part 1: Warehouse Summary (Lagersumme) */}
        <section className="mb-6">
          <h2 className="text-[12pt] font-bold uppercase tracking-wider border-b border-black pb-1 mb-3">
            1. Lagersumme zur Bereitstellung (ohne bereits abgeholte Bestellungen)
          </h2>

          {!hasStockItems ? (
            <p className="text-[10pt] italic py-2">
              Keine offenen Positionen zur Bereitstellung vorhanden.
            </p>
          ) : (
            <div className="space-y-4">
              {stockSummary.productRows.length > 0 && (
                <table className="w-full border-collapse border border-black text-[10pt]">
                  <thead>
                    <tr className="border-b border-black bg-gray-100">
                      <th className="border-r border-black py-1.5 px-2 w-8 text-center">OK</th>
                      <th className="border-r border-black py-1.5 px-2 text-left">Sorte</th>
                      <th className="border-r border-black py-1.5 px-2 text-left">Gebinde</th>
                      <th className="py-1.5 px-2 text-right">Menge / Kästen (6er)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stockSummary.productRows.map((row) => (
                      <tr key={row.key} className="border-b border-black">
                        <td className="border-r border-black py-1.5 px-2 text-center">
                          <span className="inline-block size-3.5 border border-black align-middle" />
                        </td>
                        <td className="border-r border-black py-1.5 px-2 font-bold">
                          {row.productName}
                        </td>
                        <td className="border-r border-black py-1.5 px-2">{row.variantLabel}</td>
                        <td className="py-1.5 px-2 text-right font-bold tabular-nums">
                          {row.formatted.combinedText}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              {stockSummary.rentalRows.length > 0 && (
                <table className="w-full border-collapse border border-black text-[10pt]">
                  <thead>
                    <tr className="border-b border-black bg-gray-100">
                      <th className="border-r border-black py-1.5 px-2 w-8 text-center">OK</th>
                      <th className="border-r border-black py-1.5 px-2 text-left">
                        Zubehör &amp; Verleih
                      </th>
                      <th className="py-1.5 px-2 text-right">Stückzahl</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stockSummary.rentalRows.map((rental) => (
                      <tr key={rental.rentalId} className="border-b border-black">
                        <td className="border-r border-black py-1.5 px-2 text-center">
                          <span className="inline-block size-3.5 border border-black align-middle" />
                        </td>
                        <td className="border-r border-black py-1.5 px-2 font-bold">
                          {rental.rentalName}
                        </td>
                        <td className="py-1.5 px-2 text-right font-bold tabular-nums">
                          {rental.totalQuantity}×
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}
        </section>

        {/* Print Part 2: Customer Handout List (starts on fresh page if stock summary had items) */}
        <section className={hasStockItems && visibleOrders.length > 0 ? "print-page-break" : ""}>
          <h2 className="text-[12pt] font-bold uppercase tracking-wider border-b-2 border-black pb-1 mb-3">
            2. Kunden-Ausgabeliste ({visibleOrders.length}) · alphabetisch nach Nachname
          </h2>

          <div className="space-y-3">
            {visibleOrders.map((order) => {
              const isCompleted = order.status === "completed";
              const cash = calculateOrderCashBreakdown(order);
              const hasRentals = Boolean(order.rentalItems && order.rentalItems.length > 0);

              return (
                <div
                  key={`print-${order.id}`}
                  className={`print-avoid-break border border-black p-3 text-[10pt] ${
                    isCompleted ? "opacity-60" : ""
                  }`}
                >
                  <div className="flex items-start justify-between gap-3 border-b border-gray-400 pb-2 mb-2">
                    <div className="flex items-start gap-2.5">
                      {/* Empty square box for pen checkoff (or checked if already completed) */}
                      <span className="inline-flex items-center justify-center size-4.5 border-2 border-black mt-0.5 shrink-0 font-bold text-[10pt] leading-none">
                        {isCompleted ? "✓" : ""}
                      </span>
                      <div>
                        <div className="font-bold text-[12pt] uppercase leading-tight">
                          {order.customerName}
                          {order.companyName ? ` (${order.companyName})` : ""}
                        </div>
                        <div className="text-[9pt] mt-0.5">
                          Tel.: <strong>{order.customerPhone || "–"}</strong>
                          {order.pickupDate ? ` · Termin: ${order.pickupDate}` : ""}
                          {isCompleted ? " · [BEREITS ABGEHOLT]" : ""}
                        </div>
                      </div>
                    </div>

                    <div className="text-right text-[9pt] tabular-nums shrink-0">
                      <div className="font-mono font-bold">#{order.id.slice(0, 8).toUpperCase()}</div>
                      <div>
                        {order.customerType === "business" ? "Geschäftskunde" : "Privatkunde"}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-12 gap-4 items-start">
                    <div className="col-span-7">
                      <ul className="space-y-0.5 text-[10pt]">
                        {order.items.map((item, idx) => (
                          <li key={idx}>
                            <strong className="tabular-nums">{item.quantity}×</strong>{" "}
                            {item.productName} ({formatContainerType(item.variantType)})
                          </li>
                        ))}
                        {order.rentalItems &&
                          order.rentalItems.map((r, rIdx) => (
                            <li key={`pr-${rIdx}`} className="font-semibold">
                              [MIETE] <strong className="tabular-nums">{r.quantity || 1}×</strong>{" "}
                              {r.rentalName}
                            </li>
                          ))}
                      </ul>
                    </div>

                    <div className="col-span-5 border-l border-gray-400 pl-3 text-[9pt] tabular-nums space-y-0.5">
                      {order.items.length > 0 && (
                        <>
                          <div className="flex justify-between">
                            <span>Warenwert:</span>
                            <span>{formatPrice(cash.goodsCents)}</span>
                          </div>
                          <div className="flex justify-between">
                            <span>Pfand:</span>
                            <span>{formatPrice(cash.bottleDepositCents)}</span>
                          </div>
                        </>
                      )}
                      {hasRentals && (
                        <>
                          <div className="flex justify-between">
                            <span>Miete:</span>
                            <span>{formatPrice(cash.rentalFeeCents)}</span>
                          </div>
                          <div className="flex justify-between">
                            <span>Kaution:</span>
                            <span>{formatPrice(cash.rentalDepositCents)}</span>
                          </div>
                        </>
                      )}
                      <div className="flex justify-between font-bold text-[10.5pt] border-t border-black pt-0.5 mt-0.5">
                        <span>Gesamt vor Ort:</span>
                        <span>{formatPrice(cash.totalCollectibleCents)}</span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
