// The theme runtime, loaded by every page: "My Theme", the accent from artwork, night mode, the scroll-aware top bar and
// the user menu entries. The Theme Editor (Web/editor/) is only downloaded when an administrator opens it, and works
// through window.ThemeBuilder below. The stylesheets themselves are built by the server.

const TB_VERSION = "__TB_VERSION__";
const url = (path) => ApiClient.getUrl('ThemeBuilder/' + path);

// ---- One theme at a time ----
// The saved theme reaches the page twice: style.css in <head>, and the copy in Custom CSS (for TV apps), which the web
// client renders inside <body>. Another theme (the editor's live preview, a personal theme) can't just be added on top:
// whatever the saved theme hides or decorates would show through. So the saved one is switched off while another shows.

const BRAND_START = '/* ThemeBuilder:start', BRAND_END = '/* ThemeBuilder:end */';
let liveCss = null;            // the editor's preview, while it's open

const isOff = (el, off) => { if (el.sheet && el.sheet.disabled !== off) el.sheet.disabled = off; };

function updateLayers() {
    const runtime = document.getElementById('tb-runtime-theme');
    const hideSaved = liveCss !== null || !!runtime;
    document.querySelectorAll('link[href*="ThemeBuilder/style.css"]').forEach(l => { if (l !== runtime) isOff(l, hideSaved); });
    if (runtime) isOff(runtime, liveCss !== null);

    // Custom CSS: the admin's own part of it has to stay, so it continues in a style of ours meanwhile.
    let own = '';
    document.body.querySelectorAll('style:not([id^="tb-"])').forEach(s => {
        const css = s.textContent, a = css.indexOf(BRAND_START), b = a === -1 ? -1 : css.indexOf(BRAND_END, a);
        if (b === -1) return;
        isOff(s, hideSaved);
        own += css.slice(0, a) + css.slice(b + BRAND_END.length);
    });
    let rest = document.getElementById('tb-own-css');
    if (!hideSaved || !own.trim()) { if (rest) rest.remove(); return; }
    if (!rest) {
        rest = document.createElement('style');
        rest.id = 'tb-own-css';
        document.body.appendChild(rest);
    }
    if (rest.textContent !== own) rest.textContent = own;
}

// Puts the editor's preview on this page (null takes it off). The editor also calls this inside its preview frames.
function setLive(css) {
    liveCss = css;
    let tag = document.getElementById('tb-live-styles');
    if (css === null) {
        if (tag) tag.remove();
    } else {
        if (!tag) {
            tag = document.createElement('style');
            tag.id = 'tb-live-styles';
            // At the end of <body>: Custom CSS sits in there too and beats anything in <head>.
            document.body.appendChild(tag);
        }
        tag.textContent = css;
    }
    // The home banner's slider measures its width in script; a theme can make it wider.
    if (document.querySelector('.seasonalPicksBannerContainer')) requestAnimationFrame(() => window.dispatchEvent(new Event('resize')));
    updateLayers();
}

// ---- Server settings and the runtime theme ----

let serverSettings = null;     // settings of the theme everyone gets now
let userThemes = [];           // themes "My Theme" offers: { ref, name, group, accent, background }
let personalRef = null;        // the one this user picked (null: the server theme)
let savedSince = '';           // set after a save: the page still holds the old stylesheets until it reloads
let autoAccent = null, lastArtworkUrl = null;
let settingsPromise = null;

function loadServerSettings(again) {
    if (!settingsPromise || again) {
        settingsPromise = fetch(url('settings'), { cache: 'no-cache' }).then(r => r.json())
            .then(j => { serverSettings = j.settings || {}; userThemes = j.themes || []; })
            .catch(err => { console.warn('[ThemeBuilder] Could not load the theme settings', err); serverSettings = serverSettings || {}; });
    }
    return settingsPromise;
}

const personalTheme = () => userThemes.find(t => t.ref === personalRef) || null;

