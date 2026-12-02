import { readFileSync, existsSync } from "fs";
import path from "path";
import { randomUUID } from "crypto";
import sharp from "sharp";
import { initializeApp, cert, getApps } from "firebase-admin/app";
import { getFirestore, FieldValue } from "firebase-admin/firestore";
import { getStorage } from "firebase-admin/storage";

const ARTIFACT_DIR =
  "C:/Users/dirk.dietz/.gemini/antigravity/brain/b995aedf-ea6c-46bb-b3e2-09b6cff3a340";
const STORAGE_BUCKET = "brauerei-schuette.firebasestorage.app";

const serviceAccountPath = path.join(process.cwd(), "serviceAccountKey.json");
if (!existsSync(serviceAccountPath)) {
  console.error("serviceAccountKey.json not found in project root.");
  process.exit(1);
}

const serviceAccount = JSON.parse(readFileSync(serviceAccountPath, "utf8"));
if (getApps().length === 0) {
  initializeApp({
    credential: cert(serviceAccount),
    storageBucket: STORAGE_BUCKET,
  });
}

const db = getFirestore();
const bucket = getStorage().bucket(STORAGE_BUCKET);

const NEW_BEERS = [
  {
    id: "b-rde-schwarz",
    slug: "boerde_schwarz",
    localImage: path.join(ARTIFACT_DIR, "boerde_schwarz_final_v3_1796202294029.jpg"),
    forceUpload: true,
    data: {
      id: "b-rde-schwarz",
      name: "Börde Schwarz",
      category: "Beer",
      alcohol: "5,0 % vol.",
      color: "Tiefschwarz",
      flavorProfile: "Dunkle Schokolade, Kaffee, samtiges Röstmalz",
      description:
        "Unser tiefschwarzes Börde Schwarz bringt satte Noten von dunkler Schokolade und frisch geröstetem Kaffee ins Glas. Durch das Röstmalz und eine milde Hopfenbittere wirkt es samtig und weich im Abgang. Passt prima zu herzhaftem Essen oder einfach in Ruhe am Abend.",
      ingredients: "Wasser, Gerstenmalz, Hopfen, Hefe.",
      depositInfo: "0,75l Flasche zzgl. 1,- € Pfand",
      isAiGenerated: true,
      isActive: true,
      variants: [
        { type: "0.75l bottle", price: 400, deposit: 100, sku: "BS-075" },
        { type: "5l keg", price: 2200, deposit: 0, sku: "BS-5L" },
        { type: "10l keg", price: 3500, deposit: 10000, sku: "BS-10L" },
        { type: "30l keg", price: 9000, deposit: 3000, sku: "BS-30L" },
        { type: "50l keg", price: 14000, deposit: 3000, sku: "BS-50L" },
      ],
    },
  },
  {
    id: "frischhopfen-bier",
    slug: "frischhopfen_bier",
    localImage: path.join(ARTIFACT_DIR, "frischhopfen_bier_hero_1796202376288.jpg"),
    forceUpload: true,
    data: {
      id: "frischhopfen-bier",
      name: "Frischhopfen Bier",
      category: "Beer",
      alcohol: "4,8 % vol.",
      color: "Hellgold",
      flavorProfile: "Erntefrischer Doldenhopfen, knackiges Pils, leicht fruchtig",
      description:
        "Dieses helle Bier brauen wir nur einmal im Jahr zur Hopfenernte. Die frischen Dolden werden früh morgens gepflückt und landen noch am selben Nachmittag direkt im Sud. Heraus kommt ein knackiges Pils mit lebendigen, leicht fruchtigen Hopfenaromen.",
      ingredients: "Brauwasser, Gerstenmalz, Hopfen, Hefe.",
      depositInfo: "0,75l Flasche zzgl. 1,- € Pfand",
      badge: "Neu",
      isAiGenerated: true,
      isActive: true,
      variants: [
        { type: "0.75l bottle", price: 550, deposit: 100, sku: "FHB-075" },
        { type: "5l keg", price: 2500, deposit: 0, sku: "FHB-5L" },
        { type: "10l keg", price: 4000, deposit: 10000, sku: "FHB-10L" },
        { type: "30l keg", price: 10000, deposit: 3000, sku: "FHB-30L" },
        { type: "50l keg", price: 15000, deposit: 3000, sku: "FHB-50L" },
      ],
    },
  },
  {
    id: "west-coast-ipa",
    slug: "west_coast_ipa",
    localImage: path.join(ARTIFACT_DIR, "west_coast_ipa_final_1796202292091.jpg"),
    forceUpload: true,
    data: {
      id: "west-coast-ipa",
      name: "West Coast IPA",
      category: "Beer",
      alcohol: "6,5 % vol.",
      color: "Hellgold",
      flavorProfile: "Stark gehopft, fruchtig-aromatisch, kräftige Bittere",
      description:
        "Für alle, die es richtig hopfig mögen: Unser helles West Coast IPA ist kräftig gehopft, frisch und voll fruchtiger Hopfenaromen. Mit 6,5 % vol. hat es ordentlich Rückgrat und eine klare, knackige Bittere.",
      ingredients: "Brauwasser, Gerstenmalz, Hopfen, Hefe.",
      depositInfo: "0,75l Flasche zzgl. 1,- € Pfand",
      badge: "Neu",
      isAiGenerated: true,
      isActive: true,
      variants: [
        { type: "0.75l bottle", price: 600, deposit: 100, sku: "WCIPA-075" },
        { type: "10l keg", price: 5000, deposit: 10000, sku: "WCIPA-10L" },
        { type: "30l keg", price: 13500, deposit: 3000, sku: "WCIPA-30L" },
        { type: "50l keg", price: 20000, deposit: 3000, sku: "WCIPA-50L" },
      ],
    },
  },
  {
    id: "new-england-ipa",
    slug: "new_england_ipa",
    localImage: path.join(ARTIFACT_DIR, "neipa_new_england_hero_fixed_neck_v2_1796202483632.jpg"),
    forceUpload: true,
    data: {
      id: "new-england-ipa",
      name: "New England IPA (NEIPA)",
      category: "Beer",
      alcohol: "5,5 % vol.",
      color: "Naturtrübes Goldgelb",
      flavorProfile: "Intensive tropische Früchte, kaum Bittere, saftig",
      description:
        "Volle Frucht, kaum Bittere: Unser naturtrübes NEIPA steckt voller Aromen tropischer Früchte und trinkt sich herrlich weich und saftig. Wer IPA-Hopfenaromen liebt, es aber nicht zu herb mag, liegt hier genau richtig.",
      ingredients: "Brauwasser, Gerstenmalz, Hopfen, Hefe.",
      depositInfo: "0,75l Flasche zzgl. 1,- € Pfand",
      badge: "Neu",
      isAiGenerated: true,
      isActive: true,
      variants: [
        { type: "0.75l bottle", price: 600, deposit: 100, sku: "NEIPA-075" },
        { type: "10l keg", price: 5000, deposit: 10000, sku: "NEIPA-10L" },
        { type: "30l keg", price: 13500, deposit: 3000, sku: "NEIPA-30L" },
        { type: "50l keg", price: 20000, deposit: 3000, sku: "NEIPA-50L" },
      ],
    },
  },
  {
    id: "pumpkin-ale",
    slug: "pumpkin_ale",
    localImage: path.join(ARTIFACT_DIR, "pumpkin_ale_hero_1796165672924.jpg"),
    data: {
      id: "pumpkin-ale",
      name: "Pumpkin Ale",
      category: "Beer",
      alcohol: "5,5 % vol.",
      color: "Kupferfarben, bernsteinfarben",
      flavorProfile: "Karamellisierter Kürbis, Honig, Herbstgewürze",
      description:
        "Passend zur Kürbisernte eingebraut: Unser Pumpkin Ale verbindet den süßlichen Geschmack von karamellisiertem Kürbis mit echtem Honig und feinen Gewürzen. Im Abgang sorgt eine angenehme Bittere dafür, dass es schön rund und nicht zu süß wird.",
      ingredients:
        "Wasser, Gerstenmalz, Weizenmalz, Hafer, Hopfen, Hefe, Honig, Gewürze.",
      depositInfo: "0,75l Flasche zzgl. 1,- € Pfand",
      badge: "Neu",
      isAiGenerated: true,
      isActive: true,
      variants: [
        { type: "0.75l bottle", price: 600, deposit: 100, sku: "PA-075" },
        { type: "10l keg", price: 5000, deposit: 10000, sku: "PA-10L" },
        { type: "30l keg", price: 13500, deposit: 3000, sku: "PA-30L" },
        { type: "50l keg", price: 20000, deposit: 3000, sku: "PA-50L" },
      ],
    },
  },
  {
    id: "winterbier",
    slug: "winterbier",
    localImage: path.join(ARTIFACT_DIR, "winterbier_weihnachtsmarkt_1796202272930.jpg"),
    forceUpload: true,
    data: {
      id: "winterbier",
      name: "Winterbier",
      category: "Beer",
      alcohol: "5,8 % vol.",
      color: "Dunkelrot",
      flavorProfile: "Malzbetont, Karamell, dunkle Schokolade, feine Röstnote",
      description:
        "Ein kräftiges, dunkelrotes Festbier für die kalte Jahreszeit. Reichlich Malz bringt Aromen von Karamell, dunkler Schokolade, leichtem Kaffee und einer feinen Röstnote mit, abgerundet von einer angenehmen Hopfenbittere. Schmeckt besonders gut zu deftigen Weihnachtsbraten oder zu Lebkuchen.",
      ingredients: "Wasser, Gerstenmalz, Hopfen, Hefe.",
      depositInfo: "0,75l Flasche zzgl. 1,- € Pfand",
      badge: "Saisonal",
      isAiGenerated: true,
      isActive: true,
      variants: [
        { type: "0.75l bottle", price: 450, deposit: 100, sku: "WB-075" },
        { type: "5l keg", price: 2500, deposit: 0, sku: "WB-5L" },
        { type: "10l keg", price: 4000, deposit: 10000, sku: "WB-10L" },
        { type: "30l keg", price: 10000, deposit: 3000, sku: "WB-30L" },
        { type: "50l keg", price: 15000, deposit: 3000, sku: "WB-50L" },
      ],
    },
  },
];

