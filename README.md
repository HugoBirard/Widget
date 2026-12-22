# Hypr / Adwaita Desktop Suite — Widgets, Stickers (1,77M+) & Visuel Multi-OS

Suite bureautique multi-OS (**Windows 11, Linux, macOS** + fallback **Web universel**) découpée en **3 modules indépendants** activables séparément depuis **Hypr Studio (`Alt+S`)**, le **Clock Hub** (clic sur l'horloge en haut) ou le **System Tray**.

---

## Points forts

### 1. Module **Widgets** (`9` widgets bureau synchronisés sur tous les bureaux virtuels)
1. **Horloge & Météo** — heure, date, météo locale + prévisions 5 jours (Open-Meteo, sans clé API).
2. **Musique / Spotify** — **2 modes interchangeables** :
   - **◉ Vinyle & Platine** : vinyle qui tourne, pochette **1000×1000 HD** (Deezer `cover_xl` / iTunes), bras de platine animé, anneau de progression circulaire, contrôles `⏮ ▶ ⏭`.
   - **♪ Lecteur Compact** : 4 styles de pochette (Vinyle, Pochette + Disque, Carrée, Aucune), barre & chrono réel, égaliseur audio 5 barres, fond ambiant flouté.
   - **Entièrement redimensionnable** (`80%` → `220%` dans le Studio, poignée coin bas-droit ou `Ctrl + Molette` en mode personnalisation) + contrôle natif Windows GSMTC / Linux `playerctl` / macOS AppleScript.
3. **Bourse & Crypto** — cours temps réel + courbes sparklines (Yahoo Finance & Binance).
4. **Monitoring PC** — CPU, RAM, OS & uptime.
5. **Notes & To-Do** — check-list persistante sur le bureau.
6. **Focus & Pomodoro** — minuteur 25 min / pause 5 min / chrono.
7. **Raccourcis Rapides** — tuiles web configurables (2 ou 3 colonnes).
8. **Objectif & Citation** — objectif du jour + citations inspirantes.
9. **Deadlines & Compteur** — comptes à rebours colorés (`J-X`, alertes urgentes).

**Personnalisation & Ergonomie :**
- **Mode fenêtre transparente** (`◌`) indépendant par widget (sans fond ni bordure).
- **7 thèmes visuels** (`Hyprland`, `Arcane`, `Tokyo Night`, `Adwaita`, `Glass`, `Cyber`, `Minimal`), 4 formes, 4 bordures, 3 échelles de texte, opacité réglable.
- **Profils de bureau** intégrés + sauvegarde/restauration de tes propres setups.
- **Mode Jeu automatique** (met en pause widgets & stickers pendant Valorant / Steam, **100 % compatible Riot Vanguard**) + **Grille magnétique** (`Snap-to-grid` 8 px).

---

### 2. Module **Stickers Pro & Catalogue Hybride `1 777 000+`**
- **Strictement click-through** en mode verrouillé (ne vole jamais le focus, invisible dans le dock/Alt+Tab, synchronisé sur tous les bureaux virtuels).
- **Catalogue hybride ultra-léger (~4,1 Mo sur disque)** :
  - **10 825 stickers indexés en français hors-ligne** : **B-SIDE LABEL** (`5 456`), **Valorant Sprays & Mascottes** (`1 872`), **Pokémon Pixel Art Animé Gen 1–9 & Shiny** (`1 674`), **Splatoon 3 Officiels** (`889`), **Street Art & Tags** (`934`).
  - **1 766 240+ stickers transparents fixes & animés en direct (7TV)** sans clé API, téléchargés automatiquement en local dans `~/Pictures/Stickers` dès le premier clic.
- **Smart Sticker Finder** :
  - Recherche bilingue **FR ↔ EN**, insensible aux accents et **tolérante aux fautes de frappe** (fusion locale + live automatique).
  - **5 Univers guidés** (*Populaires, Anime, Jeux, Humeurs, Styles*), filtre **Tous / Fixes / ⚡ Animés**, **Favoris (`♥`)** persistants, **Recherches récentes**, **`🎲 Surprends-moi`** et **loupe `🔍`** d'aperçu grand format.
- **Studio Pro 360° & Upscaler HD** :
  - **Rotation 360° fluide** (molette interactive au glisser ou `Molette` directement sur le bureau en mode édition).
  - **Redimensionnement jusqu'à `600 px`** (`S / M / L / XL / XXL`, poignée coin bas-droit ou `Ctrl + Molette` sur le bureau).
  - **Upscaler HD local progressif (`960–1024 px`)** ([upscale-sticker.ps1](src/electron/upscale-sticker.ps1)) : reconstruit automatiquement les PNG statiques < 960 px sans escalier + bouton `✨ Upscaler en HD` en 1 clic dans l'inspecteur.
  - **Contours organiques & couleurs libres** : *Sans contour, Contour Blanc, Vinyle + Ombre, Contour Couleur (8 pastilles + roue libre), Contour Sombre, Badge Verre*, lueur néon optionnelle, 10 animations, miroir H/V, masques de recadrage et mode réactif à la musique.

---

### 3. Module **Visuel** (Passerelle Fedora / Hyprland sous Windows 11)
- Active/désactive indépendamment la couche visuelle **Seelen UI** (`Switch-Rendu.ps1 -Module visuel`) sans toucher aux widgets ni aux stickers.

---

## Architecture

```text
Widget/
├── src/
│   ├── modules/
│   │   ├── widgets/index.js          # Cycle de vie des 9 widgets (taille, sync, transparence)
│   │   ├── stickers/index.js         # Cycle de vie stickers + import catalogue + upscale HD
│   │   ├── gamemode/index.js         # Détection automatique jeux (Valorant / Steam…)
│   │   └── visuel/index.js           # Passerelle Module Visuel Fedora / Hyprland
│   ├── electron/
│   │   ├── main.js                   # Orchestrateur Electron, IPC, Tray, --open-studio, Z-order
│   │   ├── preload.js                # Bridge contextIsolation sécurisé
│   │   ├── win-desktop-pin.ps1       # Ancrage Progman + watcher kernel multi-bureaux Win 11
│   │   └── upscale-sticker.ps1       # Upscaler HD progressif Bicubic + Unsharp (960-1024 px)
│   ├── renderer/
│   │   ├── app.js                    # Rendu des 9 widgets, stickers bureau & mode web
│   │   ├── stickers.js               # 30 SVG vectoriels + moteur contour SVG / HD / animations
│   │   ├── studio.js                 # Hypr Studio (Styles, Widgets, Sticker Finder 1,77M+, 360°)
│   │   └── styles.css                # Thèmes, mise à l'échelle responsive, Finder & Lightbox
│   ├── shared/
│   │   ├── widget-registry.js        # Source de vérité unique des 9 widgets & profils
│   │   ├── config.js                 # Persistance atomique JSON (favoris, profils, positions)
│   │   ├── sticker-catalog.js        # Moteur hybride 1,77M+ (FR/EN, fuzzy, 5 univers, live 7TV)
│   │   ├── sticker-catalog.json      # Index français local (10 825 stickers, 4,1 Mo)
│   │   ├── media.js                  # GSMTC / playerctl / AppleScript + pochettes 1000px HD
│   │   ├── finance.js                # Cours bourse & crypto + sparklines
│   │   ├── weather.js                # Météo & prévisions 5 jours (Open-Meteo)
│   │   └── system.js                 # Métriques CPU / RAM / Uptime
│   └── web/server.js                 # Serveur HTTP universel (parité API complète sans Electron)
├── scripts/                          # Générateurs & traducteurs du catalogue français
└── tests/suite.test.js               # Suite de tests automatisés (Node test runner)
```

---

## Raccourcis clavier & gestes

| Action | Raccourci / Geste |
| :--- | :--- |
| Ouvrir **Hypr Studio** | `Alt + S` (ou clic sur l'horloge → **Hypr Studio**) |
| **Aperçu** à travers toutes les fenêtres | `Alt + W` |
| Basculer **Hyprland ↔ Windows** (avec Install) | `Ctrl + Alt + F` |
| Pivoter un sticker sur le bureau (mode édition) | `Molette` (`±5°`) · `Shift + Molette` (`±15°`) |
| Redimensionner sticker ou Musique (mode édition) | `Ctrl + Molette` ou poignée coin bas-droit |

---

## Lancement & Tests

```bash
npm install
npm start       # Application Desktop Electron (Windows / Linux / macOS)
npm run web     # Mode Dashboard Web universel (http://127.0.0.1:4173)
npm test        # Lance la suite complète de tests (7/7)
```
