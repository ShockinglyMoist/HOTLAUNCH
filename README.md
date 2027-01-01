# HOTLAUNCH

Your daily launchpad. A zero-dependency bookmark dashboard you can customize for any workflow and deploy anywhere — including air-gapped networks with no internet access.

## What is it?

A single HTML file that organizes your bookmarks into draggable widget columns. No build step, no backend, no frameworks, no internet required. Open `index.html` in a browser and you're running.

## Features

- **Everything is saved** — bookmarks, widgets, titles, layout and theme stay in your browser after you close the page
- **Drag and drop** — move widgets between columns, and bookmarks within and between widgets
- **Browser bookmark import** — turn the bookmark file your browser exports into widgets, one for each folder
- **Undo** — after deleting, sorting, importing or restoring
- **7 built-in themes** — Cyberpunk, Classic Dark, Matrix, Amber Terminal, Midnight, Arctic, and Hot Dog Stand
- **Per-widget customization** — individual background color, background image, and text color per widget
- **Text notes** — widgets that hold text, with bold and links
- **Widget menus** — add bookmarks, sort, export, rename, customize background, delete
- **Bookmark context menus** — right-click any bookmark to edit, change icon, copy link, duplicate, or delete
- **Widget export/import** — share widgets as JSON files (works completely offline via file system)
- **Full dashboard backup** — save and restore everything (widgets, layout, theme, styles) as a single JSON file
- **Collapsible widgets** — click any widget header to collapse/expand
- **Per-widget search** — filter bookmarks within each widget
- **Global search** — search bar filters ALL bookmarks across all widgets
- **Keyboard shortcuts** — `/` to search, `Escape` to close/reset, `Ctrl+E` collapse all, `Ctrl+Shift+E` save a backup
- **Responsive grid** — 4 columns on wide screens, 2 on medium, 1 on mobile

## Getting Started

1. Download and extract the zip (or clone this repo). Keep the files together in one folder.
2. Open `index.html` in any current browser (Chrome, Edge or Firefox).
3. Pick where to start: **Start empty**, **Import browser bookmarks**, **Restore a backup**, or keep the samples. The samples are internet links, so most won't open on a closed network.
4. Add your own links with the three-dot menu on a widget. Right-click a bookmark to change it.
5. Pick a theme in the header, and open **⚙ Board** to change the page title and save a backup.

That's it. No `npm install`, no build, no server.

### Typing addresses

| You type | It opens |
|---|---|
| `wiki.example.com` or `wiki/start` | `http://` is added for you. Type `https://` if your site needs it. |
| `\\server\share` or `C:\docs\guide.pdf` | The file or share. Browsers only allow this when HOTLAUNCH itself is opened as a file, not from a web server. |
| `./guides/start.html` | A file next to `index.html` |

### Bringing your browser's bookmarks

1. Export them to an HTML file: in the bookmark manager of Chrome or Edge, or in Firefox under Bookmarks > Manage Bookmarks > Import and Backup.
2. In HOTLAUNCH, open **⚙ Board > Import browser bookmarks** and choose that file.
3. Pick the folders you want. Each becomes a widget.

## Backup and moving to another computer

Your changes live in one browser on one computer. They don't follow you, and they're lost if the browser is set to clear its data when it closes, or if you use a private window.

- **Save:** ⚙ Board > **Save backup** downloads `hotlaunch-backup-<date>.json`.
- **Restore:** ⚙ Board > **Restore backup** on the other computer, then choose that file. It replaces what is on the page, and you can undo it.
- **Share a ready-made page with your team:** set it up once, save a backup, and hand out the backup file with the HOTLAUNCH folder.
- **Not in the backup:** the pictures in `backgrounds/`. Copy that folder yourself.

Web addresses can be sensitive. Treat a backup file with the same care as the links inside it.

## Directory Structure

```
HOTLAUNCH/
  index.html          ← open this
  fonts/              ← vendored fonts (offline-safe)
  backgrounds/        ← drop your background images here
  SHA256SUMS          ← checksums, to confirm nothing changed on the way
```

## Customization

You can do all of this on the page. To build your links into `index.html` itself, for example to host one page for a team, edit the HTML as shown below. The page uses its own HTML until someone changes a bookmark. From then on that person sees their saved copy, and is told once when the HTML changes. **⚙ Board > Use the page's own bookmarks** goes back to the HTML.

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

Files from other people are checked when they're opened: links that could run code are left out, text keeps only plain formatting, and pictures can't load from another machine.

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
- A content security policy in the page tells the browser to block every web request to another machine, so you don't have to take the line above on trust. When the page is opened as a file, that policy still allows local files, so the page itself refuses pictures from network shares

**As a file:** copy the entire `HOTLAUNCH/` folder to the target machine and open `index.html`.

Chrome and Edge keep one set of changes for every copy opened as a file on that computer, so two HOTLAUNCH folders show the same bookmarks. Firefox keeps them apart by location. To use a new version, replace the files in the same folder.

**On a web server:** copy the same folder to any static web server. Each person's changes stay in their own browser. A new web address starts fresh, so save a backup before you move the page.

### Checking the files after the transfer

Before you carry the zip over, write down its SHA-256 from the release page. On the closed network, compare it, then check the extracted files from inside the `HOTLAUNCH` folder.

Linux and macOS:

```
sha256sum HOTLAUNCH.zip          # macOS: shasum -a 256 HOTLAUNCH.zip
sha256sum -c SHA256SUMS          # macOS: shasum -a 256 -c SHA256SUMS
```

Windows PowerShell:

```
Get-FileHash HOTLAUNCH.zip
Get-Content SHA256SUMS | ForEach-Object { $hash, $file = $_ -split '\s+', 2; if ((Get-FileHash $file).Hash -eq $hash) { "OK       $file" } else { "CHANGED  $file" } }
```

`SHA256SUMS` travels in the same zip, so it catches damage, not tampering. Only the zip's own hash, taken from the release page, can show that nobody swapped the whole set. After you edit `index.html`, its line reads as changed. That's expected.

## For maintainers

After changing a file that ships, refresh the checksums, run the tests, then build the zip:

```
sha256sum index.html README.md LICENSE fonts/* backgrounds/.gitkeep > SHA256SUMS
npm install --no-save jsdom && node --test tests/board.test.cjs
git commit -a                    # the zip is built from the last commit
git archive --format=zip --prefix=HOTLAUNCH/ -o HOTLAUNCH.zip HEAD && sha256sum HOTLAUNCH.zip
```

## License

MIT, see `LICENSE`. The fonts are under the SIL Open Font License, see the two `OFL` files in `fonts/`.
