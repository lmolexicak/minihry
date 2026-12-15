# AGENTS.md — Minihry (`minihry.olexicak.link`)

## Architektúra a pravidlá projektu
- **Zero-build Vanilla stack:** Čisté HTML5, CSS3 a Vanilla JS (ES Modules) bez bundlera, frameworkov, externých fontov a CDN. Všetky zdroje musia byť lokálne v `public/` kvôli 100 % offline behu.
- **Hosting:** Cloudflare Workers + Static Assets (`wrangler.toml`, `[assets] directory = "./public"`), bez D1 a bez R2.
- **Oddelenie logiky a UI:** Herné enginy (`public/js/games/*-engine.js`) nesmú mať žiadne DOM závislosti, aby sa dali priamo testovať cez Node (`tests/games.test.mjs`).
- **Estetika bez dopamínového smogu:** Teplé prírodné farby (ľan, drevo, papier), žiadne časovače, blikanie, trasenie obrazovky ani agresívne červené chyby.

## Kritické pravidlo pre PWA cache a verzovanie
**Pri každej zmene kódu alebo statických súborov MUSÍŠ zvýšiť:**
1. `CACHE_NAME` v `public/sw.js` (napr. `'minihry-v1'` → `'minihry-v2'`),
2. query parameter `?v=` na všetkých lokálnych CSS/JS odkazoch v `public/index.html` (napr. `?v=1` → `?v=2`),
3. zoznam `PRECACHE_ASSETS` v `public/sw.js`, aby presne obsahoval všetky lokálne cesty vrátane rovnakého `?v=` query parametra ako v `public/index.html` (a ak pribudnú nové súbory alebo moduly, doplň ich tam tiež).

Bez zvýšenia `CACHE_NAME` v `public/sw.js` nainštalovaná PWA na mobile neuvidí novú verziu!

## Overenie pred commitom
1. Skontroluj syntax všetkých `.js` a `.mjs` súborov cez `node --check`.
2. Spusti unit testy enginov: `node tests/games.test.mjs`.
3. Uisti sa, že v kóde nezostal mŕtvy alebo zakomentovaný kód.
4. Doplň krátky záznam do `whatsnew.md`.