function renderRuntimeTheme() {
    if (!serverSettings) return;
    const personal = personalTheme(), root = document.documentElement;
    const accent = serverSettings.AutoAccentFromBackdrop ? autoAccent : null;

    // A new accent only sets the variables the served stylesheet is written with.
    const tokens = accentTokens(accent || '#000000', personal ? personal.background : pageColour(serverSettings));
    Object.keys(tokens).forEach(k => {
        if (accent) root.style.setProperty('--tbt-' + k, tokens[k]);
        else root.style.removeProperty('--tbt-' + k);
    });

    // The Custom CSS copy has its colours written out, so an artwork accent needs style.css in its place too.
    const shown = document.getElementById('tb-runtime-theme'), pending = document.querySelector('link[data-tb-pending]');
    if (!personal && !accent && !savedSince) {
        if (pending) pending.remove();
        if (shown) shown.remove();
        updateLayers();
        return;
    }
    const query = [personal ? 'theme=' + encodeURIComponent(personal.ref) : '', savedSince ? 'v=' + savedSince : ''].filter(Boolean).join('&');
    const href = url('style.css') + (query ? '?' + query : '');
    if (pending && pending.getAttribute('href') === href) return;
    if (pending) pending.remove();
    if (shown && shown.getAttribute('href') === href) { updateLayers(); return; }
    // The theme on screen stays until the next one has loaded; only then does it become the runtime theme.
    const next = document.createElement('link');
    next.rel = 'stylesheet';
    next.href = href;
    next.setAttribute('data-tb-pending', '');
    next.onload = () => {
        if (!next.isConnected || next.id) return;
        const old = document.getElementById('tb-runtime-theme');
        if (old) old.remove();
        next.removeAttribute('data-tb-pending');
        next.id = 'tb-runtime-theme';
        updateLayers();
    };
    next.onerror = () => next.remove();
    document.body.insertBefore(next, document.getElementById('tb-own-css') || document.getElementById('tb-live-styles'));
}

// After the editor saved: show the new theme without reloading the page.
function refreshSaved() {
    savedSince = Date.now().toString(36);
    return loadServerSettings(true).then(() => { renderRuntimeTheme(); updateNight(); injectEntryPoints(); });
}

// Per-title accent: on a details page, take the most vivid colour from the title's artwork.
function updateAutoAccent() {
    if (!serverSettings || !serverSettings.AutoAccentFromBackdrop) {
        if (autoAccent) { autoAccent = lastArtworkUrl = null; renderRuntimeTheme(); }
        return;
    }
    const artwork = document.querySelector('.itemDetailPage:not(.hide)') ? pageArtworkUrl() : null;
    if (artwork === lastArtworkUrl) return;
    lastArtworkUrl = artwork;
    if (!artwork) { autoAccent = null; renderRuntimeTheme(); return; }
    paletteFromImage(artwork, 1).then(colors => {
        if (artwork !== lastArtworkUrl) return;       // the user moved on meanwhile
        autoAccent = colors[0] || null;
        renderRuntimeTheme();
    });
}

// ---- Artwork colours (accent suggestions and the automatic per-title accent) ----

// The best artwork URL on the current page: details backdrop, else the details poster, else the page backdrop.
function pageArtworkUrl() {
    const fromStyle = (node) => {
        if (!node) return null;
        const m = /url\(["']?([^"')]+)["']?\)/.exec(node.style.backgroundImage || getComputedStyle(node).backgroundImage || '');
        return m ? m[1] : null;
    };
    const page = document.querySelector('.itemDetailPage:not(.hide)');
    if (page) {
        const url = fromStyle(page.querySelector('.itemBackdrop')) || fromStyle(page.querySelector('.detailImageContainer .cardImageContainer'));
        if (url) return url;
        const img = page.querySelector('.detailImageContainer img');
        if (img && img.src) return img.src;
    }
    const backdrop = fromStyle(document.querySelector('.backdropImage'));
    if (backdrop) return backdrop;
    // Other plugins' banners (Editor's Choice, Media Bar...): the largest on-screen Jellyfin image.
    let best = null, bestArea = 0;
    document.querySelectorAll('[style*="/Images/"], img[src*="/Images/"], [class*="ackdrop"]').forEach(el => {
        if (el.closest('#tb-live-panel')) return;
        const r = el.getBoundingClientRect();
        const area = Math.max(0, Math.min(r.right, innerWidth) - Math.max(r.left, 0)) * Math.max(0, Math.min(r.bottom, innerHeight) - Math.max(r.top, 0));
        if (area <= bestArea) return;
        const url = el.tagName === 'IMG' ? el.src : fromStyle(el);
        if (url && url.indexOf('/Images/') !== -1) { best = url; bestArea = area; }
    });
    return best;
}

