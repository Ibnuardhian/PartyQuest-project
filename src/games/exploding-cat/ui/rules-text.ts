import { CARDS, CARD_TYPES, copiesIn, PROFILE_IDS, type CardType } from "../cards";
import { dealsDefuse, recipeCopies, recipeFor, recipeHas, type CustomDeck, type Recipe, type RecipeChoice } from "../recipes";
import type { RuleSection } from "@/components/ui/rules-sheet";
import { zombieProblem } from "../rules";

export const QUICK_RULES = [
  "Di giliranmu, mainkan kartu sebanyak yang kamu mau, lalu tarik satu kartu.",
  "Tarik Exploding Cat tanpa Defuse berarti gugur.",
  "Dengan Defuse, kamu selamat dan menyelipkan Exploding Cat lagi secara rahasia.",
  "Pemain terakhir yang bertahan menang.",
] as const;

const ZOMBIE_SECTION: RuleSection = {
  id: "zombie",
  title: "Paket Zombie Kittens",
  items: [
    "Di paket ini pemain yang gugur bisa hidup lagi. Host menyalakannya di lobi, untuk Original atau Party Pack dengan 2 sampai 5 pemain, dan paket lain boleh ikut menyala.",
    "Semua Defuse dikeluarkan. Gantinya, tiap pemain mendapat satu Zombie Kitten.",
    "Waktu kamu menarik Exploding Cat, Zombie Kitten menjinakkannya. Kalau sudah ada yang gugur, kamu wajib menghidupkan satu dari mereka, lalu menyelipkan Cat-mu dan semua kartu di depan pemain itu.",
    "Pemain yang gugur tetap memegang kartunya dan masih bisa memainkan Nope serta kartu NOW.",
    "Kartu NOW bisa dimainkan di sela aksi, juga di luar giliranmu. Di luar giliran, sasarannya langsung kamu pilih.",
    "Kalau kamu dihidupkan sambil memegang Exploding Cat tanpa Streaking Cat, kamu langsung gugur lagi.",
    "Sesudah Cat diselipkan, giliran berikutnya ditahan 5 detik: tumpukan belum bisa ditarik dan kartu giliran belum bisa dimainkan, sedangkan Nope dan kartu NOW tetap bisa.",
    "Clairvoyance Now memperlihatkan tempat pemain lain menyelipkan Cat, selama tumpukan belum berubah.",
    "Clone meniru kartu teratas tumpukan buang di giliranmu, termasuk Nope dan Zombie Kitten. Clone dengan satu kartu kucing dihitung sebagai pasangan.",
    "Attack of the Dead membuat pemain berikutnya menjalani tiga giliran untuk tiap pemain yang gugur.",
    "Kalau hanya 2 pemain, Attack of the Dead, Grave Robber, Feed the Dead, dan Super Skip dari paket ini tidak dipakai.",
  ],
};

/** Copies at this table's size; a size not given counts a card the recipe holds at any size. */
const copiesAt = (recipe: Recipe, type: CardType, players?: number) => (players ? recipeCopies(recipe, type, players) : recipeHas(recipe, type) ? 1 : 0);

/** A deck without a Defuse ("Black Hole"), or a table without an Exploding Cat to use it on, has its own short rules. */
export function quickRules(recipe?: RecipeChoice, custom?: CustomDeck, players?: number): readonly string[] {
  const own = recipe ? recipeFor(recipe, custom) : null;
  if (!own) return QUICK_RULES;
  const bombs = copiesAt(own, "bomb", players) > 0;
  if (recipeHas(own, "defuse") && bombs) return QUICK_RULES;
  const imploding = copiesAt(own, "imploding", players) > 0 ? " Imploding Cat yang ditarik tertutup kamu selipkan lagi secara terbuka; yang menariknya saat terbuka gugur." : "";
  const defuse = recipeHas(own, "defuse") ? "Tidak ada Exploding Cat, dan Defuse tidak bisa menjinakkan Imploding Cat." : `Tidak ada Defuse.${bombs ? " Menarik Exploding Cat berarti gugur." : ""}`;
  return [QUICK_RULES[0], `${defuse}${imploding}`, QUICK_RULES[3]];
}

