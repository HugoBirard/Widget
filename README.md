# Hypr / Adwaita Desktop Suite — Architecture en 3 Modules Indépendants

Suite bureautique multi-OS (Windows 11, Linux, macOS) découpée en **3 modules totalement indépendants**, chacun activable et désactivable séparément depuis le **Hypr Studio (`Alt+S`)**, le **Clock Hub** (clic sur l'horloge en haut au centre), ou le **System Tray**.

---

## Architecture des 3 Modules

```text
Widget/
├── src/
│   ├── modules/
│   │   ├── widgets/index.js       # MODULE 1 — Widgets bureau (7 modules)
│   │   ├── stickers/index.js      # MODULE 2 — Stickers décoratifs (30 SVG + GIF + Texte)
│   │   └── visuel/index.js        # MODULE 3 — Passerelle Visuel Fedora / Hyprland (Windows)
│   ├── electron/
│   │   ├── main.js                # Orchestrateur Electron + IPC + Tray + raccourcis
│   │   ├── preload.js             # Bridge sécurisé contextIsolation
│   │   └── win-desktop-pin.ps1    # Ancrage Progman + watcher kernel multi-bureaux Windows 11
│   ├── renderer/
│   │   ├── app.js                 # Rendu des 7 widgets + mode dashboard web
│   │   ├── stickers.js            # Bibliothèque 30 stickers dual-tone + 5 finitions + 10 animations
│   │   ├── studio.js              # Hypr Studio (contrôle des 3 modules, styles, créateur Pro)
│   │   └── styles.css             # 7 styles visuels, 4 formes, bordures néon, échelle texte
│   ├── shared/
│   │   ├── config.js              # Persistance JSON (modules, widgets, stickers, apparence)
│   │   ├── finance.js             # Cours bourse & crypto (Yahoo spark + Binance)
│   │   ├── weather.js             # Météo Open-Meteo (sans clé API)
│   │   └── system.js              # Monitoring CPU / RAM / Uptime
│   └── web/server.js              # Mode serveur web universel (fallback sans Electron)
```

### 1. Module **Visuel** (Fedora / Hyprland)
- **Rôle** : Interface Seelen UI standalone (`v2.8.13`), barre supérieure façon Waybar avec horloge cliquable toujours visible sur le bureau, dock centré, menu d'applications trié en 6 dossiers, curseurs Bibata Modern Classic, police Inter, **100 % compatible Riot Vanguard / Valorant** (mode utilisateur uniquement).
- **Contrôle indépendant** :
  - `Switch-Rendu.ps1 -TargetMode fedora|windows -Module visuel` (bascule uniquement le visuel sans toucher aux widgets ni aux stickers).
  - `Switch-Rendu.ps1 -TargetMode fedora|windows -Module all` ou **`Ctrl + Alt + F`** (bascule complète avec écran de chargement animé 60 FPS).

### 2. Module **Widgets** (`src/modules/widgets/`)
- **Rôle** : 7 widgets bureau collés au fond d'écran (`Progman`), synchronisés sur tous les bureaux virtuels Windows 11 :
  1. **Horloge & Météo**
  2. **Bourse & Crypto** (sparklines temps réel)
  3. **Monitoring PC** (CPU / RAM / Threads / Uptime)
  4. **Notes & To-Do**
  5. **Focus & Pomodoro** (Focus 25m / Pause 5m / Chrono)
  6. **Raccourcis Rapides** (tuiles web configurables 2 ou 3 colonnes)
  7. **Objectif & Citation** (objectif coché du jour + citations)
- **Personnalisation** : 7 styles (`Hyprland`, `Arcane`, `Tokyo Night`, `Adwaita`, `Glass`, `Cyber`, `Minimal`), 4 formes, 4 bordures, 3 tailles de texte, palettes prêtes à l'emploi.
- **Activation indépendante** : `config.modules.widgets` (ON/OFF sans affecter ni les stickers ni le visuel).

### 3. Module **Stickers** (`src/modules/stickers/`)
- **Rôle** : Décorations bureau **strictement click-through** en mode verrouillé (ne volent jamais le focus, invisibles dans le dock/Alt+Tab, synchronisées sur tous les bureaux virtuels).
- **Studio Pro (`Alt+S`)** : 30 stickers vectoriels dual-tone (Arcane, HUD Sci-Fi, Musique, Japonais, Gaming, Minimal), import d'images/GIF animés, badges texte néon, 5 finitions (dont *Autocollant Vinyle Blanc*), 10 animations, miroir, opacité, lueur et vitesse.
- **Activation indépendante** : `config.modules.stickers` (ON/OFF sans affecter ni les widgets ni le visuel).

---

## Raccourcis clavier
| Raccourci | Action |
| :--- | :--- |
| `Ctrl + Alt + F` | Basculer tout entre **Hyprland** et **Windows initial** (écran animé) |
| `Alt + S` | Ouvrir **Hypr Studio** (3 modules, styles, créateur de stickers) |
| `Alt + W` | **Aperçu** : voir widgets & stickers à travers toutes les fenêtres |
| `Win` | Ouvrir le **Menu Applications** trié en dossiers |

## Lancement
```bash
npm install
npm start       # Mode Desktop Electron (Windows / Linux / macOS)
npm run web     # Mode Dashboard Web universel (http://localhost:4173)
```