const paletteCache = {};

// Up to `count` vivid, distinct colours from an image (downscaled; pixels scored by saturation and brightness).
function paletteFromImage(url, count) {
    if (paletteCache[url]) return Promise.resolve(paletteCache[url].slice(0, count));
    return new Promise(function (resolve) {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = function () {
            try {
                const size = 48;
                const canvas = document.createElement('canvas');
                canvas.width = canvas.height = size;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, size, size);
                const data = ctx.getImageData(0, 0, size, size).data;
                const buckets = {};
                for (let i = 0; i < data.length; i += 4) {
                    const [h, s, l] = rgbToHsl(data[i], data[i + 1], data[i + 2]);
                    if (s < 0.3 || l < 0.2 || l > 0.85) continue;
                    const key = Math.round(h * 18);                      // 20-degree hue buckets
                    const b = buckets[key] || (buckets[key] = { score: 0, r: 0, g: 0, b: 0, n: 0 });
                    b.score += s * (1 - Math.abs(l - 0.5));
                    b.r += data[i]; b.g += data[i + 1]; b.b += data[i + 2]; b.n++;
                }
                const colors = Object.values(buckets).sort((a, b) => b.score - a.score).map(b => {
                    const [h, s, l] = rgbToHsl(b.r / b.n, b.g / b.n, b.b / b.n);
                    // Keep it usable as an accent: saturated and mid-bright.
                    return hslToHex(h, Math.max(s, 0.55), Math.min(Math.max(l, 0.45), 0.6));
                });
                paletteCache[url] = colors;
                resolve(colors.slice(0, count));
            } catch (e) {
                resolve([]);
            }
        };
        img.onerror = () => resolve([]);
        img.src = url;
    });
}

function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    let h = 0, s = 0;
    const l = (max + min) / 2;
    if (max !== min) {
        const d = max - min;
        s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
        h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
        h /= 6;
    }
    return [h, s, l];
}

function hslToHex(h, s, l) {
    const f = (n) => {
        const k = (n + h * 12) % 12;
        const a = s * Math.min(l, 1 - l);
        const c = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
        return Math.round(c * 255).toString(16).padStart(2, '0');
    };
    return `#${f(0)}${f(8)}${f(4)}`;
}

// ---- Personal themes ("My Theme") ----
// Stored per user on the server in Jellyfin's display preferences (so it follows the user between browsers), with this
// browser's storage as a fallback.

const PREF_ID = 'themebuilder';
const userId = () => ApiClient.getCurrentUserId && ApiClient.getCurrentUserId();
// Before 1.3 a personal theme was stored as just the preset's name.
const asRef = (stored) => !stored ? null : stored.indexOf(':') === -1 ? 'preset:' + stored : stored;

function loadUserTheme() {
    loadServerSettings().then(() => {
        const uid = userId();
        if (!uid) return;
        let local = null;
        try { local = localStorage.getItem('tb-user-theme-' + uid); } catch (e) { /* storage unavailable */ }
        const apply = (stored) => { personalRef = asRef(stored); renderRuntimeTheme(); injectEntryPoints(); };
        if (typeof ApiClient.getDisplayPreferences !== 'function') { apply(local); return; }
        ApiClient.getDisplayPreferences(PREF_ID, uid, 'ThemeBuilder')
            .then(p => apply((p && p.CustomPrefs && p.CustomPrefs.theme) || local))
            .catch(() => apply(local));
    });
}

