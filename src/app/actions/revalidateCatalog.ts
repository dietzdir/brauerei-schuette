"use server";

import { revalidatePath, updateTag } from "next/cache";
import { cookies } from "next/headers";
import { adminAuth } from "@/lib/firebase/admin";

/**
 * Invalidates the cached home catalog data and revalidates the homepage.
 * Only callable by authenticated administrators.
 */
export async function revalidateCatalog(): Promise<{ success: boolean; error?: string }> {
  try {
    const cookieStore = await cookies();
    const sessionCookie = cookieStore.get("session")?.value;

    if (!sessionCookie) {
      return { success: false, error: "Keine gültige Sitzung gefunden." };
    }

    let decodedClaims;
    try {
      decodedClaims = await adminAuth.verifySessionCookie(sessionCookie, true);
    } catch {
      try {
        decodedClaims = await adminAuth.verifyIdToken(sessionCookie, true);
      } catch {
        return { success: false, error: "Ungültige Sitzung." };
      }
    }

    if (!decodedClaims.admin) {
      return { success: false, error: "Nur Administratoren dürfen den Katalog-Cache aktualisieren." };
    }

    updateTag("catalog");
    revalidatePath("/");

    return { success: true };
  } catch (error) {
    console.error("Unexpected error revalidating catalog:", error);
    return { success: false, error: "Fehler beim Aktualisieren des Katalog-Caches." };
  }
}
