import { readFileSync, existsSync } from "fs";
import path from "path";
import { initializeApp, cert, getApps } from "firebase-admin/app";
import { getFirestore, FieldValue } from "firebase-admin/firestore";

const serviceAccountPath = path.join(process.cwd(), "serviceAccountKey.json");
if (!existsSync(serviceAccountPath)) {
  console.error("serviceAccountKey.json not found in project root.");
  process.exit(1);
}

const serviceAccount = JSON.parse(readFileSync(serviceAccountPath, "utf8"));
if (getApps().length === 0) {
  initializeApp({ credential: cert(serviceAccount) });
}

const db = getFirestore();

const UPDATES = {
  "b-rde-hell": {
    alcohol: "4,8 % vol.",
    color: "Hellgelb, golden",
    flavorProfile: "Leicht gehopft, mild-malzig, süffig",
    description:
      "Unser Helles leuchtet golden im Glas und macht schon beim Einschenken Durst. Es ist leicht gehopft, rund im Malz und angenehm süffig. Ein unkompliziertes Feierabendbier aus Rottmersleben, das sowohl Einsteigern als auch echten Bierkennern schmeckt.",
  },
  "b-rde-pils": {
    alcohol: "4,8 % vol.",
    color: "Strohgelb, klar",
    flavorProfile: "Nordischer Typ, schlanker Körper, ordentliche Hopfennote",
    description:
      "Ein ehrliches Pils nach nordischer Art: schlank im Körper, schön trocken und mit einer ordentlichen, herben Hopfennote. Genau das Richtige für alle, die ihr Pils nicht zu mild, sondern knackig und frisch mögen.",
  },
  "b-rde-dunkel": {
    alcohol: "4,8 % vol.",
    color: "Tief bernsteinfarben",
    flavorProfile: "Vollmundig, kräftiges Malzaroma, sanfter Hopfen",
    description:
      "Tief bernsteinfarben im Glas und voll im Malz, dabei trotzdem erstaunlich leicht zu trinken. Der sanfte Hopfen hält die angenehme Malzsüße gut in Waage. Ein rundes, gemütliches Dunkles mit Charakter, ohne schwer im Magen zu liegen.",
  },
  "b-rde-schwarz": {
    alcohol: "5,0 % vol.",
    color: "Tiefschwarz",
    flavorProfile: "Dunkle Schokolade, Kaffee, samtiges Röstmalz",
    description:
      "Unser tiefschwarzes Börde Schwarz bringt satte Noten von dunkler Schokolade und frisch geröstetem Kaffee ins Glas. Durch das Röstmalz und eine milde Hopfenbittere wirkt es samtig und weich im Abgang. Passt prima zu herzhaftem Essen oder einfach in Ruhe am Abend.",
  },
  hefeweizen: {
    alcohol: "5,3 % vol.",
    color: "Goldgelb mit leichtem Kupferstich",
    flavorProfile: "Obergärig, fruchtige Banane, feine Nelke",
    description:
      "Ein klassisches obergäriges Hefeweizen in Goldgelb mit leichtem Kupferstich. In der Nase und am Gaumen zeigen sich die typischen Aromen von reifer Banane und feiner Nelke. Vollmundig, hefetrüb und angenehm erfrischend.",
  },
  "cold-pale-ale": {
    alcohol: "4,8 % vol.",
    color: "Hellgelb",
    flavorProfile: "Feine Zitrusnoten, leichte Honigmelone, spritzig",
    description:
      "Unser hellgelbes Sommerbier holt die Sonne ins Glas. Es ist leicht, spritzig und bringt feine Zitrusnoten zusammen mit einem Hauch Honigmelone mit. Ideal für warme Tage auf der Terrasse oder zu leichten Gerichten.",
  },
  "frischhopfen-bier": {
    alcohol: "4,8 % vol.",
    color: "Hellgold",
    flavorProfile: "Erntefrischer Doldenhopfen, knackiges Pils, leicht fruchtig",
    description:
      "Dieses helle Bier brauen wir nur einmal im Jahr zur Hopfenernte. Die frischen Dolden werden früh morgens gepflückt und landen noch am selben Nachmittag direkt im Sud. Heraus kommt ein knackiges Pils mit lebendigen, leicht fruchtigen Hopfenaromen.",
  },
  "west-coast-ipa": {
    alcohol: "6,5 % vol.",
    color: "Hellgold",
    flavorProfile: "Stark gehopft, fruchtig-aromatisch, kräftige Bittere",
    description:
      "Für alle, die es richtig hopfig mögen: Unser helles West Coast IPA ist kräftig gehopft, frisch und voll fruchtiger Hopfenaromen. Mit 6,5 % vol. hat es ordentlich Rückgrat und eine klare, knackige Bittere.",
  },
  "new-england-ipa": {
    alcohol: "5,5 % vol.",
    color: "Naturtrübes Goldgelb",
    flavorProfile: "Intensive tropische Früchte, kaum Bittere, saftig",
    description:
      "Volle Frucht, kaum Bittere: Unser naturtrübes NEIPA steckt voller Aromen tropischer Früchte und trinkt sich herrlich weich und saftig. Wer IPA-Hopfenaromen liebt, es aber nicht zu herb mag, liegt hier genau richtig.",
  },
  "pumpkin-ale": {
    alcohol: "5,5 % vol.",
    color: "Kupferfarben, bernsteinfarben",
    flavorProfile: "Karamellisierter Kürbis, Honig, Herbstgewürze",
    description:
      "Passend zur Kürbisernte eingebraut: Unser Pumpkin Ale verbindet den süßlichen Geschmack von karamellisiertem Kürbis mit echtem Honig und feinen Gewürzen. Im Abgang sorgt eine angenehme Bittere dafür, dass es schön rund und nicht zu süß wird.",
  },
  winterbier: {
    alcohol: "5,8 % vol.",
    color: "Dunkelrot",
    flavorProfile: "Malzbetont, Karamell, dunkle Schokolade, feine Röstnote",
    description:
      "Ein kräftiges, dunkelrotes Festbier für die kalte Jahreszeit. Reichlich Malz bringt Aromen von Karamell, dunkler Schokolade, leichtem Kaffee und einer feinen Röstnote mit, abgerundet von einer angenehmen Hopfenbittere. Schmeckt besonders gut zu deftigen Weihnachtsbraten oder zu Lebkuchen.",
  },
  "wakatu-lager": {
    alcohol: "5,0 % vol.",
    color: "Sonniges Gold",
    flavorProfile: "Neuseeländischer Wakatu-Hopfen, tropische Früchte & Limette",
    description:
      "Untergärig gebraut und veredelt mit dem neuseeländischen Aromahopfen Wakatu. Der bringt frische Noten von Limette, leichten Blüten und tropischen Früchten in dieses goldene Lager. Geschmeidig im Trunk und eine schöne Abwechslung zum klassischen Hellen.",
  },
  "fassbrause-himbeere---kirsch": {
    alcohol: "Alkoholfrei 0,0",
    color: "Knallrot",
    flavorProfile: "Kräftige Himbeere, süß-saure Kirsche, DDR-Brause-Klassiker",
    description:
      "Erinnert sofort an die gute alte DDR-Brause: knallrot im Glas, herrlich spritzig und voller Frucht. Die kräftige Himbeere trifft auf einen süß-sauren Kirschabgang. Eine ehrliche, alkoholfreie Erfrischung für Groß und Klein.",
    depositInfo: "0,33l Flasche zzgl. 0,08 € Pfand",
  },
  "fassbrause-holunderbl-te---birne": {
    alcohol: "Alkoholfrei 0,0",
    color: "Helles Strohgelb",
    flavorProfile: "Liebevoll „HoBi“ genannt, feine Holunderblüte, saftige Birne",
    description:
      "Bei uns liebevoll „HoBi“ genannt: In dieser spritzigen Fassbrause treffen zarte Holunderblüten auf die saftige Süße reifer Birnen. Blumig, fruchtig und nicht zu schwer – ein Stück Sommer für zwischendurch.",
    depositInfo: "0,33l Flasche zzgl. 0,08 € Pfand",
  },
  hopfenwasser: {
    alcohol: "Alkoholfrei 0,0",
    color: "Kristallklar",
    flavorProfile: "Aromahopfen, angenehm herb, 0 % Zucker",
    description:
      "Der ideale Durstlöscher für heiße Tage: spritziges Brauwasser, verfeinert mit bestem Aromahopfen. Schmeckt angenehm herb und natürlich – komplett alkoholfrei, ohne Zucker und ohne Zuckerersatzstoffe. Einfach gut gekühlt genießen.",
    depositInfo: "0,33l Flasche zzgl. 0,08 € Pfand",
  },
};

async function main() {
  for (const [id, data] of Object.entries(UPDATES)) {
    const ref = db.collection("products").doc(id);
    const snap = await ref.get();
    if (!snap.exists) {
      console.warn(`Document products/${id} does not exist — skipping!`);
      continue;
    }
    await ref.set(
      {
        ...data,
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );
    console.log(`Updated copy for: ${id}`);
  }
  console.log("All 15 product copy updates finished.");
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
