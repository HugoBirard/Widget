# Adwaita Desktop Widgets

Widgets de bureau **cross-platform** inspirés du design **Fedora / GNOME Adwaita Dark** (avec thème clair inclus), conçus pour tourner sur un **maximum d'OS** sans clé API et sans dépendances natives C++.

## OS supportés

| OS | Mode Desktop natif (`npm start`) | Mode Web universel (`npm run web`) |
| --- | --- | --- |
| **Windows 10 / 11** | ✅ Fenêtres transparentes sans bordure + Tray + Mode Jeu (`.exe`) | ✅ Navigateur / Lively Wallpaper |
| **Linux (Fedora, Ubuntu, Arch, Debian…)** | ✅ X11 & Wayland + Tray (`.AppImage`, `.rpm`, `.deb`) | ✅ Navigateur |
| **macOS (Intel & Apple Silicon)** | ✅ Barre de menus + tous espaces de travail (`.dmg`) | ✅ Navigateur |
| **ChromeOS / FreeBSD / Raspberry Pi / SteamOS** | — | ✅ `node src/web/server.js` (0 dépendance !) |

## Widgets inclus

- 📈 **Bourse, ETF & Crypto en direct** : cours temps réel via Yahoo Finance (sans clé API), variation journalière, mini-graphiques SVG (*sparklines*), ajout/suppression directe de n'importe quel ticker (`NVDA`, `AAPL`, `CW8.PA`, `^GSPC`, `^FCHI`, `BTC-USD`…).
- 🕐 **Horloge & Météo** : horloge numérique + date en français + météo en direct via Open-Meteo (ville modifiable en 1 clic, sans clé API).
- 🖥️ **Monitoring Système** : détection automatique de l'OS (Windows 11, Fedora, Ubuntu, macOS…), charge CPU, mémoire RAM et Uptime en pur Node.js.
- 📝 **Notes & To-Do rapide** : tâches et mémos sauvegardés automatiquement en local.
- 🎮 **Icône barre système + Mode Jeu** : active/masque chaque widget individuellement, change le thème (Hyprland Dark / Light), ou met tous les widgets en pause en 1 clic avant une partie (ex. Valorant).
- 📌 **Collés strictement au fond d'écran** : les widgets restent derrière toutes vos fenêtres ouvertes (Windows `HWND_BOTTOM` / Linux `desktop`).
- 👁 **Raccourci d'aperçu global `Alt + W`** : affiche instantanément les widgets par-dessus n'importe quelle page ou application ouverte ; rappuyez sur `Alt + W` pour les renvoyer sur le fond d'écran.
- 🔒 **Verrouillés par défaut + Mode modification** : impossible de déplacer/redimensionner par accident hors du *Mode modification*.
- 🎨 **Studio de personnalisation en direct** : 5 styles visuels (*Hyprland Néon*, *Fedora Adwaita*, *Frosted Glass*, *Cyber Terminal*, *Minimaliste*), 4 formes (*Arrondi*, *Galet*, *Carré*, *Biseauté Cyber*), opacité, couleur d'accent et options d'affichage détaillées par widget.
- ✨ **Créateur de Stickers bureau (fixes ou animés)** : importe tes propres images / **GIF animés / WebP / PNG / SVG**, crée des stickers texte/emoji ou choisis parmi les stickers vectoriels animés intégrés (*Cristal Néon*, *Chat Cyber*, *Planète Saturne*, *Vinyle Lo-Fi*, *Emblème Hypr*, *Sakura*, *Fantôme Pixel*) avec 6 animations (`Fixe`, `Lévitation`, `Pulsation`, `Rotation`, `Balancement`, `Halo néon`).

## Lancer en local

### 1. Mode Desktop natif (Windows, Linux, macOS)
```bash
npm install
npm start
```

### 2. Mode Web universel (0 dépendance, n'importe quel OS avec Node.js)
```bash
npm run web
# Puis ouvre http://127.0.0.1:4173
```

## Compiler les installateurs par OS

```bash
npm run build:win     # Windows (.exe NSIS + Portable)
npm run build:linux   # Linux (.AppImage, .rpm pour Fedora, .deb pour Ubuntu)
npm run build:mac     # macOS (.dmg + .zip)
```

Un workflow GitHub Actions (`.github/workflows/build.yml`) est également inclus pour compiler automatiquement les binaires Windows, Linux et macOS.

## Emplacement de la configuration

- **Windows** : `%APPDATA%\adwaita-widgets\config.json`
- **Linux** : `~/.config/adwaita-widgets/config.json`
- **macOS** : `~/Library/Application Support/adwaita-widgets/config.json`
