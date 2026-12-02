"use client";

import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { collection, onSnapshot, doc, updateDoc } from "firebase/firestore";
import { db } from "@/lib/firebase/config";
import { Order } from "@/types";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth/AuthContext";
import { useRouter } from "next/navigation";
import { formatContainerType, formatPrice, getOrderTimestamp } from "@/lib/utils";
import {
  Package,
  Users,
  Beer,
  Clock,
  BarChart3,
  LogOut,
} from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { PickupDayOrdersView } from "@/components/admin/PickupDayOrdersView";

const CatalogManager = dynamic(
  () => import("@/components/admin/CatalogManager").then((mod) => mod.CatalogManager),
  {
    loading: () => (
      <div className="rounded-none border border-dashed border-[#c8d3d5] p-12 text-center bg-white">
        <p className="text-xs font-bold uppercase tracking-wider text-[#505c5f]">Lade Katalog-Manager…</p>
      </div>
    ),
  }
);

const OpeningHoursManager = dynamic(
  () => import("@/components/admin/OpeningHoursManager").then((mod) => mod.OpeningHoursManager),
  {
    loading: () => (
      <div className="rounded-none border border-dashed border-[#c8d3d5] p-12 text-center bg-white">
        <p className="text-xs font-bold uppercase tracking-wider text-[#505c5f]">Lade Öffnungszeiten-Manager…</p>
      </div>
    ),
  }
);

const CustomerManager = dynamic(
  () => import("@/components/admin/CustomerManager").then((mod) => mod.CustomerManager),
  {
    loading: () => (
      <div className="rounded-none border border-dashed border-[#c8d3d5] p-12 text-center bg-white">
        <p className="text-xs font-bold uppercase tracking-wider text-[#505c5f]">Lade Kundenverwaltung…</p>
      </div>
    ),
  }
);

const StatisticsManager = dynamic(
  () => import("@/components/admin/StatisticsManager").then((mod) => mod.StatisticsManager),
  {
    loading: () => (
      <div className="rounded-none border border-dashed border-[#c8d3d5] p-12 text-center bg-white">
        <p className="text-xs font-bold uppercase tracking-wider text-[#505c5f]">Lade Statistiken…</p>
      </div>
    ),
  }
);

const CompletedOrdersList = dynamic(
  () => import("@/components/admin/CompletedOrdersList").then((mod) => mod.CompletedOrdersList),
  {
    loading: () => (
      <div className="rounded-none border border-dashed border-[#c8d3d5] p-12 text-center bg-white">
        <p className="text-xs font-bold uppercase tracking-wider text-[#505c5f]">Lade abgeschlossene Bestellungen…</p>
      </div>
    ),
  }
);

