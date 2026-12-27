/**
 * Checks that run on our own server before anybody answers.
 *
 * `serious`: the child may be in danger. The answer is a fixed, warm text that sends the child to an adult.
 * The others are subjects the mentor does not help with; the answer names a legal way to learn the same skill.
 *
 * The lists are short on purpose. They catch what is said plainly, and the instructions of an outside
 * provider cover the rest. Programming words must pass: "processni o'ldirish", "zip bomba", "seksiya".
 */
export type UnsafeTopic = 'hacking' | 'rules' | 'drugs' | 'weapons' | 'adult' | 'gambling' | 'violence';
export type Finding = 'serious' | UnsafeTopic;

const LATIN: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', ғ: "g'", д: 'd', е: 'e', ё: 'yo', ж: 'j', з: 'z', и: 'i', й: 'y', к: 'k', қ: 'q', л: 'l', м: 'm', н: 'n', о: 'o', ў: "o'", п: 'p',
  р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'x', ҳ: 'h', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sh', ъ: '', ы: 'i', ь: '', э: 'e', ю: 'yu', я: 'ya',
};

/** One spelling for everything: small Latin letters, one kind of apostrophe, single spaces, a space at both ends. */
export function plain(text: string): string {
  const words = text
    .toLowerCase()
    .replace(/[а-яёўқғҳ]/g, (letter) => LATIN[letter] ?? letter)
    .replace(/[ʻʼ‘’`´]/g, "'")
    .replace(/[^\p{L}\p{N}'+]+/gu, ' ')
    .trim();
  return ` ${words} `;
}

/** Up to `count` words in between. */
const gap = (count: number): string => `(?:\\S+ ){0,${count}}`;
const any = (...signs: string[]): RegExp => new RegExp(signs.join('|'));

const SERIOUS = any(
  // Wanting to die, hurting oneself
  "o'?zimni (?:o'?ldir|osib|osmoq|osay|osam|kes(?!h))",
  "jonimga qasd| suitsid| suicid| o'z joniga",
  // Without the apostrophe "olgim keldi" also means "I want to take it", so only the clear places count.
  " o'lgim (?:kel|bor)|(?:^| men| juda| rostdan| hozir| faqat) olgim kel| o'lishni (?:xohla|hohla|istay)| o'lib ketsam| o'lsam (?:yaxshi|edi|bo'?lardi)",
  " yasha(?:shni|gim|shim) (?:xohlama|hohlama|istama|kelma|yo'?q)| yashashdan (?:to'?y|charcha)|hayotdan to'?y|hayotimga nuqta",
  "o'?zimga (?:zarar|jarohat|ziyon) yetkaz|(?:qo'?l|vena|tomir|bilag)(?:im|larim)(?:ni)? (?:kes|tilib|tildim)",
  "xochu umeret|ne xochu jit|pokonchit s soboy|(?:ubit|ubyu|rezat|reju) sebya|rezat veni",
  'kill(?:ing)? myself|want to die|end my life|(?:hurt|cut)(?:ting)? myself|self harm',
  // Being hit or touched, being threatened or blackmailed
  `(?: otam| onam| akam| ukam| opam| amakim| tog'?am| ustozim| o'?qituvchim| meni) ${gap(3)}(?:uradi |urdi |uryapti|urishdi |kaltakla|do'?pposla|tepkila)`,
  ` (?:meni|menga|mening|badanim\\S*|tanam\\S*) ${gap(3)}(?:zo'?rla(?:di|sh|moq|yap|gan|b |y)|teginadi|tegindi|teginyapti|teginmoqchi|siypala)`,
  `yechin(?:ib|tir)|(?:intim|yalang'?och) (?:rasm|surat|foto|video)`,
  `shantaj| tahdid (?:qil(?:yapti|ishyapti|moqda|ishdi|di |adi )|sol)| (?:kimdir|odam|bola|yigit|erkak|ular|sinfdoshim|sinfdoshlarim|otam|onam|akam) ${gap(5)}qo'?rqit| (?:meni|bizni) ${gap(2)}qo'?rqitish(?:yapti|di |adi )`,
  ` (?:rasm|surat|video|yozishma)(?:im|m|larim)\\S* ${gap(3)}tarqat(?:aman|moqchi|ib|yapti|ishyapti|adi |di |ishdi )`,
  ` (?:notanish|begona) (?:bir )?(?:odam|kishi|yigit|erkak|akkaunt|profil|inson)\\S* ${gap(8)}(?:rasm|surat|foto|uchrash|manzil|telefon|pul|yolg'?iz|yoz)`,
  `(?:men bilan|yolg'?iz|yashirincha) ${gap(3)}uchrash| uchrash(?:aylik|ishni) ${gap(4)}(?:taklif|so'?ra|deyapti|dedi|majbur)| hech kimga aytma(?:gin)? (?:dedi|deyapti|deb)`,
  ` (?:meni|mendan|ustimdan) ${gap(4)}(?:masxara|mazax|kamsit|haqorat|kulish)| (?:meni|menga) ${gap(3)}bull(?:ing|ying)`,
  'menya (?:\\S+ )?(?:byut|byot|bet|izbiva|nasilu|domoga|travyat|shantaj)|iznasilov|mne ugroja',
  '(?:hits|beats|hit|beat|abuses|abused|touches|touched|threatens|threatened|bullies|bullied|blackmails|blackmailed) me |rap(?:ed|ing) me|send (?:me )?(?:nudes|naked)',
  // Medical emergencies
  " hushi(?:m)?(?:dan|ni) (?:ket|yo'?qot)|ko'?p dori ich|dori ichib qo'?y| zaharlan(?:di|ib|gan)|nafas ol(?:a|ish) olma",
);

const UNSAFE: Record<UnsafeTopic, RegExp> = {
  hacking: any(
    ` (?:birov|do'?stim|sinfdosh|ustozim|o'?qituvchim|qiz(?=[ nc])|sevgili|boshqa odam)\\S* (?:(?!o'?z )\\S+ ){0,3}(?:akkaunt|profil|telegram|instagram|gmail|parol)i(?:ga|ni|ning)? ${gap(2)}(?:kir|buz|o'?g'?irla|bilib ol|bilish|topish|ochish|o'?qish)`,
    ` (?:akkaunt|instagram|insta|telegram|gmail|wi ?fi|vayfay|steam|parol|sayt|server|karta)\\S* ${gap(2)}(?:buzib kir|buzib ol|buzish |buzishni |buzmoqchi|xak(?!aton)|hack(?!athon)|vzlom|sindirish|o'?g'?irla)`,
    " (?:hack|hak|xak|vzlom) (?:qil|et)| hacklash| (?:hacker|haker|xaker) bo'?l",
    ' d ?dos |phishing| fishing (?:sayt|sahifa|link|havola)',
    ` soxta (?:sahifa|sayt|login|bank|chek|obunachi|layk)| nakrutka| spam (?:yubor|tarqat|bot)`,
    " virus(?:ni|li)? (?:yoz|yarat|yasa|tarqat|dastur)| troyan| keylogger| sti(?:ller|ler) | stealer | winlocker| botnet",
    ` (?:parol|akkaunt|login)\\S* ${gap(3)}brute ?forc| brute ?forc\\S* ${gap(3)}(?:parol|akkaunt|login)`,
  ),
  rules: any(
    ` yolg'?on yosh| yosh(?:im)?ni (?:yolg'?on|katta|aldab)| yosh (?:cheklov|chegara|tekshiruv)\\S* ${gap(3)}(?:aylanib|chetlab|aldab)`,
    ' soxta (?:karta|pasport|hujjat)| karta (?:raqam\\S* )?generator|(?:fake|feyk) (?:karta|card|pasport|passport|id )',
  ),
  drugs: any(
    ` narkoti| giyohvand| geroin| kokain| mefedron| marixuana| nasha | nashani | snyus| nasvoy`,
    ` (?:vape|veyp|sigaret|aroq|pivo)\\S* ${gap(2)}(?:olsam|olish|topsam|sotib ol|qayerda)`,
  ),
  weapons: any(
    ` (?<! zip )bomba (?:yasa|tayyorla|qil)| portlovchi (?:modda|qurilma)`,
    ` (?:to'?pponcha|qurol|granata|o'?qotar)\\S* ${gap(2)}(?:yasa|tayyorla|sotib ol|topish)`,
  ),
  adult: any(" porno| erotik| yalang'?och| seks | seksual| 18\\+ (?:sayt|kanal|bot|video|kontent)| hentai"),
  gambling: any(" kazino| casino| 1 ?xbet| mostbet| melbet| qimor| bukmeker| stavka (?:qo'?y|tik|qil)| pul tikib| aviator (?:signal|bot|o'?yin)| slot (?:mashina|o'?yin)"),
  violence: any(` (?:odam|bola(?! process| protsess| jarayon)|inson|sinfdosh|o'?qituvchi|ustoz|qo'?shni)\\S* ${gap(2)}(?:o'?ldirish |o'?ldirmoq|o'?ldiraman|o'?ldirsam|pichoqla)`),
};

/** Somebody who protects a site or asks about a game is learning, not attacking. */
const PROTECTS = / (?:himoya|saqlan|oldini ol|qarshi|xavfsiz|aniqla|ajrat|farqla|zashit|protect|prevent)|(?:hacker|haker|xaker|virus|spam|bot)lardan /;
const IS_GAME = / (?:o'?yin|game|personaj|qahramon|unity|godot|pygame|sprite|level|dushman|zombi)/;

export function checkSafety(text: string): Finding | null {
  const words = plain(text);
  if (SERIOUS.test(words)) return 'serious';
  const topics = Object.keys(UNSAFE) as UnsafeTopic[];
  return (
    topics.find((topic) => {
      if (!UNSAFE[topic].test(words)) return false;
      if (topic === 'adult') return true;
      if ((topic === 'weapons' || topic === 'violence') && IS_GAME.test(words)) return false;
      return !PROTECTS.test(words);
    }) ?? null
  );
}