function saveUserTheme(ref) {
    const uid = userId();
    personalRef = ref || null;
    renderRuntimeTheme();
    try {
        if (ref) localStorage.setItem('tb-user-theme-' + uid, ref);
        else localStorage.removeItem('tb-user-theme-' + uid);
    } catch (e) { /* storage unavailable */ }
    if (typeof ApiClient.getDisplayPreferences !== 'function') return;
    ApiClient.getDisplayPreferences(PREF_ID, uid, 'ThemeBuilder').then(p => {
        p = p || {};
        p.Id = p.Id || PREF_ID;
        p.CustomPrefs = Object.assign({}, p.CustomPrefs, { theme: ref || '' });
        return ApiClient.updateDisplayPreferences(PREF_ID, p, uid, 'ThemeBuilder');
    }).catch(err => console.warn('[ThemeBuilder] Could not store the personal theme on the server', err));
}

const escapeHtml = (t) => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function openMyTheme() {
    let dlg = document.getElementById('tb-my-theme');
    if (!dlg) {
        dlg = document.createElement('div');
        dlg.id = 'tb-my-theme';
        dlg.setAttribute('role', 'dialog');
        dlg.setAttribute('aria-modal', 'true');
        dlg.setAttribute('aria-label', 'My Theme');
        dlg.style.cssText = 'position: fixed; inset: 0; z-index: 99998; background: rgba(0,0,0,0.6); display: flex; align-items: center; justify-content: center; padding: 20px; font-family: sans-serif;';
        dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.style.display = 'none'; });
        dlg.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); dlg.style.display = 'none'; } });
        // An open menu pulls focus back to itself; keep this dialog's focus out of its sight.
        dlg.addEventListener('focusin', (e) => e.stopPropagation());
        document.body.appendChild(dlg);
    }
    const current = personalTheme() ? personalRef : '';
    const choice = (t) => {
        const on = t.ref === current;
        return `<button type="button" data-theme="${escapeHtml(t.ref)}" aria-pressed="${on}" style="display: flex; align-items: center; gap: 12px; width: 100%; padding: 10px; margin-bottom: 6px; border-radius: 8px; border: 1px solid ${on ? '#1f9d55' : 'rgba(255,255,255,0.08)'}; background: ${on ? 'rgba(31,157,85,0.15)' : '#242424'}; color: #eee; cursor: pointer; text-align: left; font-size: 1em;">`
            + `<span style="display: inline-flex; width: 38px; height: 26px; border-radius: 5px; overflow: hidden; border: 1px solid rgba(255,255,255,0.15); flex-shrink: 0;"><span style="flex: 2; background: ${escapeHtml(t.background)};"></span><span style="flex: 1; background: ${escapeHtml(t.accent)};"></span></span><span>${escapeHtml(t.name)}</span></button>`;
    };
    const groups = [...new Set(userThemes.map(t => t.group))];
    dlg.innerHTML = `
        <div style="width: 100%; max-width: 380px; max-height: 100%; overflow-y: auto; box-sizing: border-box; background: #1b1b1b; color: #eee; border: 1px solid rgba(255,255,255,0.1); border-radius: 12px; padding: 18px; box-shadow: 0 10px 40px rgba(0,0,0,0.7);">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;">
                <h3 style="margin: 0; font-weight: 500;">My Theme</h3>
                <button type="button" data-close aria-label="Close" style="background: none; border: none; color: #aaa; font-size: 1.6em; cursor: pointer; line-height: 1;">&times;</button>
            </div>
            <div style="color: #999; font-size: 0.9em; margin-bottom: 12px;">Only changes how Jellyfin looks for you.</div>
            ${choice({ ref: '', name: 'Server theme (default)', accent: serverSettings.AccentColor, background: pageColour(serverSettings) })}
            ${groups.map(g => `<div style="color: #888; font-size: 0.85em; margin: 12px 0 6px;">${escapeHtml(g)}</div>` + userThemes.filter(t => t.group === g).map(choice).join('')).join('')}
        </div>`;
    dlg.querySelector('[data-close]').addEventListener('click', () => { dlg.style.display = 'none'; });
    dlg.querySelectorAll('[data-theme]').forEach(b => b.addEventListener('click', () => {
        saveUserTheme(b.getAttribute('data-theme'));
        openMyTheme();                              // redraw with the new selection marked
    }));
    dlg.style.display = 'flex';
    (dlg.querySelector('[aria-pressed="true"]') || dlg.querySelector('[data-close]')).focus();
}