/** A card's description at this table: a recipe has no packs to name, and may hold no Exploding Cat to defuse. */
export function cardText(type: CardType, recipe?: RecipeChoice, custom?: CustomDeck, players?: number): string {
  const own = recipe ? recipeFor(recipe, custom) : null;
  if (!own) return CARDS[type].description;
  if (type === "defuse" && copiesAt(own, "bomb", players) === 0) {
    return recipeHas(own, "barking") ? "Selamatkan dirimu dari Barking Kitten. Tidak ada Exploding Cat di ronde ini." : "Tidak ada Exploding Cat di ronde ini, jadi Defuse tidak menjinakkan apa pun.";
  }
  return CARDS[type].description.replace(/ \(paket [^)]+\)/, "");
}

/** The rules a recipe's signature cards need beyond their own descriptions, picked out of the packs' sections. */
function recipeSection(recipe: Recipe): RuleSection {
  const pack = (id: string, ...items: number[]) => items.map((item) => RULE_SECTIONS.find((section) => section.id === id)!.items[item]!);
  // "Defuse" counts include the ones dealt, so spares exist only above one per player.
  const spare = !dealsDefuse(recipe)
    ? (recipeHas(recipe, "defuse") ? ["Tidak ada Defuse jatah awal: semua Defuse dikocok ke dek sebelum kartu dibagikan."] : [])
    : recipeCopies(recipe, "defuse", recipe.minPlayers) > recipe.minPlayers ? ["Tiap pemain dapat satu Defuse; sisanya dikocok ke dek sebelum kartu dibagikan, jadi bisa saja kamu mendapat lebih."] : [];
  const hand = `${recipe.hand} kartu${recipe.handAtFive ? ` (5 pemain: ${recipe.handAtFive})` : ""}${dealsDefuse(recipe) ? " + 1 Defuse" : ""}`;
  return {
    id: "resep",
    title: `Resep: ${recipe.name}`,
    items: [
      `${recipe.note} ${recipe.minPlayers}-${recipe.maxPlayers} pemain, tangan awal ${hand}.`,
      ...spare,
      ...(recipeHas(recipe, "imploding") ? pack("imploding", 2, 3) : []),
      ...(recipeHas(recipe, "reverse") ? pack("imploding", 4) : []),
      ...(recipeHas(recipe, "streaking") ? pack("streaking", 1, 2) : []),
      ...(recipeHas(recipe, "barking") ? pack("barking", 1) : []),
    ],
  };
}

/** The rules sheet of a running game: every pack is explained, but a recipe shows only its own. */
export function ruleSections(recipe?: RecipeChoice, custom?: CustomDeck, players?: number): readonly RuleSection[] {
  const own = recipe ? recipeFor(recipe, custom) : null;
  if (own) {
    return [...recipeBasics(own), recipeSection(own), cardList((type) => recipeHas(own, type) && (type !== "bomb" || copiesAt(own, type, players) > 0), (type) => cardText(type, recipe, custom, players))];
  }
  return RULE_SECTIONS;
}

