"use client";

import React, { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { Header } from "@/components/layout/Header";
import { useCart } from "@/lib/cart/CartContext";
import type { StoreSettings } from "@/types";

const AuthModal = dynamic(
  () => import("@/components/auth/AuthModal").then((m) => m.AuthModal),
  { ssr: false }
);

const CartDrawer = dynamic(
  () => import("@/components/cart/CartDrawer").then((m) => m.CartDrawer),
  { ssr: false }
);

const OrdersDrawer = dynamic(
  () => import("@/components/orders/OrdersDrawer").then((m) => m.OrdersDrawer),
  { ssr: false }
);

interface NavigationAndModalsProps {
  initialStoreSettings?: StoreSettings;
}

export function NavigationAndModals({ initialStoreSettings }: NavigationAndModalsProps) {
  const [authOpen, setAuthOpen] = useState(false);
  const [authMounted, setAuthMounted] = useState(false);
  const { isOpen: cartOpen, setIsOpen: setCartOpen } = useCart();
  const [cartMounted, setCartMounted] = useState(false);
  const [ordersOpen, setOrdersOpen] = useState(false);
  const [ordersMounted, setOrdersMounted] = useState(false);

  useEffect(() => {
    if (cartOpen) {
      setCartMounted(true);
    }
  }, [cartOpen]);

  return (
    <>
      <Header
        onOpenAuth={() => {
          setAuthMounted(true);
          setAuthOpen(true);
        }}
        onOpenCart={() => {
          setCartMounted(true);
          setCartOpen(true);
        }}
        onOpenOrders={() => {
          setOrdersMounted(true);
          setOrdersOpen(true);
        }}
      />
      {(authOpen || authMounted) && (
        <AuthModal open={authOpen} onOpenChange={setAuthOpen} />
      )}
      {(cartOpen || cartMounted) && (
        <CartDrawer
          open={cartOpen}
          onOpenChange={setCartOpen}
          onOpenOrders={() => {
            setOrdersMounted(true);
            setOrdersOpen(true);
          }}
          initialStoreSettings={initialStoreSettings}
        />
      )}
      {(ordersOpen || ordersMounted) && (
        <OrdersDrawer open={ordersOpen} onOpenChange={setOrdersOpen} />
      )}
    </>
  );
}