export default function AdminDashboardPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<string>("orders");
  const { logout } = useAuth();
  const router = useRouter();

  useEffect(() => {
    const unsubscribe = onSnapshot(
      collection(db, "orders"),
      (snapshot) => {
        const ordersData: Order[] = [];
        snapshot.forEach((docSnap) => {
          ordersData.push({ id: docSnap.id, ...docSnap.data() } as Order);
        });
        ordersData.sort(
          (a, b) => getOrderTimestamp(b.createdAt, b.id) - getOrderTimestamp(a.createdAt, a.id)
        );
        setOrders(ordersData);
        setLoading(false);
      },
      (error) => {
        console.error("Error subscribing to orders:", error);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, []);

  const openOrdersCount = useMemo(
    () => orders.filter((o) => o.status === "pending" || o.status === "ready").length,
    [orders]
  );

  const updateOrderStatus = async (
    orderId: string,
    newStatus: "pending" | "ready" | "completed",
    options?: { previousStatus?: "pending" | "ready" | "completed"; customerName?: string }
  ) => {
    const fallbackPreviousStatus =
      options?.previousStatus ?? orders.find((o) => o.id === orderId)?.status ?? "pending";

    // Optimistic UI update for instant tactile feedback at the counter
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, status: newStatus } : o))
    );

    try {
      const orderRef = doc(db, "orders", orderId);
      await updateDoc(orderRef, { status: newStatus });
      const statusLabel =
        newStatus === "ready"
          ? "Abholbereit"
          : newStatus === "completed"
          ? "Abgeschlossen"
          : "Offen";

      const prevStatus = options?.previousStatus;
      if (newStatus === "completed" && prevStatus && prevStatus !== "completed") {
        toast.success(
          options?.customerName
            ? `Ausgabe an „${options.customerName}“ abgeschlossen.`
            : `Bestellstatus auf „${statusLabel}“ geändert.`,
          {
            duration: 6000,
            action: {
              label: "Rückgängig",
              onClick: () => {
                setOrders((prev) =>
                  prev.map((o) => (o.id === orderId ? { ...o, status: prevStatus } : o))
                );
                void updateDoc(orderRef, { status: prevStatus })
                  .then(() => {
                    toast.info("Statusänderung rückgängig gemacht.");
                  })
                  .catch((undoErr) => {
                    console.error("Error undoing order status:", undoErr);
                    setOrders((prev) =>
                      prev.map((o) => (o.id === orderId ? { ...o, status: "completed" } : o))
                    );
                    toast.error("Rückgängig fehlgeschlagen.");
                  });
              },
            },
          }
        );
      } else {
        toast.success(`Bestellstatus auf „${statusLabel}“ geändert.`);
      }
    } catch (error) {
      console.error("Error updating order status:", error);
      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, status: fallbackPreviousStatus } : o))
      );
      toast.error("Fehler beim Aktualisieren des Status.");
    }
  };

  const handleLogout = async () => {
    await logout();
    router.push("/");
  };

  const generateMailtoLink = (order: Order) => {
    const subject = encodeURIComponent(
      `Ihre Reservierung #${order.id.slice(0, 8).toUpperCase()} bei Brauerei Schütte`
    );
    const dateStr = new Date(getOrderTimestamp(order.createdAt, order.id)).toLocaleString(
      "de-DE",
      {
        dateStyle: "medium",
        timeStyle: "short",
      }
    );

    let body = `Hallo ${order.customerName},\n\n`;
    body += `vielen Dank für Ihre Reservierung vom ${dateStr} Uhr.\n\n`;
    if (order.pickupDate) {
      body += `Gewünschter Abholtermin: ${order.pickupDate}${
        order.pickupTime ? ` (${order.pickupTime})` : ""
      }\n\n`;
    }
    body += `Ihre bestellten Artikel:\n`;
    order.items.forEach((item) => {
      body += `- ${item.quantity}x ${item.productName} (${formatContainerType(
        item.variantType
      )})\n`;
    });
    if (order.rentalItems && order.rentalItems.length > 0) {
      body += `\nGemietetes Zubehör:\n`;
      order.rentalItems.forEach((r) => {
        const qty = r.quantity || 1;
        const totalRental = r.rentalPriceCents * qty;
        const totalDep = (r.depositCents || 0) * qty;
        body += `- ${qty}x ${r.rentalName} (${formatPrice(totalRental)}${
          totalDep > 0 ? `, zzgl. ${formatPrice(totalDep)} Kaution` : ""
        })\n`;
      });
    }
    body += `\nWir freuen uns auf Ihren Besuch!\n\n`;
    body += `Viele Grüße\nIhr Team der Brauerei Schütte`;

    return `mailto:${order.customerEmail}?subject=${subject}&body=${encodeURIComponent(body)}`;
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f9f9f9]">
        <p className="font-heading uppercase tracking-wider text-lg text-[#0f4851]">
          Lade Bestellungen…
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f9f9f9] text-[#1a1c1c] print:min-h-0 print:bg-white print:text-black">
      <div className="container mx-auto p-4 py-8 md:p-8 max-w-7xl print:p-0 print:max-w-none">
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-[#c8d3d5] pb-6 print:hidden">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-none bg-[#0f4851]/10 text-[#0f4851] text-xs font-bold uppercase tracking-widest mb-1">
              Handwerksbrauerei Schütte
            </div>
            <h1 className="font-heading text-3xl sm:text-4xl uppercase tracking-wide text-[#0f4851]">
              Admin Dashboard
            </h1>
            <p className="text-xs uppercase tracking-wider font-semibold text-[#505c5f]">
              Verwalte Bestellungen, Packlisten, Kunden, Statistiken, deinen Produkt-Katalog und Sonderöffnungszeiten.
            </p>
          </div>
          <Button
            variant="outline"
            className="rounded-none border-[#c8d3d5] bg-white text-xs font-bold uppercase tracking-wider text-[#0f4851] hover:bg-[#eeeeee] flex items-center gap-1.5 focus-visible:ring-2 focus-visible:ring-[#00A8BC] focus-visible:outline-none"
            onClick={handleLogout}
          >
            <LogOut className="size-3.5" aria-hidden="true" />
            <span>Abmelden</span>
          </Button>
        </div>

        <Tabs value={activeTab} onValueChange={(val) => setActiveTab(val)} className="w-full">
          {/* Mobile: High-contrast, tactile section picker with instant wayfinding */}
          <div className="mb-6 block sm:hidden print:hidden">
            <label
              htmlFor="admin-mobile-tab-select"
              className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-[#505c5f]"
            >
              Bereich auswählen
            </label>
            <Select
              value={activeTab}
              onValueChange={(val) => {
                if (val) setActiveTab(val);
              }}
            >
              <SelectTrigger
                id="admin-mobile-tab-select"
                className="w-full h-11 bg-white rounded-none border-[#c8d3d5] text-[#0f4851] font-bold text-xs uppercase tracking-wider px-3.5 focus-visible:ring-2 focus-visible:ring-[#00A8BC]"
              >
                <SelectValue placeholder="Bereich wählen">
                  {activeTab === "orders" && (
                    <span className="flex items-center gap-2">
                      <Package className="size-4 text-[#00A8BC] shrink-0" aria-hidden="true" />
                      <span>Bestellungen ({openOrdersCount})</span>
                    </span>
                  )}
                  {activeTab === "customers" && (
                    <span className="flex items-center gap-2">
                      <Users className="size-4 text-[#00A8BC] shrink-0" aria-hidden="true" />
                      <span>Kunden</span>
                    </span>
                  )}
                  {activeTab === "catalog" && (
                    <span className="flex items-center gap-2">
                      <Beer className="size-4 text-[#00A8BC] shrink-0" aria-hidden="true" />
                      <span>Katalog</span>
                    </span>
                  )}
                  {activeTab === "hours" && (
                    <span className="flex items-center gap-2">
                      <Clock className="size-4 text-[#00A8BC] shrink-0" aria-hidden="true" />
                      <span>Öffnungszeiten</span>
                    </span>
                  )}
                  {activeTab === "statistics" && (
                    <span className="flex items-center gap-2">
                      <BarChart3 className="size-4 text-[#00A8BC] shrink-0" aria-hidden="true" />
                      <span>Statistik</span>
                    </span>
                  )}
                </SelectValue>
              </SelectTrigger>
              <SelectContent className="rounded-none border-[#c8d3d5] bg-white">
                <SelectItem
                  value="orders"
                  label="Bestellungen"
                  className="rounded-none text-xs font-bold uppercase tracking-wider py-2.5"
                >
                  <Package className="size-4 text-[#00A8BC] shrink-0" aria-hidden="true" />
                  <span>Bestellungen ({openOrdersCount})</span>
                </SelectItem>
                <SelectItem
                  value="customers"
                  label="Kunden"
                  className="rounded-none text-xs font-bold uppercase tracking-wider py-2.5"
                >
                  <Users className="size-4 text-[#00A8BC] shrink-0" aria-hidden="true" />
                  <span>Kunden</span>
                </SelectItem>
                <SelectItem
                  value="catalog"
                  label="Katalog"
                  className="rounded-none text-xs font-bold uppercase tracking-wider py-2.5"
                >
                  <Beer className="size-4 text-[#00A8BC] shrink-0" aria-hidden="true" />
                  <span>Katalog</span>
                </SelectItem>
                <SelectItem
                  value="hours"
                  label="Öffnungszeiten"
                  className="rounded-none text-xs font-bold uppercase tracking-wider py-2.5"
                >
                  <Clock className="size-4 text-[#00A8BC] shrink-0" aria-hidden="true" />
                  <span>Öffnungszeiten</span>
                </SelectItem>
                <SelectItem
                  value="statistics"
                  label="Statistik"
                  className="rounded-none text-xs font-bold uppercase tracking-wider py-2.5"
                >
                  <BarChart3 className="size-4 text-[#00A8BC] shrink-0" aria-hidden="true" />
                  <span>Statistik</span>
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Desktop: Structured, full-width 5-column tab bar with Lucide icons */}
          <TabsList className="hidden sm:grid sm:grid-cols-5 mb-6 w-full max-w-4xl bg-[#eeeeee] border border-[#c8d3d5] rounded-none p-1 h-auto min-h-10 print:hidden">
            <TabsTrigger
              value="orders"
              className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-none font-bold uppercase tracking-wider text-xs data-[state=active]:bg-[#0f4851] data-[state=active]:text-white transition-colors focus-visible:ring-2 focus-visible:ring-[#00A8BC] focus-visible:outline-none"
            >
              <Package className="size-3.5 shrink-0" aria-hidden="true" />
              <span>Bestellungen {openOrdersCount > 0 ? `(${openOrdersCount})` : ""}</span>
            </TabsTrigger>
            <TabsTrigger
              value="customers"
              className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-none font-bold uppercase tracking-wider text-xs data-[state=active]:bg-[#0f4851] data-[state=active]:text-white transition-colors focus-visible:ring-2 focus-visible:ring-[#00A8BC] focus-visible:outline-none"
            >
              <Users className="size-3.5 shrink-0" aria-hidden="true" />
              <span>Kunden</span>
            </TabsTrigger>
            <TabsTrigger
              value="catalog"
              className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-none font-bold uppercase tracking-wider text-xs data-[state=active]:bg-[#0f4851] data-[state=active]:text-white transition-colors focus-visible:ring-2 focus-visible:ring-[#00A8BC] focus-visible:outline-none"
            >
              <Beer className="size-3.5 shrink-0" aria-hidden="true" />
              <span>Katalog</span>
            </TabsTrigger>
            <TabsTrigger
              value="hours"
              className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-none font-bold uppercase tracking-wider text-xs data-[state=active]:bg-[#0f4851] data-[state=active]:text-white transition-colors focus-visible:ring-2 focus-visible:ring-[#00A8BC] focus-visible:outline-none"
            >
              <Clock className="size-3.5 shrink-0" aria-hidden="true" />
              <span>Öffnungszeiten</span>
            </TabsTrigger>
            <TabsTrigger
              value="statistics"
              className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-none font-bold uppercase tracking-wider text-xs data-[state=active]:bg-[#0f4851] data-[state=active]:text-white transition-colors focus-visible:ring-2 focus-visible:ring-[#00A8BC] focus-visible:outline-none"
            >
              <BarChart3 className="size-3.5 shrink-0" aria-hidden="true" />
              <span>Statistik</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="orders" className="space-y-6">
            <PickupDayOrdersView
              orders={orders}
              onUpdateOrderStatus={updateOrderStatus}
              generateMailtoLink={generateMailtoLink}
            />
            <div className="print:hidden">
              <CompletedOrdersList />
            </div>
          </TabsContent>

          <TabsContent value="customers" className="print:hidden">
            <CustomerManager />
          </TabsContent>

          <TabsContent value="catalog" className="print:hidden">
            <CatalogManager />
          </TabsContent>

          <TabsContent value="hours" className="print:hidden">
            <OpeningHoursManager />
          </TabsContent>

          <TabsContent value="statistics" className="print:hidden">
            <StatisticsManager />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