/** The turn and combo sections, without what this recipe's cards cannot do. */
function recipeBasics(recipe: Recipe): RuleSection[] {
  // The most copies any table size holds: the sheet is not told how many are playing.
  const copies = (type: CardType) => Math.max(...Array.from({ length: recipe.maxPlayers - recipe.minPlayers + 1 }, (_, index) => recipeCopies(recipe, type, recipe.minPlayers + index)));
  const cats = CARD_TYPES.filter((type) => type.startsWith("cat-") && type !== "cat-feral" && recipeHas(recipe, type));
  // "Feral Cat" stands in for any title, once per copy.
  const feral = recipeHas(recipe, "cat-feral") ? copies("cat-feral") : 0;
  const canTriple = feral >= 3 || cats.some((type) => copies(type) + feral >= 3);
  const canFive = cats.length + feral >= 5;
  const combos = [canTriple && "3", canFive && "5"].filter(Boolean).join(" dan ");
  const titlesRule = `2 kartu kembar boleh kartu apa saja.${combos ? ` Kombo ${combos} hanya memakai kartu kucing${feral ? "; Feral Cat bisa jadi pengganti" : ""}.` : ""}`;
  return RULE_SECTIONS.flatMap((section) => {
    if (section.id === "giliran") return [{ ...section, items: recipeHas(recipe, "nope") ? section.items : section.items.filter((_, index) => index !== 1) }];
    if (section.id !== "kombo") return [];
    const [steal, , triple, five] = section.items as [string, string, string, string];
    const items = [steal.replace(" (punggung Godcat berbeda)", ""), titlesRule, ...(canTriple ? [triple] : []), ...(canFive ? [five] : [])];
    return [{ ...section, items }];
  });
}

/** In some edition with every pack on; the Zombie pack only adds cards, since Good vs Evil keeps its Defuse. */
const inSomeEdition = (type: CardType) => PROFILE_IDS.some((profile) => copiesIn(profile, type, true, true, true, !zombieProblem(profile)) > 0);

function cardList(listed: (type: CardType) => boolean, text = (type: CardType) => CARDS[type].description): RuleSection {
  return { id: "kartu", title: "Daftar kartu", labeled: true, items: CARD_TYPES.filter(listed).map((type) => `${CARDS[type].name}: ${text(type)}`) };
}

