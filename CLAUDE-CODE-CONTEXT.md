# HOTLAUNCH — Project Context for Claude Code

## What is this?

HOTLAUNCH is a single-file (index.html) bookmark dashboard — a customizable start page where users organize links into widget columns for their daily workflow. Think start.me but fully self-contained, offline-capable, and deployable on air-gapped networks (including Top Secret military/gov networks with zero internet access).

**Repo:** https://github.com/ShockinglyMoist/HOTLAUNCH

The internal coverterm is HOLA (HO from Hot + LA from Launch).

## Architecture

Multi-file layout, designed for extract-and-run deployment:
```
HOTLAUNCH/
  index.html          (main file — inline CSS + JS)
  fonts/              (vendored Google Fonts — woff2)
  backgrounds/        (user background images go here)
```
No build step, no dependencies, no package.json, no frameworks. Open `index.html` in a browser.

### CSS (top of file)
- Local @font-face declarations loading from fonts/ directory (Share Tech Mono + IBM Plex Sans) with system font fallbacks
- CSS custom properties in `:root` control the entire visual theme — colors, fonts, radii, shadows
- Accent colors use RGB component variables (`--accent-r`, `--accent-g`, `--accent-b`) so rgba() values can reference them dynamically
- Responsive grid: 4 columns > 1200px, 2 columns > 768px, 1 column below
- Widget fade-in animation with staggered delays on page load

### HTML (middle of file)
- Sticky header with avatar, title, search input, theme picker dropdown, and nav tabs
- Central search bar (Google search integration)
- 4-column CSS Grid layout, each column contains widgets
- 14 widgets with ~142 bookmarks (currently OSINT-themed placeholder content — users replace these with their own links)
- Each widget has: collapsible header with chevron, three-dot menu button, filter search input, bookmarks list
- "+ Import Widget" button at the bottom of each column

### JavaScript (bottom of file)
Key systems:
- **Widget search/filter** — per-widget input filters bookmarks by text match
- **Global search** — central search bar filters ALL bookmarks across widgets (Escape to reset)
- **Collapse/expand** — click title area to toggle, saves state
- **Widget menus** — dynamically created on first click, includes: Add bookmark (or Edit text), Open all links, Sort bookmarks, Export widget, Rename, Background, Delete widget
- **Bookmark context menus** — right-click any bookmark for: Open, Edit, Change icon, Copy link, Duplicate, Delete (all functional)
- **Per-widget customization** — each widget supports individual background color, background image (from backgrounds/ folder), and text color. Stored in localStorage key `'hotlaunch-widget-styles'`
- **Drag and drop** — HTML5 drag API, widgets can be reordered within and across columns
- **Board persistence** — `commit(message, undo)` runs after every content change and saves the whole board (`readBoard()`) to localStorage key `'hotlaunch-board'`. `renderBoard()` puts one back. The HTML stays the source until the first change; `builtInId` notices when the HTML changes later
- **Two tabs** — `saveBoard()` refuses to overwrite a board that another tab saved first, and reloads it instead
- **Layout persistence** — `saveLayout()` / `restoreLayout()` keep widget order and collapse state in `'startme-layout'` for pages with no saved board
- **Theme engine** — `applyTheme(name)` sets CSS custom properties on `:root`, persists to localStorage key `'startme-theme'`
- **Widget export** — `exportWidget(widget)` serializes bookmarks to JSON, triggers file download
- **Widget import** — `importWidget(column)` opens file picker for .json, checks it with `cleanWidget()`, builds it with `buildWidget()`
- **Files are untrusted** — anything from a file goes through `cleanWidget()` / `cleanBoard()` / `cleanHtml()` before it is built
- **Board dialog** — `showBoardModal()`: page title, backup, restore, browser bookmark import, start empty, back to the HTML
- **Full dashboard export** — `exportFullDashboard()` exports everything (widgets, layout, theme, styles) as JSON backup, and `restoreBackup()` reads it, including version 2 files
- **Keyboard shortcuts** — `/` or `Ctrl+K` (search), `Escape` (close/reset), `Ctrl+E` (collapse all), `Ctrl+Shift+E` (export dashboard)
- **`attachWidgetListeners(widget)`** — reusable function that wires up all event listeners for a widget (collapse, menu, search, context menu). Used for both initial widgets and dynamically imported ones.
- **Security** — `escapeHtml()`, `escapeAttr()`, `isSafeUrl()` prevent XSS. DOM construction used instead of innerHTML for user data. URL protocol validation blocks `javascript:` URLs.

### Theme System
7 themes defined in a `themes` JS object, each is a complete set of CSS variable overrides:
- **Cyberpunk** (default) — dark base #0a0a0f, neon cyan #00ffd5 accents, Share Tech Mono headers
- **Classic Dark** — original start.me look, neutral grays, Segoe UI
- **Matrix** — black/green terminal, full monospace
- **Amber Terminal** — warm amber monochrome, retro CRT
- **Midnight** — deep navy, soft blue accents, rounded cards
- **Arctic** — light theme, white cards, blue accents
- **Hot Dog Stand** — Windows 3.1 tribute, yellow background, red cards, white text, 0px border-radius

Adding a theme = add an entry to the `themes` object + add an `<option>` to the `#themePicker` select element.

## Design Philosophy

The frontend-design skill was applied to this project. The aesthetic direction is cyberpunk terminal for the default theme, but the theme system means users can switch to whatever suits them. Key principles followed:
- Distinctive typography (not generic system fonts)
- Cohesive color systems via CSS variables
- Atmospheric backgrounds (scanline texture, radial gradient overlays)
- Intentional motion (staggered widget fade-in, hover glow effects)
- Every visual property is theme-aware via CSS custom properties

## Key Constraints

1. **Must remain a single file** — no splitting CSS/JS into separate files
2. **Must work fully offline** — no CDN dependencies, no API calls, no cloud anything
3. **Air-gapped network deployment** — all sharing is via JSON file export/import, never cloud
4. **Font fallbacks required** — Google Fonts are nice-to-have but system fonts must work when offline
5. **localStorage for persistence** — wrapped in try/catch for environments where it's unavailable
6. **The current OSINT bookmarks are placeholders** — users will replace all links with their own. The tool is field-agnostic.

## What's Been Done

- Full replica of start.me layout and functionality
- All 142 original bookmarks preserved with real URLs
- Drag-and-drop widget reordering with layout persistence
- Offline widget sharing (JSON export/import)
- 7-theme system with localStorage persistence
- Responsive 4/2/1 column grid
- Widget menus, bookmark context menus, per-widget search
- Staggered fade-in animation
- Container max-width increased to 1800px for ultrawide monitors

## What's Next (potential roadmap)

- Custom theme creator (color picker UI instead of editing JS)
- Additional nav tab pages (currently tabs exist but don't filter content)
- Favicon fetching (when online) instead of letter-based icon placeholders
- Multiple dashboard profiles/pages
