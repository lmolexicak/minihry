# SPEC.md — Minihry (`minihry.olexicak.link`)

## 1. Cieľ a architektúra
Pokojný, bezreklamový a **100 % offline** herný kufrík pre deti aj rodičov (inštalovateľná PWA na mobil aj PC) bez databázy a bez backendového API.

- **Doména:** `minihry.olexicak.link`
- **Názov aplikácie (na ploche mobilu):** `Minihry`
- **Stack:** Zero-build Vanilla HTML5, CSS3, Vanilla JS (ES Modules). Žiadne frameworky, žiadny build krok, žiadne externé fonty ani CDN (všetko lokálne kvôli 100 % offline funkčnosti).
- **Hosting:** Cloudflare Workers + Static Assets (`[assets]` v `wrangler.toml` mieriace na `./public`, minimálny statický hosting bez D1 a bez R2).
- **Offline PWA:** `public/manifest.webmanifest`, `public/sw.js` (Service Worker s cache-first stratégiou a verziovaním `CACHE_NAME = 'minihry-v1'`), `public/favicon.svg` a PNG ikony `192×192` + `512×512` pre natívnu inštaláciu na Android aj iOS.
- **Modularita:** Jasne oddelený rámec kufríka (menu, navigácia, nastavenia, zvuky) a samostatné moduly pre každú hru, aby bolo v budúcnosti jednoduché pridať ďalšie hry (napr. Pokojné bloky, Štyri v rade, Pexeso).

---

## 2. Estetika „bez dopamínového smogu“
- **Paleta „drevo, papier a prírodné farby“:** Teplé ľanové/krémové pozadie (`#F7F3EB`), jemné papierové karty (`#FFFDF9`), teplý tmavohnedý/bridlicový text (`#2F2A25`) a tlmené, ale jasne odlíšiteľné farby figúrok (terakota, šalviová zelená, horčicová, tlmená modrá, slivková, okrová, škoricová, petrolová).
- **Žiadny vizuálny stres:** Žiadne blikajúce konfety, trasenie obrazovky, časovače, počítadlá „životov“ ani agresívne červené chyby.
- **Pokojný zvuk (Web Audio API — `public/js/sound.js`):** Jemné drevené ťuknutie pri položení kameňa, mäkký tón pri nápovede a tichý príjemný marimbový akord pri výhre (globálny prepínač zvuku v hlavičke).
- **Dotykový komfort:** Veľké klikacie plochy, `touch-action: manipulation` (zákaz nechceného zoomu pri rýchlom ťukaní), pohodlné ovládanie na mobile na výšku (od 360 px šírky) aj na tablete/PC.
- **Voliteľná pripomienka pre oči:** Nenápadný prepínač v nastaveniach (predvolene vypnutý alebo nastaviteľný na 5 hier) — po odohraní 5 partií zobrazí milú pokojnú kartičku *"Super hra! Doprajme očiam chvíľku oddychu."* s jedným tlačidlom na zatvorenie.

---

## 3. Štruktúra projektu
- `wrangler.toml` — konfigurácia Cloudflare Workera pre statické súbory (`[assets] directory = "./public"`, `not_found_handling = "single-page-application"` alebo čistý routing) + Custom Domain `minihry.olexicak.link`
- `public/index.html` — jediný vstupný HTML súbor (čisté hash/view prepínanie medzi Menu a jednotlivými hrami, ideálne pre offline PWA)
- `public/manifest.webmanifest` — PWA manifest (`display: "standalone"`, `theme_color`, `background_color`, ikony)
- `public/sw.js` — Service Worker pre 100 % offline beh (precaching všetkých lokálnych assetov)
- `public/favicon.svg` — čistá vektorová ikonka (teplý drevený zaoblený štvorec s jednoduchým geometrickým motívom 3 hier)
- `public/icons/icon-192.png` a `public/icons/icon-512.png` — ostré PNG ikony pre Android/iOS inštaláciu
- `public/css/style.css` — responzívne štýly pre kufrík aj všetky 3 hry
- `public/js/app.js` — navigácia medzi menu a hrami, registrácia Service Workera, globálne nastavenia (zvuk, oddych pre oči), správa aktívnej hry
- `public/js/storage.js` — `localStorage` pre nastavenia, rozohrané partie a priebežné štatistiky (bez zbytočných rebríčkov)
- `public/js/sound.js` — syntetické jemné zvuky cez Web Audio API
- `public/js/icons-svg.js` — jednotná sada minimalistických SVG tvarov (lístok, hviezda, mesiac, kvietok, slnko, kvapka, trojuholník, X, O) používaná naprieč hrami
- `public/js/games/tictactoe-engine.js` — čistá herná logika Piškvorky+ a lokálny bot (bez DOM)
- `public/js/games/tictactoe-ui.js` — UI pre Piškvorky+
- `public/js/games/logik-engine.js` — čistá parametrická logika Logiku (3/4/5 pozícií, presné vyhodnotenie kolíkov, bez DOM)
- `public/js/games/logik-ui.js` — UI pre Logik (1 hráč aj 2 hráči)
- `public/js/games/sudoku-engine.js` — generátor a validátor pre Mini Sudoku `4×4` a `6×6` s overeným jedinečným riešením (bez DOM)
- `public/js/games/sudoku-ui.js` — UI pre Mini Sudoku (čísla aj symboly)
- `tests/games.test.mjs` — Node unit testy pre všetky 3 enginy
- `AGENTS.md`, `whatsnew.md`

