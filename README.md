# HOTLAUNCH

Your daily launchpad. A zero-dependency bookmark dashboard you can customize for any workflow and deploy anywhere — including air-gapped networks with no internet access.

## What is it?

A single HTML file that organizes your bookmarks into draggable widget columns. No build step, no backend, no frameworks, no internet required. Open `index.html` in a browser and you're running.

## Features

- **Drag-and-drop widgets** — click and drag any widget to reorder or move between columns
- **7 built-in themes** — Cyberpunk, Classic Dark, Matrix, Amber Terminal, Midnight, Arctic, and Hot Dog Stand
- **Widget export/import** — share widgets as JSON files (works completely offline via file system)
- **Collapsible widgets** — click any widget header to collapse/expand
- **Per-widget search** — filter bookmarks within each widget
- **Widget menus** — right-click context menus on bookmarks, three-dot menus on widgets (sort, export, open all links, delete)
- **Layout persistence** — column order, widget positions, collapse states, and theme selection saved to localStorage
- **Responsive grid** — 4 columns on wide screens, 2 on medium, 1 on mobile

## Getting Started

1. Clone or download this repo
2. Open `index.html` in any browser
3. Replace the placeholder bookmarks with your own links
4. Pick a theme from the dropdown in the header

That's it. No `npm install`, no build, no server.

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

This tool was designed to run on networks with no internet access. Everything is self-contained in a single file:

- All CSS and JS are inline (no CDN dependencies)
- Google Fonts are referenced but fall back gracefully to system fonts when offline
- Widget sharing uses local JSON files, not cloud sync
- Theme and layout persistence use localStorage (browser-local, no network calls)

To deploy: copy `index.html` to the target machine. Done.

## License

MIT
