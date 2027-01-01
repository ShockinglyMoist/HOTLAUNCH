// Behavior tests for index.html. Developers only: the page itself needs none of this.
//   npm install --no-save jsdom && node --test tests/board.test.cjs
// jsdom does no layout, so check drag positions, colors and file pickers in a real browser.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM, VirtualConsole } = require('jsdom');

const ROOT = path.join(__dirname, '..');
const HTML = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const sleep = ms => new Promise(r => setTimeout(r, ms));

// Opens the page the way a browser tab would. Tabs that share a store share their saved settings.
function open({ store = new Map(), url = 'file:///opt/HOTLAUNCH/index.html', html = HTML, broken = false } = {}) {
    const errors = [];
    const virtualConsole = new VirtualConsole();
    virtualConsole.on('jsdomError', e => errors.push(e.message));
    const { window: w } = new JSDOM(html, {
        url, runScripts: 'dangerously', virtualConsole, pretendToBeVisual: true,
        beforeParse(win) {
            Object.defineProperty(win, 'localStorage', { value: {
                getItem: k => (store.has(k) ? store.get(k) : null),
                setItem: (k, v) => { if (broken) throw new Error('full'); store.set(k, String(v)); },
                removeItem: k => store.delete(k)
            } });
            win.opened = [];
            win.open = (...args) => { win.opened.push(args); };
            win.URL.createObjectURL = blob => { win.blob = blob; return 'blob:x'; };
            win.URL.revokeObjectURL = () => {};
            win.HTMLAnchorElement.prototype.click = function() { win.downloaded = this.download; };
            win.HTMLInputElement.prototype.click = function() { win.picker = this; };
        }
    });
    const t = {
        w, store, errors, doc: w.document,
        $: s => w.document.querySelector(s),
        $$: s => [...w.document.querySelectorAll(s)],
        titles: () => t.$$('.widget-title').map(e => e.textContent),
        widget: title => t.$$('.widget').find(x => x.querySelector('.widget-title').textContent === title),
        link: name => t.$$('.bookmark').find(b => b.dataset.name === name),
        names: title => [...t.widget(title).querySelectorAll('.bookmark-link')].map(e => e.textContent),
        menu(title, action) {
            const x = t.widget(title);
            x.querySelector('.widget-menu-btn').click();
            x.querySelector(`[data-action="${action}"]`).click();
        },
        context(name, action) {
            t.link(name).dispatchEvent(new w.MouseEvent('contextmenu', { bubbles: true, button: 2, clientX: 5, clientY: 5 }));
            t.$(`.bookmark-context-menu [data-action="${action}"]`).click();
        },
        fill(values) { for (const [id, v] of Object.entries(values)) { t.$(id).value = v; t.$(id).dispatchEvent(new w.Event('input', { bubbles: true })); } },
        board(action) { t.$('#boardBtn').click(); t.$(`[data-board="${action}"]`).click(); },
        add(title, name, url) { t.menu(title, 'add-bookmark'); t.fill({ '#bm-name': name, '#bm-url': url }); t.$('#bm-save').click(); },
        async pick(text, name = 'x.json') {
            Object.defineProperty(w.picker, 'files', { value: [new w.File([text], name)] });
            w.picker.onchange({ target: w.picker });
            await sleep(60);
        },
        async saved() { const r = new w.FileReader(); return new Promise(ok => { r.onload = () => ok(JSON.parse(r.result)); r.readAsText(w.blob); }); },
        toast: () => t.$('.toast')?.firstChild.textContent || '',
        undo: () => t.$('.toast-undo').click(),
        key(key, opts = {}, target = w.document.body) { target.dispatchEvent(new w.KeyboardEvent('keydown', { key, bubbles: true, ...opts })); },
        reload: (opts = {}) => open({ store, url, ...opts })
    };
    return t;
}
const JACKS = 'Jacks of All Trades';
const noErrors = t => assert.deepEqual(t.errors, []);