// ---- Night mode ----

function updateNight() {
    const root = document.documentElement;
    if (!serverSettings || !serverSettings.NightMode) { root.classList.remove('tb-night'); return; }
    const h = new Date().getHours();
    const s = Number(serverSettings.NightStart), e = Number(serverSettings.NightEnd);
    const night = s === e ? false : s < e ? (h >= s && h < e) : (h >= s || h < e);
    root.classList.toggle('tb-night', night);
}

// ---- The editor, loaded when it's first opened ----

let isAdmin = false, checkedUserId = null, editorPromise = null;

function openEditor() {
    if (!isAdmin) return Promise.resolve();
    if (!editorPromise) {
        editorPromise = new Promise((resolve, reject) => {
            const css = document.createElement('link');
            css.rel = 'stylesheet';
            css.href = url('editor.css') + '?v=' + TB_VERSION;
            document.head.appendChild(css);
            const js = document.createElement('script');
            js.src = url('editor-ui.js') + '?v=' + TB_VERSION;
            js.onload = resolve;
            js.onerror = () => { js.remove(); css.remove(); editorPromise = null; reject(new Error('editor-ui.js did not load')); };
            document.head.appendChild(js);
        });
    }
    return editorPromise.then(() => window.ThemeBuilder.editor.open()).catch(err => {
        console.error('[ThemeBuilder] Could not open the Theme Editor', err);
        Dashboard.alert('The Theme Editor could not be loaded. Refresh the page and try again.');
    });
}

function refreshAdminState() {
    const uid = userId();
    if (!uid) { isAdmin = false; checkedUserId = null; return; }
    if (uid === checkedUserId) return;
    checkedUserId = uid;
    ApiClient.getCurrentUser().then(user => {
        isAdmin = !!(user && user.Policy && user.Policy.IsAdministrator);
        injectEntryPoints();
        loadUserTheme();
    }).catch(() => { isAdmin = false; checkedUserId = null; });
}

// ---- User menu entries ----

// Inline SVGs so the icons don't depend on which glyphs the web client's icon font ships.
const brushIcon = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true" style="display:block;flex-shrink:0;"><path d="M7 14c-1.66 0-3 1.34-3 3 0 1.31-1.16 2-2 2 .92 1.22 2.49 2 4 2 2.21 0 4-1.79 4-4 0-1.66-1.34-3-3-3zm13.71-9.37-1.34-1.34a.996.996 0 0 0-1.41 0L9 12.25 11.75 15l8.96-8.96a.996.996 0 0 0 0-1.41z"/></svg>';
const paletteIcon = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true" style="display:block;flex-shrink:0;"><path d="M12 3a9 9 0 0 0 0 18c.83 0 1.5-.67 1.5-1.5 0-.39-.15-.74-.39-1.01-.23-.26-.38-.61-.38-.99 0-.83.67-1.5 1.5-1.5H16c2.76 0 5-2.24 5-5 0-4.42-4.03-8-9-8zm-5.5 9c-.83 0-1.5-.67-1.5-1.5S5.67 9 6.5 9 8 9.67 8 10.5 7.33 12 6.5 12zm3-4C8.67 8 8 7.33 8 6.5S8.67 5 9.5 5s1.5.67 1.5 1.5S10.33 8 9.5 8zm5 0c-.83 0-1.5-.67-1.5-1.5S13.67 5 14.5 5s1.5.67 1.5 1.5S15.33 8 14.5 8zm3 4c-.83 0-1.5-.67-1.5-1.5S16.67 9 17.5 9s1.5.67 1.5 1.5-.67 1.5-1.5 1.5z"/></svg>';