---

## 4. Špecifikácia 3 úvodných hier

### Hra 1: Piškvorky+ (`tictactoe-engine.js`, `tictactoe-ui.js`)
- **Veľkosti dosky:** `3×3`, `5×5`, `7×7`.
- **Počet hráčov:**
  - **1 hráč (proti botovi):** 3 priateľské úrovne obtiažnosti:
    - *Korytnačka* (ľahká — občas spraví neoptimálny ťah, nechá dieťa vyhrať a učiť sa),
    - *Líška* (stredná — vyhráva a blokuje jasné hrozby),
    - *Sova* (ťažká — silná heuristika + Minimax s Alpha-Beta orezávaním, na 3×3 neporaziteľná, na 5×5/7×7 hľadá vidličky).
  - **2 hráči** na jednom zariadení.
  - **3 hráči** na jednom zariadení (dostupné pre `5×5` a `7×7`).
- **Cieľová výherná séria (inteligentné prednastavenie + možnosť zmeny):**
  - `3×3` → `3` v rade.
  - `5×5` (1–2 hráči) → `4` v rade; `5×5` (3 hráči) → prednastavene **`3` v rade** (s možnosťou prepnúť na `4`).
  - `7×7` (1–3 hráči) → `4` v rade (s možnosťou prepnúť na `3` alebo `5`).
- **Žetóny:** Každý hráč má vlastnú prírodnú farbu aj tvar — prepínač medzi **Prírodnými tvarmi** (lístok, hviezda, mesiac / kvietok) a **Klasikou** (`X`, `O`, `△`).
- **Pomôcky:** Tlačidlo **Krok späť** (v móde 1 hráča vráti posledný dvojťah dieťa + bot, v lokálnom móde posledný ťah), jemné zvýraznenie výhernej línie a tlačidlo **Hrať znova** (s prehodením začínajúceho hráča).

### Hra 2: Logik — Tajný kód (`logik-engine.js`, `logik-ui.js`)
Plne parametrický engine podľa `codeLength`, `colorCount`, `allowDuplicates` a `maxAttempts`:
- **3 režimy obtiažnosti:**
  1. **Štart:** `3` pozície, `5` farieb/tvarov, bez opakovania farieb, `8` pokusov.
  2. **Klasik:** `4` pozície, `6` farieb/tvarov, `10` pokusov (voliteľný prepínač opakovania farieb).
  3. **Veľký Logik:** `5` pozícií, `8` farieb/tvarov, `12` pokusov (voliteľný prepínač opakovania farieb).
- **1 alebo 2 hráči:**
  - **1 hráč:** Aplikácia vygeneruje tajný kód.
  - **2 hráči (na jednom zariadení):** Hráč 1 na samostatnej obrazovke tajne nakliká kód, klikne *„Skryť kód a podať mobil“* a Hráč 2 háda.
- **Prístupnosť a prehľadnosť:** Každá z 8 farieb má priradený vlastný jemný vnútorný SVG symbol (bodka, kruh, trojuholník, štvorec, hviezda, kosoštvorec, lístok, krížik), takže sa kamene nikdy nepletú.
- **Vyhodnotenie (`evaluateGuess(secret, guess)`):**
  - Presný štandard Mastermind/Logik (dvojkrokový algoritmus: najprv presné zhody `exact`, potom zhody farby na inom mieste `misplaced` zo zvyšných nesparovaných pozícií — musí 100 % správne spracovať duplicitné farby!).
  - Vizuálne zobrazenie: tmavý plný kolík = správna farba na správnom mieste, svetlý obrysový kolík = správna farba na inom mieste.
  - **Responzívny layout pre 5 pozícií na mobile (360 px):** Vyhodnocovacie kolíky vpravo od riadku zobraziť kompaktne v 2 malých radoch (napr. 3 hore + 2 dole pri dĺžke 5, 2+2 pri dĺžke 4), aby ostali hádacie kamene veľké a pohodlné na ťukanie prstom.
