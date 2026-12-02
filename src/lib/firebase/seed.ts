import { initializeApp } from "firebase/app";
import { getFirestore, doc, setDoc, getDocs, collection } from "firebase/firestore";
import { Product, RentalItem } from "@/types";

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || "AIzaSyBcBycmgKHcMw6FIg6Rh9HV4WzA924F_uM",
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || "brauerei-schuette.firebaseapp.com",
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "brauerei-schuette",
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || "brauerei-schuette.firebasestorage.app",
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || "841287897950",
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || "1:841287897950:web:ba8cf5253e48d90d0b35cf",
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

const initialProducts: Omit<Product, "id">[] = [
  {
    name: "Börde Hell",
    category: "Beer",
    alcohol: "4,8 % vol.",
    color: "Hellgelb, golden",
    flavorProfile: "Leicht gehopft, mild-malzig, süffig",
    description:
      "Unser Helles leuchtet golden im Glas und macht schon beim Einschenken Durst. Es ist leicht gehopft, rund im Malz und angenehm süffig. Ein unkompliziertes Feierabendbier aus Rottmersleben, das sowohl Einsteigern als auch echten Bierkennern schmeckt.",
    depositInfo: "0,75l Flasche zzgl. 1,- € Pfand",
    image: "/images/5-liter-fass.jpg",
    variants: [
      { type: "0.75l bottle", price: 400, deposit: 100, sku: "BH-075" },
      { type: "5l keg", price: 1950, deposit: 25, sku: "BH-5L" },
      { type: "10l keg", price: 3400, deposit: 2000, sku: "BH-10L" },
      { type: "30l keg", price: 8500, deposit: 2000, sku: "BH-30L" },
      { type: "50l keg", price: 13500, deposit: 2000, sku: "BH-50L" },
    ],
  },
  {
    name: "Börde Dunkel",
    category: "Beer",
    alcohol: "4,8 % vol.",
    color: "Tief bernsteinfarben",
    flavorProfile: "Vollmundig, kräftiges Malzaroma, sanfter Hopfen",
    description:
      "Tief bernsteinfarben im Glas und voll im Malz, dabei trotzdem erstaunlich leicht zu trinken. Der sanfte Hopfen hält die angenehme Malzsüße gut in Waage. Ein rundes, gemütliches Dunkles mit Charakter, ohne schwer im Magen zu liegen.",
    depositInfo: "0,75l Flasche zzgl. 1,- € Pfand",
    image: "/images/5-liter-fass.jpg",
    variants: [
      { type: "0.75l bottle", price: 400, deposit: 100, sku: "BD-075" },
      { type: "5l keg", price: 2100, deposit: 25, sku: "BD-5L" },
      { type: "10l keg", price: 3600, deposit: 2000, sku: "BD-10L" },
      { type: "30l keg", price: 8900, deposit: 2000, sku: "BD-30L" },
      { type: "50l keg", price: 13900, deposit: 2000, sku: "BD-50L" },
    ],
  },
  {
    name: "Börde Pils",
    category: "Beer",
    alcohol: "4,8 % vol.",
    color: "Strohgelb, klar",
    flavorProfile: "Nordischer Typ, schlanker Körper, ordentliche Hopfennote",
    description:
      "Ein ehrliches Pils nach nordischer Art: schlank im Körper, schön trocken und mit einer ordentlichen, herben Hopfennote. Genau das Richtige für alle, die ihr Pils nicht zu mild, sondern knackig und frisch mögen.",
    depositInfo: "0,75l Flasche zzgl. 1,- € Pfand",
    image: "/images/5-liter-fass.jpg",
    variants: [
      { type: "0.75l bottle", price: 400, deposit: 100, sku: "BP-075" },
      { type: "5l keg", price: 1950, deposit: 25, sku: "BP-5L" },
      { type: "10l keg", price: 3400, deposit: 2000, sku: "BP-10L" },
      { type: "30l keg", price: 8500, deposit: 2000, sku: "BP-30L" },
      { type: "50l keg", price: 13500, deposit: 2000, sku: "BP-50L" },
    ],
  },
  {
    name: "Cold Pale Ale",
    category: "Beer",
    alcohol: "4,8 % vol.",
    color: "Hellgelb",
    flavorProfile: "Feine Zitrusnoten, leichte Honigmelone, spritzig",
    description:
      "Unser hellgelbes Sommerbier holt die Sonne ins Glas. Es ist leicht, spritzig und bringt feine Zitrusnoten zusammen mit einem Hauch Honigmelone mit. Ideal für warme Tage auf der Terrasse oder zu leichten Gerichten.",
    depositInfo: "0,75l Flasche zzgl. 1,- € Pfand",
    image: "/images/5-liter-fass.jpg",
    variants: [
      { type: "0.75l bottle", price: 450, deposit: 100, sku: "CPA-075" },
      { type: "5l keg", price: 2300, deposit: 25, sku: "CPA-5L" },
      { type: "10l keg", price: 3900, deposit: 2000, sku: "CPA-10L" },
      { type: "30l keg", price: 9500, deposit: 2000, sku: "CPA-30L" },
      { type: "50l keg", price: 14900, deposit: 2000, sku: "CPA-50L" },
    ],
  },
  {
    name: "Wakatu Lager",
    category: "Beer",
    alcohol: "5,0 % vol.",
    color: "Sonniges Gold",
    flavorProfile: "Neuseeländischer Wakatu-Hopfen, tropische Früchte & Limette",
    description:
      "Untergärig gebraut und veredelt mit dem neuseeländischen Aromahopfen Wakatu. Der bringt frische Noten von Limette, leichten Blüten und tropischen Früchten in dieses goldene Lager. Geschmeidig im Trunk und eine schöne Abwechslung zum klassischen Hellen.",
    depositInfo: "0,75l Flasche zzgl. 1,- € Pfand",
    image: "/images/5-liter-fass.jpg",
    variants: [
      { type: "0.75l bottle", price: 450, deposit: 100, sku: "WL-075" },
      { type: "5l keg", price: 2300, deposit: 25, sku: "WL-5L" },
      { type: "10l keg", price: 3900, deposit: 2000, sku: "WL-10L" },
      { type: "30l keg", price: 9500, deposit: 2000, sku: "WL-30L" },
      { type: "50l keg", price: 14900, deposit: 2000, sku: "WL-50L" },
    ],
  },
  {
    name: "Hefeweizen",
    category: "Beer",
    alcohol: "5,3 % vol.",
    color: "Goldgelb mit leichtem Kupferstich",
    flavorProfile: "Obergärig, fruchtige Banane, feine Nelke",
    description:
      "Ein klassisches obergäriges Hefeweizen in Goldgelb mit leichtem Kupferstich. In der Nase und am Gaumen zeigen sich die typischen Aromen von reifer Banane und feiner Nelke. Vollmundig, hefetrüb und angenehm erfrischend.",
    depositInfo: "0,75l Flasche zzgl. 1,- € Pfand",
    image: "/images/5-liter-fass.jpg",
    variants: [
      { type: "0.75l bottle", price: 400, deposit: 100, sku: "HW-075" },
      { type: "5l keg", price: 2100, deposit: 25, sku: "HW-5L" },
      { type: "10l keg", price: 3600, deposit: 2000, sku: "HW-10L" },
      { type: "30l keg", price: 8900, deposit: 2000, sku: "HW-30L" },
      { type: "50l keg", price: 13900, deposit: 2000, sku: "HW-50L" },
    ],
  },
  {
    name: "Börde Schwarz",
    category: "Beer",
    alcohol: "5,0 % vol.",
    color: "Tiefschwarz",
    flavorProfile: "Dunkle Schokolade, Kaffee, samtiges Röstmalz",
    description:
      "Unser tiefschwarzes Börde Schwarz bringt satte Noten von dunkler Schokolade und frisch geröstetem Kaffee ins Glas. Durch das Röstmalz und eine milde Hopfenbittere wirkt es samtig und weich im Abgang. Passt prima zu herzhaftem Essen oder einfach in Ruhe am Abend.",
    ingredients: "Wasser, Gerstenmalz, Hopfen, Hefe.",
    depositInfo: "0,75l Flasche zzgl. 1,- € Pfand",
    image:
      "https://firebasestorage.googleapis.com/v0/b/brauerei-schuette.firebasestorage.app/o/products%2F1796202579393_boerde_schwarz_075_webp.webp?alt=media&token=27be4d41-a796-47ac-a73f-a408971f9fa9",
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
  {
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
    image:
      "https://firebasestorage.googleapis.com/v0/b/brauerei-schuette.firebasestorage.app/o/products%2F1796202581096_frischhopfen_bier_075_webp.webp?alt=media&token=f01c4cd0-21b0-478b-a996-de94923c962f",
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
  {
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
    image:
      "https://firebasestorage.googleapis.com/v0/b/brauerei-schuette.firebasestorage.app/o/products%2F1796202582515_west_coast_ipa_075_webp.webp?alt=media&token=09522d7e-84f3-4a1e-8f43-bdcd56104f56",
    isAiGenerated: true,
    isActive: true,
    variants: [
      { type: "0.75l bottle", price: 600, deposit: 100, sku: "WCIPA-075" },
      { type: "10l keg", price: 5000, deposit: 10000, sku: "WCIPA-10L" },
      { type: "30l keg", price: 13500, deposit: 3000, sku: "WCIPA-30L" },
      { type: "50l keg", price: 20000, deposit: 3000, sku: "WCIPA-50L" },
    ],
  },
  {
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
    image:
      "https://firebasestorage.googleapis.com/v0/b/brauerei-schuette.firebasestorage.app/o/products%2F1796202583950_new_england_ipa_075_webp.webp?alt=media&token=c702ede0-3b2b-45b6-bf48-2205729684a7",
    isAiGenerated: true,
    isActive: true,
    variants: [
      { type: "0.75l bottle", price: 600, deposit: 100, sku: "NEIPA-075" },
      { type: "10l keg", price: 5000, deposit: 10000, sku: "NEIPA-10L" },
      { type: "30l keg", price: 13500, deposit: 3000, sku: "NEIPA-30L" },
      { type: "50l keg", price: 20000, deposit: 3000, sku: "NEIPA-50L" },
    ],
  },
  {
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
    image:
      "https://firebasestorage.googleapis.com/v0/b/brauerei-schuette.firebasestorage.app/o/products%2F1796165815672_pumpkin_ale_075_webp.webp?alt=media&token=1402abda-e417-49ee-916d-d33cf5ebd93c",
    isAiGenerated: true,
    isActive: true,
    variants: [
      { type: "0.75l bottle", price: 600, deposit: 100, sku: "PA-075" },
      { type: "10l keg", price: 5000, deposit: 10000, sku: "PA-10L" },
      { type: "30l keg", price: 13500, deposit: 3000, sku: "PA-30L" },
      { type: "50l keg", price: 20000, deposit: 3000, sku: "PA-50L" },
    ],
  },
  {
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
    image:
      "https://firebasestorage.googleapis.com/v0/b/brauerei-schuette.firebasestorage.app/o/products%2F1796202586295_winterbier_075_webp.webp?alt=media&token=6261e675-6af3-4e48-bfca-2dea75ed56c7",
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
  {
    name: "Fassbrause Himbeere & Kirsch",
    category: "Lemonade",
    alcohol: "Alkoholfrei 0,0",
    color: "Knallrot",
    flavorProfile: "Kräftige Himbeere, süß-saure Kirsche, DDR-Brause-Klassiker",
    description:
      "Erinnert sofort an die gute alte DDR-Brause: knallrot im Glas, herrlich spritzig und voller Frucht. Die kräftige Himbeere trifft auf einen süß-sauren Kirschabgang. Eine ehrliche, alkoholfreie Erfrischung für Groß und Klein.",
    depositInfo: "0,33l Flasche zzgl. 0,08 € Pfand",
    image: "/images/fassbrause.jpg",
    variants: [
      { type: "0.33l bottle", price: 250, deposit: 8, sku: "FB-HK-033" },
      { type: "0.75l bottle", price: 400, deposit: 100, sku: "FB-HK-075" },
    ],
  },
  {
    name: "Fassbrause Holunderblüte & Birne",
    category: "Lemonade",
    alcohol: "Alkoholfrei 0,0",
    color: "Helles Strohgelb",
    flavorProfile: "Liebevoll „HoBi“ genannt, feine Holunderblüte, saftige Birne",
    description:
      "Bei uns liebevoll „HoBi“ genannt: In dieser spritzigen Fassbrause treffen zarte Holunderblüten auf die saftige Süße reifer Birnen. Blumig, fruchtig und nicht zu schwer – ein Stück Sommer für zwischendurch.",
    depositInfo: "0,33l Flasche zzgl. 0,08 € Pfand",
    image: "/images/fassbrause.jpg",
    variants: [
      { type: "0.33l bottle", price: 250, deposit: 8, sku: "FB-HB-033" },
      { type: "0.75l bottle", price: 400, deposit: 100, sku: "FB-HB-075" },
    ],
  },
  {
    name: "Hopfenwasser",
    category: "Lemonade",
    alcohol: "Alkoholfrei 0,0",
    color: "Kristallklar",
    flavorProfile: "Aromahopfen, angenehm herb, 0 % Zucker",
    description:
      "Der ideale Durstlöscher für heiße Tage: spritziges Brauwasser, verfeinert mit bestem Aromahopfen. Schmeckt angenehm herb und natürlich – komplett alkoholfrei, ohne Zucker und ohne Zuckerersatzstoffe. Einfach gut gekühlt genießen.",
    depositInfo: "0,33l Flasche zzgl. 0,08 € Pfand",
    image: "/images/hopfenwasser.jpg",
    variants: [
      { type: "0.33l bottle", price: 142, deposit: 8, sku: "HWASSER-033" },
    ],
  },
];

const initialRentals: RentalItem[] = [
  {
    id: "zapfanlage",
    name: "Profi-Bierzapfanlage mit Durchlaufkühler",
    description:
      "Kompakte, leistungsstarke Trockenkühl-Zapfanlage für 5l, 10l, 30l und 50l Fässer. Inklusive Zapfhahn, Tropfblech, CO2-Druckminderer und passenden Schläuchen. Binnen weniger Minuten einsatzbereit für perfekt gekühltes, frisch gezapftes Bier auf Ihrer Feier.",
    image: "/images/zapfanlage.jpg",
    isAiGenerated: true,
    rentalPriceCents: 2500, // 25,00 € Mietpreis
    depositCents: 0, // 0,00 € Kaution
    totalStock: 3, // 3 Zapfanlagen vorrätig
    isActive: true,
  },
];

export async function seedProductsIfEmpty() {
  try {
    const snapshot = await getDocs(collection(db, "products"));
    if (snapshot.empty) {
      console.log("Products collection is empty. Seeding initial brewery catalog...");
      for (const prod of initialProducts) {
        const id = prod.name.toLowerCase().replace(/[^a-z0-9]/g, "-");
        await setDoc(doc(db, "products", id), {
          ...prod,
          id,
        });
        console.log(`Added product: ${prod.name}`);
      }
      console.log("Seeding complete!");
    }

    // Seed rentals if empty
    const rentalsSnapshot = await getDocs(collection(db, "rentals"));
    if (rentalsSnapshot.empty) {
      console.log("Rentals collection is empty. Seeding initial rentals...");
      for (const rental of initialRentals) {
        await setDoc(doc(db, "rentals", rental.id), rental);
        console.log(`Added rental: ${rental.name}`);
      }
    }
  } catch (error) {
    console.error("Error checking/seeding products and rentals:", error);
  }
}

export { initialProducts, initialRentals };

