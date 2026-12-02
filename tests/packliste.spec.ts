import { test, expect } from "@playwright/test";
import { initializeApp, cert, getApps } from "firebase-admin/app";
import { getFirestore, Timestamp } from "firebase-admin/firestore";
import { getAuth } from "firebase-admin/auth";
import fs from "fs";
import path from "path";

const serviceAccountPath = path.join(process.cwd(), "serviceAccountKey.json");
const serviceAccount = JSON.parse(fs.readFileSync(serviceAccountPath, "utf8"));

const adminApp =
  getApps().length > 0
    ? getApps()[0]
    : initializeApp({
        credential: cert(serviceAccount),
        projectId: "brauerei-schuette",
      });

const adminDb = getFirestore(adminApp);
const adminAuth = getAuth(adminApp);

const TEST_ADMIN_EMAIL = "packliste.admin.test@example.com";
const TEST_ADMIN_PASSWORD = "TestAdminPassword123!";

let testAdminUid: string | null = null;
const seededOrderIds: string[] = [];

test.describe("Admin Pickup-Day View & Printable Pick List (Packliste)", () => {
  test.beforeAll(async () => {
    // Ensure clean slate for test admin user
    try {
      const existing = await adminAuth.getUserByEmail(TEST_ADMIN_EMAIL);
      await adminAuth.deleteUser(existing.uid);
    } catch {
      // User does not exist yet
    }

    const createdAdmin = await adminAuth.createUser({
      email: TEST_ADMIN_EMAIL,
      password: TEST_ADMIN_PASSWORD,
      displayName: "Packliste Testkunde Admin",
      emailVerified: true,
    });
    testAdminUid = createdAdmin.uid;
    await adminAuth.setCustomUserClaims(createdAdmin.uid, { admin: true });
  });

  test.afterAll(async () => {
    for (const id of seededOrderIds) {
      try {
        await adminDb.collection("orders").doc(id).delete();
      } catch {}
    }

    // Also clean any orders created via storefront checkout during this test
    const snap = await adminDb
      .collection("orders")
      .where("customerEmail", "==", "anna.zimmermann.test@example.com")
      .get();
    for (const docSnap of snap.docs) {
      await docSnap.ref.delete();
    }

    if (testAdminUid) {
      try {
        await adminAuth.deleteUser(testAdminUid);
      } catch {}
      try {
        await adminDb.collection("users").doc(testAdminUid).delete();
      } catch {}
    }
  });

  test("groups reservations by pickup day, calculates 6-crate remainders, sorts alphabetically, checks off with undo, and renders A4 print layout", async ({
    page,
  }) => {
    test.setTimeout(90000);

    // 1. Place a real storefront guest reservation (15x 0.75l Börde Pils + 1x Zapfanlage)
    await page.goto("http://localhost:3000");
    await expect(page.getByText("Börde Pils").first()).toBeVisible({ timeout: 30000 });

    const boerdePilsCard = page.locator("[data-slot='card']", { hasText: "Börde Pils" });
    await expect(boerdePilsCard).toBeVisible();

    const variantSelect = boerdePilsCard.getByRole("combobox");
    if (await variantSelect.isVisible()) {
      await variantSelect.click();
      await page.getByRole("option", { name: "0,75 Liter Flasche" }).click();
    }

    // Select 12er preset + 3 single steps = 15 bottles
    await boerdePilsCard.getByRole("button", { name: /12 Stück \(12er\)/i }).click();
    const plusBtn = boerdePilsCard.getByRole("button", { name: /Menge für .* erhöhen/i });
    await plusBtn.click();
    await plusBtn.click();
    await plusBtn.click();

    await boerdePilsCard.getByRole("button", { name: /Warenkorb/i }).last().click();

    const cartDialog = page.getByRole("dialog");
    await expect(cartDialog).toBeVisible({ timeout: 5000 });

    // Close cart briefly to also add 1x Zapfanlage so rental + Kaution breakdown is tested
    await page.keyboard.press("Escape");
    const zapfanlageCard = page.locator("[data-slot='card']", { hasText: "Zapfanlage" });
    if (await zapfanlageCard.isVisible()) {
      await zapfanlageCard.getByRole("button", { name: /In den Warenkorb/i }).click();
      await expect(cartDialog).toBeVisible({ timeout: 5000 });
    } else {
      await page.getByRole("button", { name: /Warenkorb/i }).first().click();
    }

    await page.getByRole("button", { name: "Zur Reservierung", exact: true }).click();
    await page
      .getByRole("button", { name: /Als Gast reservieren|Als Gast bestellen/i })
      .click();

    await page.locator("#checkout-name").fill("Anna Testkunde Zimmermann");
    await page.locator("#checkout-email").fill("anna.zimmermann.test@example.com");
    await page.locator("#checkout-phone").fill("0170 55511122");

    // Select business customer type to also populate and verify collapsible address & company badge
    await page.locator("#checkout-customer-type").click();
    await page.getByRole("option", { name: /Geschäftskunde|Gastronomie|Firma/i }).click();
    await page.locator("#checkout-company").fill("Gasthof Testkunde");
    await page.locator("#checkout-street").fill("Musterweg");
    await page.locator("#checkout-hnr").fill("5");
    await page.locator("#checkout-zip").fill("39343");
    await page.locator("#checkout-city").fill("Rottmersleben");

    await page
      .getByRole("button", { name: /Unverbindlich reservieren|Unverbindlich vorbestellen/i })
      .click();

    await expect(page.getByText(/Reservierung erfolgreich!/i)).toBeVisible({ timeout: 30000 });

    // 2. Verify Firestore stored canonical `pickupDateISO` ("YYYY-MM-DD") on Anna's order
    const annaSnap = await adminDb
      .collection("orders")
      .where("customerEmail", "==", "anna.zimmermann.test@example.com")
      .get();
    expect(annaSnap.empty).toBe(false);
    const annaOrder = annaSnap.docs[0].data();
    expect(annaOrder.pickupDateISO).toMatch(/^\d{4}-\d{2}-\d{2}$/);

    const targetISO: string = annaOrder.pickupDateISO;
    const targetPickupDisplay: string = annaOrder.pickupDate;
    const targetPickupTime: string = annaOrder.pickupTime || "14:00 – 19:00 Uhr";

    // 3. Seed a second order on the SAME pickup day ("Bernd Testkunde Albrecht", 6x 0.75l Börde Pils)
    //    and an OVERDUE order on a past pickup day ("Claudia Testkunde Becker")
    const berndId = `ord_test_albrecht_${Date.now().toString(36)}`;
    seededOrderIds.push(berndId);
    await adminDb.collection("orders").doc(berndId).set({
      id: berndId,
      userId: "test-uid-albrecht",
      customerName: "Bernd Testkunde Albrecht",
      customerEmail: "bernd.albrecht.test@example.com",
      customerPhone: "0171 22233344",
      customerType: "private",
      pickupDate: targetPickupDisplay,
      pickupDateISO: targetISO,
      pickupTime: targetPickupTime,
      status: "pending",
      createdAt: Timestamp.now(),
      items: [
        {
          productId: "b-rde-pils",
          productName: "Börde Pils",
          variantType: "0.75l bottle",
          quantity: 6,
          unitPrice: 400,
          depositPrice: 100,
        },
      ],
      itemsTotalCents: 2400,
      depositTotalCents: 600,
      grandTotalCents: 3000,
    });

    const overdueId = `ord_test_overdue_${Date.now().toString(36)}`;
    seededOrderIds.push(overdueId);
    await adminDb.collection("orders").doc(overdueId).set({
      id: overdueId,
      userId: "test-uid-overdue",
      customerName: "Claudia Testkunde Becker",
      customerEmail: "claudia.becker.test@example.com",
      customerPhone: "0172 99988877",
      customerType: "private",
      pickupDate: "Freitag, 10.01.2025",
      pickupDateISO: "2025-01-10",
      pickupTime: "14:00 – 19:00 Uhr",
      status: "pending",
      createdAt: Timestamp.now(),
      items: [
        {
          productId: "b-rde-hell",
          productName: "Börde Hell",
          variantType: "0.75l bottle",
          quantity: 6,
          unitPrice: 400,
          depositPrice: 100,
        },
      ],
      itemsTotalCents: 2400,
      depositTotalCents: 600,
      grandTotalCents: 3000,
    });

    // 4. Sign in to /admin via /login
    await page.goto("http://localhost:3000/login");
    await page.getByLabel(/E-Mail/i).fill(TEST_ADMIN_EMAIL);
    await page.getByLabel(/Passwort/i).fill(TEST_ADMIN_PASSWORD);
    await page.getByRole("button", { name: "Anmelden", exact: true }).click();

    await expect(page.getByRole("heading", { name: "Admin Dashboard" })).toBeVisible({
      timeout: 30000,
    });

    // 5. Verify Day Filter Chips: Overdue chip on the left, next pickup day selected with (2), Alle offenen (3)
    const chipGroup = page.getByRole("group", { name: "Abholtage filtern" });
    await expect(chipGroup).toBeVisible();
    await expect(chipGroup.getByRole("button", { name: /Überfällig \(1\)/i })).toBeVisible();
    await expect(chipGroup.getByRole("button", { name: /Alle offenen \(3\)/i })).toBeVisible();

    // 6. Verify Lagersumme: 15 + 6 = 21 bottles => "21 Flaschen = 3 Kästen (6er) + 3 einzeln", and NO € prices
    const stockSection = page.getByRole("region", { name: /Packliste/i });
    await expect(stockSection).toContainText("21 Flaschen =");
    await expect(stockSection).toContainText("3 Kästen (6er) + 3 einzeln");
    await expect(stockSection).not.toContainText("€");

    // 7. Verify alphabetical surname sorting: Albrecht BEFORE Zimmermann
    const customerArticles = page.getByRole("article");
    await expect(customerArticles).toHaveCount(2);
    await expect(customerArticles.nth(0)).toHaveAccessibleName(
      "Reservierung von Bernd Testkunde Albrecht"
    );
    await expect(customerArticles.nth(1)).toHaveAccessibleName(
      "Reservierung von Anna Testkunde Zimmermann"
    );

    // 8. Verify compact collapsible address & Kassenhilfe on Anna's card
    const annaCard = page.getByRole("article", {
      name: "Reservierung von Anna Testkunde Zimmermann",
    });
    await expect(annaCard).toContainText("Warenwert:");
    await expect(annaCard).toContainText("Pfand:");
    await expect(annaCard).toContainText("Gesamtbetrag:");

    const addressBtn = annaCard.getByRole("button", { name: /Adresse \(Rottmersleben\)/i });
    await expect(addressBtn).toHaveAttribute("aria-expanded", "false");
    await addressBtn.click();
    await expect(addressBtn).toHaveAttribute("aria-expanded", "true");
    await expect(annaCard).toContainText("Musterweg 5");

    // 9. Check off Bernd's handout -> status becomes ABGEHOLT, moves after Anna, Lagersumme drops to 15 = 2 Kästen (6er) + 3 einzeln
    const berndCheckbox = page.getByRole("checkbox", {
      name: /Ausgabe für Bernd Testkunde Albrecht abgeschlossen/i,
    });
    await berndCheckbox.check();

    await expect(
      page.getByRole("article", { name: "Reservierung von Bernd Testkunde Albrecht" })
    ).toContainText("ABGEHOLT");
    await expect(stockSection).toContainText("15 Flaschen =");
    await expect(stockSection).toContainText("2 Kästen (6er) + 3 einzeln");

    // Open Anna should now be first, completed Bernd second
    await expect(customerArticles.nth(0)).toHaveAccessibleName(
      "Reservierung von Anna Testkunde Zimmermann"
    );
    await expect(customerArticles.nth(1)).toHaveAccessibleName(
      "Reservierung von Bernd Testkunde Albrecht"
    );

    // 10. Click "Rückgängig" in Sonner toast -> Bernd returns to OFFEN and Lagersumme returns to 21 Flaschen
    const undoBtn = page.getByRole("button", { name: "Rückgängig" });
    await expect(undoBtn).toBeVisible({ timeout: 5000 });
    await undoBtn.click();

    await expect(stockSection).toContainText("21 Flaschen =");
    await expect(stockSection).toContainText("3 Kästen (6er) + 3 einzeln");

    // 11. Click Overdue chip -> verify Claudia is displayed
    await chipGroup.getByRole("button", { name: /Überfällig \(1\)/i }).click();
    await expect(
      page.getByRole("article", { name: "Reservierung von Claudia Testkunde Becker" })
    ).toBeVisible();

    // 12. Switch back to pickup day chip and verify A4 Print View via media emulation
    const dayChipButtons = chipGroup.getByRole("button");
    await dayChipButtons.nth(1).click();
    await page.emulateMedia({ media: "print" });

    await expect(
      page.getByText(/Handwerksbrauerei Schütte · Pack- & Ausgabeliste/i)
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: /1\. Lagersumme zur Bereitstellung/i })
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: /2\. Kunden-Ausgabeliste/i })
    ).toBeVisible();
    await expect(chipGroup).toBeHidden();

    await page.emulateMedia({ media: "screen" });
  });
});