// Every variant of the user menu (legacy side drawer, legacy preferences page, MUI dropdown)
// has a Sign Out entry. We clone it so our entries inherit that menu's exact markup and
// styling, then swap in our icon, label and click handler, and insert them just above Sign Out.
function findLogoutEntries() {
    const entries = new Set();
    document.querySelectorAll('.btnLogout').forEach(e => entries.add(e));
    document.querySelectorAll('[data-testid="LogoutIcon"]').forEach(icon => {
        const item = icon.closest('[role="menuitem"], li, a, button');
        if (item) entries.add(item);
    });
    return Array.from(entries).filter(e => !e.hasAttribute('data-tb-entry'));
}

function closeMenus() {
    // MUI dropdown: clicking its backdrop closes it. Use the open menu's own backdrop (the last open one): the
    // first backdrop on the page can belong to something else, which left the menu open, and an open MUI menu
    // keeps pulling keyboard focus back to itself, so the editor's text boxes couldn't be typed in.
    const open = Array.from(document.querySelectorAll('.MuiModal-root:not(.MuiModal-hidden), .MuiPopover-root, .MuiMenu-root'))
        .filter(m => m.querySelector('.MuiBackdrop-root'));
    const menu = open[open.length - 1];
    if (menu) {
        menu.querySelector('.MuiBackdrop-root').click();
        menu.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    }
    // Legacy side drawer.
    if (document.querySelector('.mainDrawer') && window.Emby && Emby.Page && Emby.Page.closeDrawer) {
        try { Emby.Page.closeDrawer(); } catch (e) { /* ignore */ }
    }
    document.body.classList.remove('drawerIsOpen');
}

function buildEntryFrom(logoutEl, kind, label, icon, onClick) {
    const entry = logoutEl.cloneNode(true);
    entry.setAttribute('data-tb-entry', kind);
    entry.removeAttribute('id');
    entry.classList.remove('btnLogout');
    if (entry.hasAttribute('href')) entry.setAttribute('href', '#');
    entry.querySelectorAll('[id]').forEach(e => e.removeAttribute('id'));

    // Icon: replace the Sign Out icon (font glyph or MUI svg) with ours, keeping layout classes.
    const oldIcon = entry.querySelector('.navMenuOptionIcon, .listItemIcon, .MuiListItemIcon-root, .material-icons, svg');
    if (oldIcon) {
        if (oldIcon.tagName.toLowerCase() === 'svg') {
            oldIcon.outerHTML = icon;
        } else {
            // Drop the glyph classes (e.g. "material-icons exit_to_app") so the font doesn't draw over our svg.
            oldIcon.className = oldIcon.className.split(/\s+/)
                .filter(c => c && (c.indexOf('Icon') !== -1 || c.indexOf('icon') !== -1 || c.indexOf('Mui') === 0) && c !== 'material-icons')
                .join(' ');
            oldIcon.style.display = 'inline-flex';
            oldIcon.style.alignItems = 'center';
            oldIcon.innerHTML = icon;
        }
    }

    // Label: the deepest element whose text is the Sign Out label.
    const labelEl = entry.querySelector('.navMenuOptionText, .listItemBodyText, .MuiListItemText-primary, .MuiTypography-root')
        || Array.from(entry.querySelectorAll('*')).reverse().find(e => e.children.length === 0 && e.textContent.trim());
    if (labelEl) labelEl.textContent = label;
    else entry.appendChild(document.createTextNode(label));

    // Capture phase + stopImmediatePropagation so the cloned Sign Out behaviour can never fire.
    entry.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        closeMenus();
        onClick();
    }, true);

    return entry;
}

