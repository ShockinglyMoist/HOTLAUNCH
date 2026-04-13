# HOTLAUNCH

Your daily launchpad. A zero-dependency bookmark dashboard you can customize for any workflow and deploy anywhere — including air-gapped networks with no internet access.

## What is it?

A single HTML file that organizes your bookmarks into draggable widget columns. No build step, no backend, no frameworks, no internet required. Open `index.html` in a browser and you're running.

## Features

- **Drag-and-drop widgets** — click and drag any widget to reorder or move between columns
- **7 built-in themes** — Cyberpunk, Classic Dark, Matrix, Amber Terminal, Midnight, Arctic, and Hot Dog Stand
- **Per-widget customization** — individual background color, background image, and text color per widget
- **Widget menus** — add bookmarks, sort, export, rename, customize background, delete
- **Bookmark context menus** — right-click any bookmark to edit, change icon, copy link, duplicate, or delete
- **Widget export/import** — share widgets as JSON files (works completely offline via file system)
- **Full dashboard backup** — export everything (widgets, layout, theme, styles) as a single JSON file
- **Collapsible widgets** — click any widget header to collapse/expand
- **Per-widget search** — filter bookmarks within each widget
- **Global search** — search bar filters ALL bookmarks across all widgets
- **Keyboard shortcuts** — `/` to search, `Escape` to close/reset, `Ctrl+E` collapse all, `Ctrl+Shift+E` export
- **Layout persistence** — column order, widget positions, collapse states, and theme selection saved to localStorage
- **Responsive grid** — 4 columns on wide screens, 2 on medium, 1 on mobile

## Getting Started

1. Download and extract the zip (or clone this repo)
2. Open `index.html` in any browser
3. Replace the placeholder bookmarks with your own links (right-click any bookmark to edit, or use the widget menu to add new ones)
4. Pick a theme from the dropdown in the header
5. Customize individual widgets via the three-dot menu (background, colors)

That's it. No `npm install`, no build, no server.

## Directory Structure

```
HOTLAUNCH/
  index.html          ← open this
  fonts/              ← vendored fonts (offline-safe)
  backgrounds/        ← drop your background images here
```

## Customization

### Adding bookmarks

Each bookmark is an `<a>` tag inside a `.bookmarks-list` div:

```html
<a href="https://example.com" target="_blank" rel="noopener noreferrer" class="bookmark" data-name="Example Site">
    <div class="bookmark-icon" style="background: hsl(200, 70%, 45%);">EX</div>
    <span class="bookmark-link">Example Site</span>
</a>
```

### Adding widgets

Create a new `.widget` div inside any `.column` div. Follow the existing HTML structure for the header, body, search input, and bookmarks list.

### Sharing widgets

Use the three-dot menu on any widget and click **Export widget** to download it as a JSON file. Anyone else can import that file using the **+ Import Widget** button at the bottom of any column. No cloud, no account — just files.

### Creating themes

Themes are defined in the `themes` object in the JavaScript section. Each theme is a set of CSS custom property overrides. Copy an existing theme, change the values, and add it to the `<select>` dropdown.

## Air-gapped / offline deployment

This tool was designed to run on networks with no internet access (including SCIF/classified environments):

- All CSS and JS are inline (zero CDN dependencies)
- Fonts are vendored locally in the `fonts/` directory (no Google Fonts CDN)
- Widget backgrounds load from the local `backgrounds/` directory
- Widget sharing uses local JSON files, not cloud sync
- Theme and layout persistence use localStorage (browser-local, no network calls)
- No external API calls anywhere in the codebase

To deploy: copy the entire `HOTLAUNCH/` folder to the target machine and open `index.html`. Done.

## License

MIT