export const RULE_SECTIONS: readonly RuleSection[] = [
  {
    id: "giliran",
    title: "Giliran dan reaksi",
    items: [
      "Kartu aksi dimainkan sebelum menarik. Menarik kartu mengakhiri giliran.",
      "Setiap kartu aksi atau kombo yang dimainkan membuka jendela Nope (Defuse tidak bisa di-Nope). Siapa pun boleh membatalkannya, dan Nope bisa dibalas Nope. Lama jendela 2, 3, 5, 7, atau 10 detik (diatur host, bawaan 5). Pemegang Nope bisa menekan Tidak; kalau semua pemegang sudah Tidak, aksinya langsung berjalan.",
      "Kalau waktu giliran habis, kartu ditarik otomatis. Kartu di tanganmu tidak pernah dibuang otomatis.",
      "Host bisa mengajak kembali ke lobi. Kalau lebih dari separuh pemain manusia setuju dalam 30 detik, ronde berakhir tanpa pemenang dan poin. Ajakan batal lebih awal oleh 1 penolakan (sampai 4 pemain manusia) atau 2 penolakan (5 atau lebih).",
    ],
  },
  {
    id: "kombo",
    title: "Kombo",
    items: [
      "2 kartu kembar: pilih satu kartu tertutup dari tangan lawan (punggung Godcat berbeda).",
      "2 kartu kembar boleh kartu apa saja. Kombo 3 dan 5 hanya memakai kartu kucing; Feral Cat dan Godcat bisa jadi pengganti.",
      "3 kartu kucing kembar: sebut satu nama kartu; kalau lawan punya, kartu itu jadi milikmu.",
      "5 kartu kucing berbeda: ambil satu kartu pilihanmu dari tumpukan buang.",
    ],
  },
  {
    id: "imploding",
    title: "Paket Imploding",
    items: [
      "Paket tambahan yang dinyalakan host, untuk edisi Original (jadi 2-6 pemain) atau Party Pack. Tiap pemain dapat satu Defuse, dan sisanya ada di tumpukan seperti biasa (Original paling banyak dua; dengan 6 pemain tidak tersisa).",
      "Satu Imploding Cat menggantikan satu Exploding Cat (dengan 2 pemain: keduanya dipakai).",
      "Tarikan pertama Imploding Cat tidak menggugurkan: kamu menyelipkannya lagi secara terbuka di posisi rahasia. Saat terbuka di paling atas tumpukan, semua melihatnya.",
      "Menarik Imploding Cat yang terbuka berarti gugur, tanpa Defuse dan tanpa Nope.",
      "Reverse membalik arah giliran dan mengakhiri satu giliran. Dengan 2 pemain sama seperti Skip.",
    ],
  },
  {
    id: "streaking",
    title: "Paket Streaking",
    items: [
      "Paket tambahan yang dinyalakan host, untuk Original atau Party Pack, boleh bersama Imploding. Jumlah Cat (Exploding dan Imploding) sama dengan jumlah pemain, dan dua Defuse sisa masuk tumpukan.",
      "Pemegang Streaking Cat menyimpan satu Exploding Cat yang ditariknya, diam-diam. Kalau Streaking Cat lepas dari tangan karena apa pun, Cat itu meledak.",
      "Menerima atau mencuri Exploding Cat dari tangan lain membuatmu meledak. Cat yang meledak dari tangan tidak mengakhiri giliran siapa pun.",
      "Mark: satu kartu lawan terlihat oleh semua sampai dimainkan, diberikan, atau dicuri.",
      "Curse of the Cat Butt: lawan memainkan kartu tertutup tanpa tahu isinya. Yang tidak bisa dimainkan hangus, Exploding Cat meledak. Kutukan hilang setelah berhasil menarik kartu.",
      "Menarik Exploding Cat saat terkutuk: buka kartu satu per satu sampai menemukan Defuse.",
      "Garbage Collection: semua pemain yang punya kartu menyetor satu secara rahasia bersamaan. Waktu habis berarti acak. Cat yang disimpan boleh disetor.",
      "Catomic Bomb mengakhiri satu giliran tanpa menarik. Imploding Cat tidak ikut dipindahkan.",
      "Pemain yang gugur membawa keluar satu Exploding Cat saja; Cat lain yang masih ia simpan dikocok kembali ke tumpukan.",
    ],
  },
  {
    id: "barking",
    title: "Paket Barking",
    items: [
      "Paket tambahan yang dinyalakan host, untuk Original atau Party Pack, boleh bersama paket lain. Enam kartu disisihkan sebagai Stash, dan semua Defuse sisa masuk tumpukan (dengan Streaking: dua).",
      "Barking Kitten: kalau pemain lain memegang pasangannya, ia langsung harus Defuse atau gugur. Kalau belum ada, kartumu menunggu terbuka di depanmu. Punya dua: pilih sasaran. Tidak bisa di-Nope dan giliranmu tidak berakhir. Pemilik kartu terbuka yang gugur membuangnya, sehingga pasangannya tidak berefek lagi.",
      "Personal Attack: kamu sendiri main tiga giliran.",
      "Bury: tarik kartu teratas, lihat, selipkan lagi di posisi rahasia. Exploding Cat yang diselipkan tidak meledak.",
      "Alter the Future Now boleh dimainkan kapan saja di luar aksi lain. Share the Future memperlihatkan susunanmu ke pemain berikutnya.",
      "Tower of Power: pakai mahkota. Selama Stash tersisa, pencurian terhadapmu mengambil kartu acak dari Stash. Stash hilang kalau kamu gugur.",
      "I'll Take That: kartu berikutnya yang ditarik lawan menjadi milikmu; Exploding Cat harus kamu jinakkan. Imploding Cat tidak bisa diserahkan.",
      "Potluck: semua pemain yang punya kartu menaruh satu di atas tumpukan, mengikuti arah giliran. Giliranmu berlanjut.",
    ],
  },
  ZOMBIE_SECTION,
  cardList(inSomeEdition),
];