test('opens cleanly and sends nothing off the machine', () => {
    const t = open();
    noErrors(t);
    assert.equal(t.$$('.widget').length, 14);
    assert.equal(t.$$('.bookmark').length, 142);
    const page = HTML.replace(/<a [^>]*>/g, '');
    assert.ok(!/<(script|img|iframe|link)[^>]+(src|href)=/i.test(page));
    assert.ok(!/fetch\(|XMLHttpRequest|WebSocket|sendBeacon|@import/.test(page));
    const csp = t.$('meta[http-equiv="Content-Security-Policy"]').content;
    assert.match(csp, /default-src 'none'/);
    assert.ok(!/https?:|\*/.test(csp));
    for (const [, f] of HTML.matchAll(/url\('(fonts\/[^']+)'\)/g)) assert.ok(fs.existsSync(path.join(ROOT, f)), f);
});

test('every kind of bookmark change survives a reload', () => {
    let t = open();
    t.add(JACKS, 'Team wiki', 'wiki.corp.local/start');
    assert.equal(t.link('Team wiki').href, 'http://wiki.corp.local/start');
    t = t.reload();
    assert.ok(t.link('Team wiki'));
    t.context('Team wiki', 'edit');
    t.fill({ '#bm-name': 'Wiki & "docs"', '#bm-url': 'https://wiki.corp.local/' });
    t.$('#bm-save').click();
    t.context('Wiki & "docs"', 'icon');
    t.fill({ '#ci-text': 'WK' });
    const color = t.link('Wiki & "docs"').querySelector('.bookmark-icon').style.background;
    t.$('#ci-save').click();
    t.context('Wiki & "docs"', 'duplicate');
    t.context('CentralOps', 'delete');
    t = t.reload();
    const links = t.$$('.bookmark').filter(b => b.dataset.name === 'Wiki & "docs"');
    assert.equal(links.length, 2);
    assert.equal(links[0].getAttribute('href'), 'https://wiki.corp.local/');
    assert.equal(links[0].querySelector('.bookmark-icon').textContent, 'WK');
    assert.equal(links[0].querySelector('.bookmark-icon').style.background, color, 'changing only the text keeps the color');
    assert.equal(t.link('CentralOps'), undefined);
    t.menu(JACKS, 'sort');
    const sorted = t.names(JACKS);
    assert.deepEqual(t.reload().names(JACKS), sorted);
    noErrors(t);
});

test('widgets can be created, renamed, styled and deleted, and it all survives a reload', () => {
    let t = open();
    t.$('.column-actions button').click();
    t.fill({ '#nw-title': 'Ops' });
    t.$('#nw-save').click();
    t.fill({ '#bm-name': 'Tickets', '#bm-url': '10.0.0.5:8080/t' });
    t.$('#bm-save').click();
    assert.equal(t.link('Tickets').href, 'http://10.0.0.5:8080/t');
    t.menu('Ops', 'background');
    t.fill({ '#wbg-color-hex': '#112233', '#wbg-image': 'backgrounds\\my pic (1).jpg' });
    t.$('#wbg-save').click();
    t.menu('Ops', 'display');
    t.fill({ '#ds-title': 'Operations' });
    t.$('#ds-save').click();
    t.menu(JACKS, 'delete');
    t.$('#confirm-yes').click();
    t = t.reload();
    assert.deepEqual(t.names('Operations'), ['Tickets']);
    assert.equal(t.widget('Operations').style.backgroundColor, 'rgb(17, 34, 51)', 'a style stays with a renamed widget');
    assert.match(t.widget('Operations').style.backgroundImage, /backgrounds\/my%20pic%20%281%29\.jpg/);
    assert.equal(t.widget('Operations').querySelector('.bookmark-link').style.color, '', 'text color left empty keeps the theme color');
    assert.equal(t.widget(JACKS), undefined);
    noErrors(t);
});

test('two widgets with one name keep separate content and styles', () => {
    let t = open();
    for (const color of ['#111111', '#222222']) {
        t.$('.column-actions button').click();
        t.fill({ '#nw-title': 'Same' });
        t.$('#nw-save').click();
        t.key('Escape');
        const last = t.$$('.widget').filter(w => w.querySelector('.widget-title').textContent === 'Same').pop();
        last.querySelector('.widget-menu-btn').click();
        last.querySelector('[data-action="background"]').click();
        t.fill({ '#wbg-color-hex': color });
        t.$('#wbg-save').click();
    }
    t = t.reload();
    assert.deepEqual(t.$$('.widget').filter(w => w.querySelector('.widget-title').textContent === 'Same').map(w => w.style.backgroundColor), ['rgb(17, 17, 17)', 'rgb(34, 34, 34)']);
});

test('text notes can be written, edited and exported', async () => {
    let t = open();
    t.menu('WARNING', 'edit-text');
    assert.match(t.$('#et-text').value, /^\*\*A WARNING:\*\* You are/);
    t.fill({ '#et-text': 'Call **help desk**\nRoom 5\n\n[Map](map.local/a?b=1&c=2) <b>x</b> [bad](javascript:alert(1))' });
    t.$('#et-save').click();
    t = t.reload();
    const body = t.widget('WARNING').querySelector('.text-widget-body');
    assert.equal(body.querySelector('strong').textContent, 'help desk');
    assert.equal(body.querySelector('a').getAttribute('href'), 'http://map.local/a?b=1&c=2');
    assert.equal(body.querySelectorAll('a').length, 1);
    assert.equal(body.querySelector('b'), null);
    t.menu('WARNING', 'export');
    const file = await t.saved();
    const other = open();
    other.$$('.column-actions button')[1].click();
    await other.pick(JSON.stringify(file));
    assert.ok(other.$$('.text-widget-body').some(b => b.textContent.includes('Room 5')));
});

test('a backup restores on another computer, and restoring can be undone', async () => {
    const a = open();
    a.add(JACKS, 'Mine', 'https://mine.local/');
    a.menu(JACKS, 'background');
    a.fill({ '#wbg-color-hex': '#123456' });
    a.$('#wbg-save').click();
    a.$('#boardBtn').click();
    a.fill({ '#bd-title': 'TEAM PAGE' });
    a.$('#bd-done').click();
    a.$('#themePicker').value = 'arctic';
    a.$('#themePicker').dispatchEvent(new a.w.Event('change'));
    a.widget(JACKS).querySelector('.widget-title-area').click();
    a.board('backup');
    const file = await a.saved();
    assert.match(a.w.downloaded, /^hotlaunch-backup-\d{4}-\d\d-\d\d\.json$/);

    let b = open();
    b.board('restore');
    await b.pick(JSON.stringify(file));
    assert.match(b.$('.modal-text').textContent, /14 widget\(s\) and 143 link\(s\)/);
    b.$('#confirm-yes').click();
    b = b.reload();
    assert.ok(b.link('Mine'));
    assert.equal(b.$('.header-title').textContent, 'TEAM PAGE');
    assert.equal(b.$('#themePicker').value, 'arctic');
    assert.ok(b.widget(JACKS).classList.contains('collapsed'));
    assert.equal(b.widget(JACKS).style.backgroundColor, 'rgb(18, 52, 86)');

    const c = open();
    c.add(JACKS, 'Local only', 'https://l.local/');
    c.board('restore');
    await c.pick(JSON.stringify(file));
    c.$('#confirm-yes').click();
    assert.equal(c.link('Local only'), undefined);
    c.undo();
    const d = c.reload();
    assert.ok(d.link('Local only'));
    assert.equal(d.$('#themePicker').value, 'cyberpunk');
    noErrors(d);
});

test('settings and files from the first release still work', async () => {
    const store = new Map([
        ['startme-theme', 'midnight-blue'],
        ['startme-layout', JSON.stringify([[{ id: 'Podcasts', collapsed: true }], [], [], [{ id: 'WARNING', collapsed: false }]])],
        ['hotlaunch-widget-styles', JSON.stringify({ WARNING: { bgColor: '#102030', bgImage: 'backgrounds/a.jpg', textColor: '#ffeedd' } })]
    ]);
    const t = open({ store });
    const pod = t.titles().find(x => /podcast/i.test(x));
    if (pod === 'Podcasts') assert.equal(t.widget('Podcasts').closest('.column'), t.$$('.column')[0]);
    assert.equal(t.$('#themePicker').value, 'midnight-blue');
    assert.equal(t.widget('WARNING').closest('.column'), t.$$('.column')[3]);
    assert.equal(t.widget('WARNING').style.backgroundColor, 'rgb(16, 32, 48)');
    assert.equal(t.$('.welcome'), null, 'people who already use the page are not asked where to start');
    assert.ok(!store.has('hotlaunch-board'), 'nothing is taken over until a bookmark changes');

    // A version 2 backup and widget file, as the first release wrote them
    t.board('restore');
    await t.pick(JSON.stringify({ version: 2, exportedAt: '2026-04-13T07:00:00Z', theme: 'arctic', widgetStyles: { Old: { bgColor: '#010203' } }, layout: [[{ id: 'Old' }]],
        widgets: [{ id: 'Old', collapsed: false, column: 2, isText: false, bookmarks: [{ title: 'A', url: 'https://a.local/', iconColor: 'hsl(20, 70%, 45%)', iconText: 'A' }] }, { id: 'Note', column: 0, isText: true, html: '<span class="warning-prefix">HI</span>' }] }));
    t.$('#confirm-yes').click();
    assert.deepEqual(t.titles(), ['Note', 'Old']);
    assert.equal(t.widget('Old').style.backgroundColor, 'rgb(1, 2, 3)');
    t.$$('.column-actions button')[1].click();
    await t.pick(JSON.stringify({ name: 'W', version: 2, bookmarks: [{ title: 'B', url: 'https://b.local/' }] }));
    assert.deepEqual(t.reload().names('W'), ['B']);
});

test('files from other people cannot run code or reach another machine', async () => {
    const t = open();
    const evil = {
        name: '<img src=x onerror=alert(1)>',
        bookmarks: [
            { title: 'js', url: 'javascript:alert(1)' }, { title: 'data', url: 'data:text/html,x' }, { title: 'handler', url: 'ms-msdt:/id' },
            { title: 'ok', url: 'https://ok.local/', iconText: '"><i id=p>', iconColor: 'url(http://t.local/p.png)' }, null, 7
        ]
    };
    t.$$('.column-actions button')[1].click();
    await t.pick(JSON.stringify(evil));
    assert.match(t.toast(), /link\(s\) were left out/);
    assert.deepEqual(t.names(evil.name), ['ok']);
    assert.ok(!/url/.test(t.link('ok').querySelector('.bookmark-icon').style.background));
    t.context('ok', 'icon');
    assert.equal(t.$('#p'), null);
    t.key('Escape');
    t.menu(evil.name, 'delete');
    assert.equal(t.$('.modal img'), null);
    t.key('Escape');

    t.board('restore');
    await t.pick(JSON.stringify({
        theme: 'constructor', pageTitle: { x: 1 }, widgetStyles: { N: { bgImage: '//evil.local/x.png', bgColor: 'url(http://evil.local/)' }, L: { bgImage: '/\\evil.local/x.png' } },
        widgets: [
            { id: 'N', column: 99, isText: true, html: '<p onclick="x()">a<script>x()</script><img src=//evil.local/p onerror=x()><a href="javascript:x()">b</a><svg><a xlink:href="javascript:x()">c</a></svg><style>*{}</style></p>' },
            { id: 'L', column: -3, bookmarks: 'no' }, null, 'x', { bookmarks: [{}] }
        ]
    }));
    t.$('#confirm-yes').click();
    const html = t.widget('N').querySelector('.text-widget-body').innerHTML;
    assert.equal(html, '<p>a<a>b</a></p>');
    assert.equal(t.widget('N').style.backgroundImage, '');
    assert.equal(t.widget('N').style.backgroundColor, '');
    assert.equal(t.widget('L').style.backgroundImage, '');
    t.w.saveWidgetStyles({ L: { bgImage: '//evil.local/x.png' } });
    t.w.applyWidgetStyle(t.widget('L'));
    assert.equal(t.widget('L').style.backgroundImage, '', 'checked again when applied');
    noErrors(t);
});

test('wrong files are refused with a useful message', async () => {
    const t = open();
    for (const [text, message] of [['{', /not a HOTLAUNCH backup/], ['null', /not a HOTLAUNCH backup/], ['{"name":"x","bookmarks":[]}', /one widget/]]) {
        t.board('restore'); await t.pick(text); assert.match(t.toast(), message);
    }
    for (const [text, message] of [['[]', /not a HOTLAUNCH widget/], ['{"name":"x","bookmarks":{}}', /not a HOTLAUNCH widget/], ['{"widgets":[]}', /whole board/]]) {
        t.$$('.column-actions button')[1].click(); await t.pick(text); assert.match(t.toast(), message);
    }
    t.board('browser'); await t.pick('<p>hello'); assert.match(t.toast(), /No bookmarks found/);
    assert.equal(t.$$('.widget').length, 14);
    noErrors(t);
});

const CHROME = `<!DOCTYPE NETSCAPE-Bookmark-file-1>
<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8"><TITLE>Bookmarks</TITLE><H1>Bookmarks</H1>
<DL><p>
    <DT><H3 ADD_DATE="1" PERSONAL_TOOLBAR_FOLDER="true">Bookmarks bar</H3>
    <DL><p>
        <DT><A HREF="https://portal.local/" ADD_DATE="1" ICON="data:image/png;base64,AA">Portal</A>
        <DT><H3>Ops &amp; tools</H3>
        <DL><p>
            <DT><A HREF="https://tickets.local/">Tickets</A>
            <DT><A HREF="javascript:alert(1)">Bookmarklet</A>
        </DL><p>
        <DT><A HREF="https://mail.local/">Mail</A>
    </DL><p>
    <DT><A HREF="https://loose.local/">Loose</A>
</DL><p>`;
const FIREFOX = `<!DOCTYPE NETSCAPE-Bookmark-file-1><TITLE>Bookmarks</TITLE><H1>Bookmarks Menu</H1>
<DL><p>
    <DT><A HREF="place:sort=8">Recent</A>
    <HR>    <DT><H3>Docs</H3>
    <DD>A described folder
    <DL><p>
        <DT><A HREF="https://docs.local/">Docs home</A>
        <DD>A described link
    </DL><p>
</DL>`;

test('browser bookmark exports become widgets, one for each folder', async () => {
    let t = open();
    t.$('[data-welcome="browser"]').click();
    await t.pick(CHROME, 'bookmarks.html');
    assert.match(t.$('.modal-text').textContent, /1 link\(s\) were left out/);
    assert.ok(t.$('#ib-replace').checked);
    t.$('#ib-save').click();
    t = t.reload();
    assert.deepEqual(t.titles().sort(), ['Bookmarks bar', 'Imported bookmarks', 'Ops & tools']);
    assert.deepEqual(t.names('Bookmarks bar'), ['Portal', 'Mail']);
    assert.deepEqual(t.names('Ops & tools'), ['Tickets']);
    assert.ok(t.$('.nav-tabs').classList.contains('hidden'), 'sample tabs go away with the sample widgets');
    t.board('browser');
    await t.pick(FIREFOX, 'bookmarks.html');
    assert.ok(!t.$('#ib-replace').checked);
    t.$('#ib-save').click();
    assert.deepEqual(t.names('Docs'), ['Docs home']);
    assert.deepEqual(t.names('Bookmarks bar'), ['Portal', 'Mail']);
    noErrors(t);
});

test('a first visit offers a clean start, once', () => {
    let t = open();
    assert.ok(t.$('.welcome'));
    t.$('[data-welcome="empty"]').click();
    assert.deepEqual(t.titles(), ['My links']);
    assert.ok(t.widget('My links').classList.contains('empty'));
    t = t.reload();
    assert.deepEqual(t.titles(), ['My links']);
    assert.equal(t.$('.welcome'), null);
    t.board('builtin');
    t.$('#confirm-yes').click();
    assert.equal(t.$$('.bookmark').length, 142);
    t.undo();
    assert.deepEqual(t.reload().titles(), ['My links']);
    const edited = open({ html: HTML.replace('>CentralOps<', '>Our portal<') });
    assert.equal(edited.$('.welcome'), null, 'a page someone filled in is not called a sample');
});

test('deleting can be undone', () => {
    let t = open();
    t.menu(JACKS, 'background'); t.fill({ '#wbg-color-hex': '#123456' }); t.$('#wbg-save').click();
    const before = t.titles();
    t.menu(JACKS, 'delete');
    t.$('#confirm-yes').click();
    t.undo();
    t = t.reload();
    assert.deepEqual(t.titles(), before);
    assert.equal(t.widget(JACKS).style.backgroundColor, 'rgb(18, 52, 86)');
});

test('an index.html edited by hand, or a newer release, never loses saved bookmarks', () => {
    let t = open();
    t.add(JACKS, 'Mine', 'https://mine.local/');
    const newer = HTML.replace('>CentralOps<', '>New built-in<');
    t = t.reload({ html: newer });
    assert.ok(t.link('Mine'));
    assert.match(t.toast(), /have changed/);
    t = t.reload({ html: newer });
    assert.equal(t.toast(), '', 'said once');
    const never = open({ html: newer });
    assert.ok(never.$$('.bookmark-link').some(e => e.textContent === 'New built-in'), 'without changes the HTML is used');
});

test('a second tab cannot overwrite the first', () => {
    const a = open();
    const b = a.reload();
    a.add(JACKS, 'From A', 'https://a.local/');
    b.add(JACKS, 'From B', 'https://b.local/'); // b has not heard from a yet
    assert.ok(b.link('From A'));
    assert.ok(a.reload().link('From A') && a.reload().link('From B'));
    a.w.dispatchEvent(new a.w.StorageEvent('storage', { key: 'hotlaunch-board' }));
    assert.ok(a.link('From B'));
    // While a dialog is open the other tab's change waits
    a.menu(JACKS, 'display');
    b.context('From B', 'delete');
    a.w.dispatchEvent(new a.w.StorageEvent('storage', { key: 'hotlaunch-board' }));
    assert.ok(a.link('From B'));
    a.key('Escape');
    assert.equal(a.link('From B'), undefined);
});

test('a browser that cannot save says so, whatever is done first', async () => {
    let t = open({ broken: true });
    t.$('[data-welcome="empty"]').click();
    assert.match(t.toast(), /not saving/);
    assert.ok(t.$('.toast-undo'));
    t.add('My links', 'X', 'x.local');
    assert.match(t.toast(), /Added "X" for now.*not saving/);
    t.$('#boardBtn').click();
    assert.match(t.$('.modal-text').textContent, /not saving/);
    t = open({ broken: true });
    t.board('browser');
    await t.pick(CHROME);
    t.$('#ib-save').click();
    assert.match(t.toast(), /not saving/);
    t = open({ broken: true });
    t.add(JACKS, 'X', 'https://x.local/');
    assert.match(t.toast(), /not saving/);
    assert.ok(t.link('X'));
    noErrors(t);
});

test('undo goes away once anything else changes', () => {
    const a = open();
    const b = a.reload();
    const sync = x => x.w.dispatchEvent(new x.w.StorageEvent('storage', { key: 'hotlaunch-board' }));
    a.context('CentralOps', 'delete');
    sync(b);
    assert.ok(a.$('.toast-undo'));
    b.add(JACKS, 'From B', 'b.local');
    sync(a);
    assert.equal(a.$('.toast-undo'), null);
    const changes = [
        () => a.widget(JACKS).querySelector('.widget-title-area').click(),
        () => a.w.setTheme('arctic'),
        () => a.$('#boardBtn').click()
    ];
    for (const change of changes) {
        a.context('From B', 'duplicate');
        a.context('From B', 'delete');
        assert.ok(a.$('.toast-undo'));
        change();
        assert.equal(a.$('.toast-undo'), null);
    }
});

test('a dialog keeps what was typed when another tab saves first', () => {
    const a = open();
    const b = a.reload();
    a.menu('WARNING', 'edit-text');
    a.fill({ '#et-text': 'A long note' });
    b.add(JACKS, 'From B', 'b.local'); // a is not told
    a.$('#et-save').click();
    const c = a.reload();
    assert.match(c.widget('WARNING').textContent, /A long note/);
    assert.ok(c.link('From B'));
    // The widget being edited is gone: say so, and leave the dialog open
    b.w.reloadBoardFromStorage();
    a.menu('WARNING', 'edit-text');
    a.fill({ '#et-text': 'Another note' });
    b.menu('WARNING', 'delete');
    b.$('#confirm-yes').click();
    a.$('#et-save').click();
    assert.match(a.toast(), /nothing was saved here/);
    assert.equal(a.$('#et-text').value, 'Another note');
});

test('text notes keep their links and bold when edited', () => {
    const { w } = open();
    const box = w.document.createElement('div');
    const link = (url, text) => `<a href="${url}" target="_blank" rel="noopener noreferrer">${text}</a>`;
    for (const html of [
        `<p>${link('http://en.wiki/Foo_%28bar%29', 'a]b')} and <strong>bold<br>over lines</strong></p>`,
        `<p>${link('http://x.local/a%2A%2Ab%2A%2A', 'x')}</p><p><strong>t</strong></p>`,
        `<p><strong>${link('http://x.local/', 'x')}</strong> 2 ** 3 ** 4</p>`
    ]) {
        box.innerHTML = html;
        assert.equal(w.textToHtml(w.htmlToText(box)), html);
    }
    box.innerHTML = '<a href="http://x.local/Foo_(bar) baz">n</a>';
    assert.equal(w.htmlToText(box), '[n](http://x.local/Foo_%28bar%29%20baz)');
});

test('new widgets can be seen from any tab or search', () => {
    const t = open();
    t.$('[data-tab="learn"]').click();
    t.fill({ '#bookmarkSearch': 'zzz' });
    t.$('.column-actions button').click();
    t.fill({ '#nw-title': 'Fresh' });
    t.$('#nw-save').click();
    assert.ok(!/off-tab|no-match/.test(t.widget('Fresh').className));
    assert.ok(t.$('[data-tab="all"]').classList.contains('active'));
});

test('hand-edited headers and icons are kept', async () => {
    const html = HTML.replace('<h1 class="header-title">OPEN SOURCERY</h1>', '<h1 class="header-title">  <b>Our</b> page  </h1>')
        .replace('background: hsl(20, 75%, 45%);', "background: url('icons/co.png') center;");
    let t = open({ html });
    const pictured = x => x.$$('.bookmark-icon').some(i => i.style.background.includes('icons/co.png'));
    assert.ok(pictured(t));
    t.$('#boardBtn').click();
    t.$('#bd-done').click();
    assert.ok(!t.store.has('hotlaunch-board'), 'looking at the Board dialog changes nothing');
    t.add(JACKS, 'X', 'x.local');
    t = t.reload({ html });
    assert.ok(t.$('.header-title b'));
    assert.ok(pictured(t));
    t.board('backup');
    const file = await t.saved();
    const u = open();
    u.board('restore');
    await u.pick(JSON.stringify(file));
    u.$('#confirm-yes').click();
    assert.ok(pictured(u));
    for (const bad of ['url(//h/a.png)', 'url("http://h/a")', 'url(a.png), url(//h/b.png)', 'image-set("//h/a" 1x)', 'u\\72l(//h/a)']) {
        assert.equal(u.w.safeIconColor(bad), '', bad);
    }
});

test('search covers collapsed widgets and both boxes, and Escape clears it', () => {
    const t = open();
    t.widget(JACKS).querySelector('.widget-title-area').click();
    const layout = t.store.get('startme-layout');
    t.fill({ '#bookmarkSearch': 'centralops' });
    assert.ok(t.doc.body.classList.contains('searching'));
    assert.ok(t.widget('Podcasts') === undefined || t.widget('Podcasts').classList.contains('no-match'));
    assert.ok(!t.widget(JACKS).classList.contains('no-match'));
    t.fill({ '#googleSearch': 'bellingcat' });
    assert.equal(t.$('#bookmarkSearch').value, '');
    assert.ok(t.widget(JACKS).classList.contains('no-match'));
    t.key('Escape', {}, t.$('#googleSearch'));
    assert.equal(t.$$('.bookmark.hidden, .widget.no-match').length, 0);
    assert.ok(t.widget(JACKS).classList.contains('collapsed'));
    assert.equal(t.store.get('startme-layout'), layout);
});

test('addresses people type become the right links', () => {
    const { w } = open();
    for (const [typed, url] of [
        ['wiki', 'http://wiki'], ['wiki.local/a b', 'http://wiki.local/a b'], ['localhost:8080', 'http://localhost:8080'],
        ['HTTPS://x.local', 'HTTPS://x.local'], ['\\\\srv\\share\\a #1.pdf', 'file://srv/share/a%20%231.pdf'],
        ['C:\\docs\\a.pdf', 'file:///C:/docs/a.pdf'], ['./guide.html', './guide.html'], ['/wiki', '/wiki'], ['mailto:a@b.local', 'mailto:a@b.local'], ['', '']
    ]) assert.equal(w.normalizeUrl(typed), url, typed);
    for (const bad of ['javascript:alert(1)', ' java\nscript:alert(1)', 'data:text/html,x', 'vbscript:x']) assert.ok(!w.isSafeUrl(w.normalizeUrl(bad)) || /^http/.test(w.normalizeUrl(bad)), bad);
    for (const bad of ['//h/a.png', '\\\\h\\a.png', '/\t/h/a.png', 'http:/h', 'a"b', './/h']) assert.equal(w.safeImagePath(bad), '', bad);
});

test('copying a link works on a plain http intranet', () => {
    const t = open({ url: 'http://intranet.local/' });
    let copied = '';
    t.doc.execCommand = () => { copied = t.$('textarea').value; return true; };
    t.context('CentralOps', 'copy');
    assert.equal(copied, t.link('CentralOps').href);
    t.doc.execCommand = () => false;
    t.context('CentralOps', 'copy');
    assert.equal(t.$('#copy-link').value, t.link('CentralOps').href);
    noErrors(t);
});

test('links open without handing the new page a way back', () => {
    const t = open();
    t.menu(JACKS, 'open-all');
    t.context('CentralOps', 'open');
    assert.ok(t.w.opened.length > 2 && t.w.opened.every(a => /noopener/.test(a[2])));
});

test('bookmarks and widgets can be dragged, and stay where they were put', () => {
    let t = open();
    const drag = (type, el, extra = {}) => {
        const e = new t.w.Event(type, { bubbles: true, cancelable: true });
        Object.assign(e, { dataTransfer: { setData() {} }, clientY: 1, ...extra });
        el.dispatchEvent(e);
    };
    const target = t.$('[data-widget="ctf"]');
    drag('dragstart', t.link('CentralOps')); drag('dragover', target); drag('drop', target); drag('dragend', t.link('CentralOps'));
    const col = t.$$('.column')[3];
    const warning = t.widget('WARNING');
    drag('dragstart', warning); drag('drop', col); drag('dragend', warning);
    assert.ok(col.lastElementChild.classList.contains('column-actions'), 'the buttons stay at the bottom');
    t = t.reload();
    assert.ok(t.$('[data-widget="ctf"]').contains(t.link('CentralOps')));
    assert.equal(t.widget('WARNING').closest('.column'), t.$$('.column')[3]);
    noErrors(t);
});

test('keyboard: dialogs, menus and shortcuts', () => {
    const t = open();
    t.add(JACKS, 'K', 'k.local');
    t.link('K').dispatchEvent(new t.w.MouseEvent('contextmenu', { bubbles: true }));
    assert.equal(t.doc.activeElement.textContent, 'Open in new tab');
    t.key('ArrowDown', {}, t.doc.activeElement);
    assert.equal(t.doc.activeElement.textContent, 'Edit bookmark');
    t.doc.activeElement.click();
    t.fill({ '#bm-name': 'K2' });
    t.key('Enter', {}, t.$('#bm-name'));
    assert.ok(t.link('K2') && !t.$('.modal-overlay'));
    t.menu(JACKS, 'display');
    t.key('Escape', {}, t.$('#ds-title'));
    assert.equal(t.$('.modal-overlay'), null);
    t.key('e', { ctrlKey: true });
    assert.ok(t.$$('.widget').every(w => w.classList.contains('collapsed')));
    t.key('E', { ctrlKey: true, shiftKey: true });
    assert.match(t.w.downloaded, /^hotlaunch-backup-/);
});

test('SHA256SUMS matches the files that ship', () => {
    const lines = fs.readFileSync(path.join(ROOT, 'SHA256SUMS'), 'utf8').trim().split('\n');
    for (const line of lines) {
        const [, hash, file] = /^([0-9a-f]{64}) [ *](.+)$/.exec(line);
        assert.equal(createHash('sha256').update(fs.readFileSync(path.join(ROOT, file))).digest('hex'), hash, `${file} changed: run the checksum command in the README`);
    }
    assert.ok(lines.some(l => l.endsWith('index.html')));
});