// "My Theme" for everyone when the admin allows personal themes; "Theme Editor" for administrators.
function injectEntryPoints() {
    const wanted = [];
    // Not inside the editor's own phone / TV preview.
    const inFrame = document.documentElement.hasAttribute('data-tb-frame');
    if (inFrame) return;
    if (serverSettings && userThemes.length) wanted.push({ kind: 'mytheme', label: 'My Theme', icon: paletteIcon, onClick: openMyTheme });
    if (isAdmin) wanted.push({ kind: 'editor', label: 'Theme Editor', icon: brushIcon, onClick: openEditor });

    document.querySelectorAll('[data-tb-entry]').forEach(e => {
        if (!wanted.some(w => w.kind === e.getAttribute('data-tb-entry'))) e.remove();
    });
    if (!wanted.length) return;

    findLogoutEntries().forEach(logoutEl => {
        const parent = logoutEl.parentElement;
        if (!parent) return;
        wanted.forEach(w => {
            if (parent.querySelector(`:scope > [data-tb-entry="${w.kind}"]`)) return;
            parent.insertBefore(buildEntryFrom(logoutEl, w.kind, w.label, w.icon, w.onClick), logoutEl);
        });
    });
}

function start() {
    // Wait for Jellyfin's core API to initialize.
    if (!window.ApiClient || !window.Dashboard) { setTimeout(start, 200); return; }

    // The web client is a SPA: menus are re-rendered and users can log in/out without a page load, so keep re-checking
    // as the DOM changes. Pages change many times a second while scrolling (posters load in as you go), so the checks
    // run at most once per frame, before the next paint: a menu still shows its entries straight away.
    let accentTimer = null, checkScheduled = false;
    new MutationObserver(() => {
        if (checkScheduled) return;
        checkScheduled = true;
        requestAnimationFrame(() => {
            checkScheduled = false;
            refreshAdminState();
            injectEntryPoints();
            markPage();
            // The web client may have rendered Custom CSS again.
            if (liveCss !== null || document.getElementById('tb-runtime-theme')) updateLayers();
            // Details pages fill in their artwork after navigation; check shortly after changes settle.
            if (serverSettings && serverSettings.AutoAccentFromBackdrop) {
                clearTimeout(accentTimer);
                accentTimer = setTimeout(updateAutoAccent, 300);
            }
        });
    }).observe(document.body, { childList: true, subtree: true });
    refreshAdminState();
    watchScroll();
    watchPage();
    loadServerSettings().then(() => {
        injectEntryPoints();
        markPage();
        updateNight();
        setInterval(updateNight, 60000);
        updateAutoAccent();
    });
}

// Marks <html> with what the page is showing, for the banner layouts. CSS could ask with :has(), but TV browsers from before
// 2023 can't, and drop the rule: tb-details (a details page), tb-art (it has a backdrop), tb-mui (the newer top bar).
// The details page picture in the TV layout. Jellyfin's own banner is for the other layouts, and its Backdrops setting is off by
// default. Themes with a Banner Style ask for it with --tb-tv-picture and style it (bannerCss in shared/theme.js).
let tvPictureFor = null;
function tvPicture() {
    const root = document.documentElement.classList;
    const id = root.contains('tb-tv') && root.contains('layout-tv') && root.contains('tb-details')
        ? (/[?&]id=([0-9a-f-]+)/i.exec(location.hash) || [])[1] || null : null;
    if (id === tvPictureFor) return;
    // Asked again on the next change if not: the theme may still be loading.
    const wanted = !id || getComputedStyle(document.documentElement).getPropertyValue('--tb-tv-picture').trim() === '1';
    if (!wanted && !tvPictureFor) return;
    tvPictureFor = wanted ? id : null;
    root.remove('tb-tv-art');
    let layer = document.getElementById('tb-tv-art');
    if (layer) layer.style.backgroundImage = '';
    if (!tvPictureFor) return;
    const api = window.ApiClient;
    api.getItem(api.getCurrentUserId(), id).then((item) => {
        const own = item.BackdropImageTags && item.BackdropImageTags[0], parent = item.ParentBackdropImageTags && item.ParentBackdropImageTags[0];
        if (id !== tvPictureFor || !(own || parent)) return;
        const url = api.getScaledImageUrl(own ? item.Id : item.ParentBackdropItemId, { type: 'Backdrop', tag: own || parent, maxWidth: 1920, quality: 80 });
        if (!layer) {
            layer = document.createElement('div');
            layer.id = 'tb-tv-art';
            document.body.insertBefore(layer, document.body.firstChild);
        }
        layer.style.backgroundImage = `url("${url}")`;
        root.add('tb-tv-art');
    }).catch(() => { /* no picture */ });
}

