import React from "react";
import { Footer } from "@/components/layout/Footer";
import { ProductGrid } from "@/components/catalog/ProductGrid";
import { RentalSection } from "@/components/catalog/RentalSection";
import { BenefitsBar } from "@/components/store/BenefitsBar";
import { StoreStatusCard } from "@/components/store/StoreStatusCard";
import { NavigationAndModals } from "@/components/layout/NavigationAndModals";
import { getCachedHomeCatalog } from "@/lib/firebase/catalogServer";

export const revalidate = 60;

export default async function Home() {
  const { products, rentals, storeSettings, hasError } = await getCachedHomeCatalog();

  return (
    <div className="min-h-screen flex flex-col bg-background selection:bg-amber-100 selection:text-amber-900">
      {/* Header Navigation & Drawers */}
      <NavigationAndModals initialStoreSettings={storeSettings} />

      {/* Main Content Area */}
      <main className="flex-1 container mx-auto px-4 py-8 max-w-6xl space-y-8">
        {/* Store Status Banner rendered immediately from SSR/ISR */}
        <StoreStatusCard initialSettings={storeSettings} />

        {/* Static Benefits Bar */}
        <BenefitsBar />

        {/* Product Catalog Grid */}
        <div className="space-y-4 pt-2">
          <div className="border-b border-border pb-2">
            <h3 className="font-heading text-3xl uppercase tracking-wider text-primary">
              Unser Sortiment
            </h3>
            <p className="text-xs text-muted-foreground">
              Wählen Sie Ihre Sorte und das gewünschte Gebinde aus.
            </p>
          </div>
          <ProductGrid initialProducts={products} fallbackToClientFetch={hasError} />
          <RentalSection initialRentals={rentals} fallbackToClientFetch={hasError} />
        </div>
      </main>

      {/* Footer */}
      <Footer />
    </div>
  );
}