- **Ovládanie:** Ťuknutím na farbu v dolnej palete sa vyplní prvé voľné políčko v aktívnom riadku (alebo po kliknutí na konkrétne políčko sa prepíše to), tlačidlo **Vymazať krok** a **Skontrolovať**. Stručná jedno-riadková legenda vysvetľujúca plný a prázdny kolík priamo v hre.

### Hra 3: Mini Sudoku (`sudoku-engine.js`, `sudoku-ui.js`)
- **Veľkosti:**
  - **`4×4`** (bloky `2×2`, hodnoty `1–4`).
  - **`6×6`** (bloky `2×3`, hodnoty `1–6`).
- **Prepínač zobrazenia (kedykoľvek aj počas hry):** **Čísla** (`1–4` / `1–6`) vs. **Obrázky** (čisté SVG symboly: lístok, slnko, kvapka, hviezda, kvet, mesiac).
- **2 úrovne obtiažnosti:** *Ľahké* (viac zadaných políčok) a *Stredné*.
- **Generátor (`generateSudoku(size, difficulty)`):**
  - Vygeneruje platnú vyplnenú mriežku (backtracking s náhodným miešaním) a následne odoberá políčka len vtedy, ak má mriežka stále **jednoznačné (jediné) riešenie** (overené solverom počítajúcim riešenia do limitu 2). Vďaka malej veľkosti `4×4` a `6×6` je generovanie okamžité (< 10 ms).
- **Pokojné UX:**
  - Predvyplnené políčka sú vizuálne pevne odlíšené (jemne zafarbené pozadie, nemožno ich prepísať).
  - Pri vybraní políčka sa jemne podsvieti jeho riadok, stĺpec a blok.
  - Jemné, nestresujúce zvýraznenie duplikátu (napr. tlmený oranžový krúžok/rámik, žiadne červené blikanie ani mínusové body).
  - Tlačidlá **Krok späť**, **Vymazať políčko** a **Nápoveda** (doplní jedno správne prázdne políčko, keď sa dieťa zasekne).

---

## 5. Offline PWA detaily
- `public/sw.js` pri udalosti `install` uloží do cache všetky lokálne HTML, CSS, JS, SVG a PNG súbory. Pri `activate` zmaže staré verzie cache. Pri `fetch` najprv hľadá v cache a pri chybe siete sa spoľahlivo vráti lokálny obsah.
- V `AGENTS.md` explicitne uviesť pravidlo: **pri každej budúcej úprave kódu zvýšiť nielen `?v=` v `index.html`, ale aj `CACHE_NAME` v `public/sw.js`**, inak nainštalovaný mobil neuvidí novú verziu.
- Na úvodnej obrazovke (ak appka ešte nie je nainštalovaná a prehliadač vyvolá `beforeinstallprompt`) zobraziť nenápadné tlačidlo *„Nainštalovať na plochu“*.

---

## 6. Testovanie a hygiena kódu
- `tests/games.test.mjs`:
  - Piškvorky+: overiť detekciu výhry na `3×3`, `5×5`, `7×7` (vrátane 3 hráčov) a overiť, že bot *Sova* vždy vezme okamžitú výhru a zablokuje hrozbu.
  - Logik: overiť `evaluateGuess` pre dĺžky 3, 4 aj 5 vrátane záludných prípadov s opakujúcimi sa farbami (napr. secret `[0,0,1,2]`, guess `[0,1,0,0]` → `exact: 1, misplaced: 1`).
  - Mini Sudoku: overiť, že generátor pre `4×4` aj `6×6` (obe obtiažnosti) vracia platné mriežky bez konfliktov a s presne 1 jedinečným riešením.
- Cache-busting `?v=1` na všetkých lokálnych CSS/JS odkazoch v `index.html`.
- Žiadny mŕtvy/zakomentovaný kód.
- Overiť syntax všetkých `.js`/`.mjs` súborov cez `node --check` a spustiť `node tests/games.test.mjs`.
- Prísny zákaz spúšťania automatizovaného prehliadača alebo robenia screenshotov.