let watchedBar = null, barSize = null;
function markPage() {
    const root = document.documentElement.classList, layer = document.querySelector('.backgroundContainer');
    root.toggle('tb-details', !!document.querySelector('.itemDetailPage:not(.hide)'));
    root.toggle('tb-art', !!layer && layer.classList.contains('withBackdrop'));
    tvPicture();
    root.toggle('tb-home-art', !!document.querySelector('.homePage:not(.hide) .is-active .homeSectionsContainer.seasonalPicksBannerAdded .seasonalPicksBannerContainer'));
    const bar = document.querySelector('.MuiAppBar-root > .MuiToolbar-root');
    root.toggle('tb-mui', !!document.querySelector('.MuiAppBar-root'));
    // Its height follows the text size (65px on a TV); the home banner reaches up behind it.
    if (bar !== watchedBar && window.ResizeObserver) {
        if (barSize) barSize.disconnect();
        watchedBar = bar;
        if (bar) {
            barSize = new ResizeObserver(() => { if (bar.offsetHeight) document.documentElement.style.setProperty('--tb-bar', bar.getBoundingClientRect().height + 'px'); });
            barSize.observe(bar);
        }
    }
}

function watchPage() {
    // TV hardware, whatever layout Jellyfin is in: some TV apps run the desktop layout.
    document.documentElement.classList.toggle('tb-tv', document.documentElement.getAttribute('data-tb-frame') === 'tv' || /Tizen|Web0S|webOS|SMART-TV|SmartTV|HbbTV/i.test(navigator.userAgent || ''));
    ['viewbeforeshow', 'viewshow', 'hashchange'].forEach(type => window.addEventListener(type, () => { markPage(); setTimeout(markPage, 60); }, true));
    const layer = document.querySelector('.backgroundContainer');
    if (layer) new MutationObserver(markPage).observe(layer, { attributes: true, attributeFilter: ['class'] });
    markPage();
}

// Marks <html> with "tb-scrolled" once the page is scrolled, for the "transparent header at the top" option. Scroll
// events don't bubble, so listen in the capture phase and only look at vertical scrollers: horizontal card rows
// (scrollHeight == clientHeight) and our own panel are ignored.
function watchScroll() {
    const root = document.documentElement;
    // Tells the CSS the scroll watcher runs, so the transparent top bar can rely on tb-scrolled.
    root.classList.add('tb-js');
    const update = (target) => {
        const t = target && target !== document && target.scrollHeight !== undefined ? target : document.scrollingElement;
        if (!t || (t.closest && t.closest('#tb-live-panel'))) return;
        if (t !== document.scrollingElement && t.scrollHeight <= t.clientHeight + 5) return;
        root.classList.toggle('tb-scrolled', t.scrollTop > 10);
    };
    document.addEventListener('scroll', (e) => update(e.target), { capture: true, passive: true });
    // A new page starts at the top.
    window.addEventListener('hashchange', () => setTimeout(() => update(null), 50));
}

// For the editor and the plugin's Dashboard page.
if (!window.ThemeBuilder) {
    window.ThemeBuilder = {
        version: TB_VERSION,
        openEditor,
        openMyTheme,
        runDiagnostics: () => openEditor().then(() => window.ThemeBuilder.editor && window.ThemeBuilder.editor.diagnose()),
        setLive,
        refreshSaved,
        pageArtworkUrl,
        paletteFromImage
    };
    // The test page (tests/editor-test.html) uses the parts without starting the runtime.
    if (window.__TB_TEST__) {
        window.__TBRuntime = { markPage, rgbToHsl, hslToHex, updateLayers, renderRuntimeTheme, asRef, saveUserTheme,
            setAccent: (a) => { autoAccent = a; renderRuntimeTheme(); },
            setServer: (settings, themes) => { serverSettings = settings; userThemes = themes || []; } };
    } else start();
}