async function uploadWebpImage(localPath, slug) {
  const webpBuffer = await sharp(localPath)
    .resize(800, 450, { fit: "cover", position: "center" })
    .webp({ quality: 82 })
    .toBuffer();

  const destPath = `products/${Date.now()}_${slug}_075_webp.webp`;
  const token = randomUUID();
  const file = bucket.file(destPath);

  await file.save(webpBuffer, {
    contentType: "image/webp",
    metadata: {
      cacheControl: "public, max-age=31536000",
      metadata: {
        firebaseStorageDownloadTokens: token,
      },
    },
  });

  return `https://firebasestorage.googleapis.com/v0/b/${STORAGE_BUCKET}/o/${encodeURIComponent(
    destPath
  )}?alt=media&token=${token}`;
}

async function main() {
  const uploadedUrls = {};

  for (const beer of NEW_BEERS) {
    const docRef = db.collection("products").doc(beer.id);
    const existingSnap = await docRef.get();
    let imageUrl = existingSnap.exists ? existingSnap.data()?.image : undefined;

    if ((!imageUrl || beer.forceUpload) && existsSync(beer.localImage)) {
      imageUrl = await uploadWebpImage(beer.localImage, beer.slug);
      console.log(`Uploaded ${beer.id}: ${imageUrl}`);
    } else if (!imageUrl) {
      throw new Error(`Missing local image for ${beer.id}: ${beer.localImage}`);
    }

    uploadedUrls[beer.id] = imageUrl;

    const payload = {
      ...beer.data,
      image: imageUrl,
      updatedAt: FieldValue.serverTimestamp(),
    };
    if (!existingSnap.exists) {
      payload.createdAt = FieldValue.serverTimestamp();
    }

    await docRef.set(payload);
    console.log(`Upserted Firestore product: ${beer.id}`);
  }

  // Delete superseded schwarzbier document if present
  const oldSchwarzRef = db.collection("products").doc("schwarzbier");
  const oldSchwarzSnap = await oldSchwarzRef.get();
  if (oldSchwarzSnap.exists) {
    await oldSchwarzRef.delete();
    console.log("Deleted superseded Firestore product: schwarzbier");
  }

  // Cleanup existing products
  await db.collection("products").doc("b-rde-pils").set(
    {
      alcohol: "4,8 % vol.",
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true }
  );
  console.log("Updated b-rde-pils alcohol to 4,8 % vol.");

  await db.collection("products").doc("wakatu-lager").update({
    badge: FieldValue.delete(),
    updatedAt: FieldValue.serverTimestamp(),
  });
  console.log("Removed badge from wakatu-lager.");

  await db.collection("products").doc("hopfenwasser").update({
    badge: FieldValue.delete(),
    updatedAt: FieldValue.serverTimestamp(),
  });
  console.log("Removed badge from hopfenwasser.");

  console.log("\nUPLOADED_URLS_JSON=" + JSON.stringify(uploadedUrls, null, 2));
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
