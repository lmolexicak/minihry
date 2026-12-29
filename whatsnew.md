# Čo je nové — Minihry

- **v1.3.0 (2026-12-29):** Pridaná 6. hra **Mankala (Kalah)** s responzívnou doskou (vertikálna na mobile, horizontálna na desktope), krokovým rozosievaním kamienkov, pravidlami extra ťahu a zajatia, Minimax botom (*Ľahký* / *Ťažký*), režimom pre 2 hráčov a stručnými pravidlami.

- **v1.2.0 (2026-12-29):** Pridaná 5. hra **Bodky a štvorčeky** (mriežky 4×4 a 6×6) s interaktívnou SVG plochou a širokými dotykovými zónami pre mobil, režimom proti botovi (*Ľahký* / *Ťažký*) aj pre 2 hráčov, jemným zvýraznením posledného ťahu a stručnými pravidlami.

- **v1.1.2 (2026-12-25):** Pridané jemné pokojné animácie pohybu, kladenia a odoberania kolíkov a tichá stopa posledného ťahu v hre **Mlyn** (vrátane plynulého dvojfázového tempa bota pri mlyne a podpory `prefers-reduced-motion`).

- **v1.1.1 (2026-12-25):** Pridaný celoaplikáčny **Tmavý režim** s teplou prírodnou paletou, prepínateľný priamo v hornej lište (ikona mesiac/slnko) aj v nastaveniach kufríka.

- **v1.1.0 (2026-12-25):** Pridaná 4. hra **Mlyn** (9 kolíkov) s interaktívnou SVG doskou (vzhľad *Tmavý orech* aj *Svetlý*), 3 fázami hry vrátane voliteľného skákania pri 3 kolíkoch, ochranou mlyna, režimom 1 hráč (bot *Korytnačka* / *Líška* / *Sova*) aj 2 hráči, krokom späť a stručnými pravidlami.

- **v1.0.4 (2026-12-22):** Vylepšenie hry **Mini Sudoku**: neutrálne zapisovanie symbolov bez zeleného potvrdzovania, kontrola pravidiel podľa obtiažnosti (*Ľahké* zvýrazní obe kolidujúce bunky, *Stredné* funguje ako čistý papier s tlačidlom **Skontrolovať** a automatickou kontrolou po doplnení posledného políčka) a 2-kroková **Nápoveda** pre presne 1 políčko.

- **v1.0.3 (2026-12-16):** Oprava geometrie mriežky v hre **Mini Sudoku** (`4×4`, `6×6`) pridaním pevných riadkových a stĺpcových stôp (`minmax(0, 1fr)`), aby sa prázdne riadky nesploštili.

- **v1.0.2 (2026-12-15):** Oprava Service Workera (`public/sw.js`) proti chybe `ERR_FAILED` pri navigácii na Cloudflare Workers Static Assets (odstránenie `/index.html` z precache, network-first pre navigáciu a očistenie presmerovaných odpovedí).
- **v1.0.1 (2026-12-15):** Oprava geometrie mriežky v hre **Piškvorky+** (`3×3`, `5×5`, `7×7`), aby sa bunky, riadky ani stĺpce po položení žetónu nerozťahovali a zachovali si pevný štvorcový tvar.
- **v1.0 (2026-12-15):** Prvé vydanie offline PWA herného kufríka **Minihry** (`minihry.olexicak.link`) s tromi pokojnými hrami: **Piškvorky+** (`3×3`, `5×5`, `7×7`, 1–3 hráči, bot Korytnačka/Líška/Sova), **Logik — Tajný kód** (3/4/5 pozícií, 1–2 hráči, tvarové symboly) a **Mini Sudoku** (`4×4` a `6×6`, čísla aj obrázkové symboly, garantované jediné riešenie), vrátane jemných Web Audio zvukov, voliteľnej pripomienky oddychu očí a 100 % offline Service Workera.
