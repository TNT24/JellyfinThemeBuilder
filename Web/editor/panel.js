// ---- The panel: markup, controls, opening, saving and closing ----

const svg = (d) => `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
// Inline SVG: the web client's icon font doesn't have every glyph.
const ICON = {
    undo: svg('<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>'),
    redo: svg('<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>'),
    more: svg('<circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/>'),
    export: svg('<path d="M12 15V3"/><path d="m7 8 5-5 5 5"/><path d="M5 15v4a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4"/>'),
    import: svg('<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 15v4a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4"/>'),
    history: svg('<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l3 2"/>'),
    library: svg('<rect x="3" y="4" width="7" height="16" rx="1.5"/><rect x="14" y="4" width="7" height="7" rx="1.5"/><rect x="14" y="15" width="7" height="5" rx="1.5"/>'),
    schedule: svg('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>'),
    reset: svg('<path d="M4 4v6h6"/><path d="M4.5 15a8 8 0 1 0 .8-7.5L4 10"/>'),
    diag: svg('<path d="M3 12h4l2-6 4 12 2-6h6"/>'),
    browser: svg('<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>'),
    phone: svg('<rect x="7" y="2.5" width="10" height="19" rx="2"/><path d="M11 18.5h2"/>'),
    tv: svg('<rect x="2.5" y="6" width="19" height="13" rx="2"/><path d="m8 2.5 4 3.5 4-3.5"/>'),
    pick: svg('<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="1.5"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>'),
    grow: svg('<path d="m6 15 6-6 6 6"/>')
};

// Icons after an option's label, for options that don't take effect everywhere.
function deviceBadge(f) {
    const on = f.devices || ALL_DEVICES, missing = ALL_DEVICES.filter(x => on.indexOf(x) === -1);
    if (!missing.length && !f.deviceNote) return '';
    const tip = 'Takes effect on ' + on.map(x => DEVICE_NAMES[x]).join(' and ')
        + (missing.length ? ', not on ' + missing.map(x => DEVICE_NAMES[x]).join(' or ') : '') + '.'
        + (missing.indexOf('tv') !== -1 ? ' (A TV app that loads the server\'s plugins, like Jellyfin Desktop for Tizen, behaves like a browser.)' : '')
        + (f.deviceNote ? ' ' + f.deviceNote : '');
    return `<span class="tb-dev" role="img" title="${escapeHtml(tip)}" aria-label="${escapeHtml(tip)}">${on.map(x => ICON[x]).join('')}${missing.length ? '' : '*'}</span>`;
}

function fieldHtml(f, short) {
    const id = 'tb_' + f.id, label = short || f.label;
    const text = searchText([f.label, sections[f._sec].section, sections[f._sec].group, f.keywords || ''].join(' '));
    const open = (extra) => `<div class="tb-field${extra}" data-id="${f.id}" data-text="${escapeHtml(text)}">`;
    const close = `<div class="tb-hint" id="tb_hint_${f.id}"></div></div>`;
    const reset = `<button type="button" class="tb-reset-one" data-reset="${f.id}" title="Back to the default" aria-label="Reset ${escapeHtml(f.label)}">${ICON.reset}</button>`;
    const child = f.needs ? ' tb-child' : '';
    if (f.type === 'checkbox') {
        return open(short ? ' tb-hide-item' : child) + `<div class="tb-row"><label class="tb-check"><input type="checkbox" id="${id}" /><span>${label}${deviceBadge(f)}</span></label>${short ? '' : reset}</div>` + close;
    }
    const head = `<label for="${id}">${label}${deviceBadge(f)}</label>`;
    if (f.type === 'select') {
        return open(child) + `<div class="tb-row">${head}${reset}</div><select id="${id}" class="tb-ctl tb-wide">${f.options.map(o => `<option value="${o[0]}">${o[1]}</option>`).join('')}</select>` + close;
    }
    if (f.type === 'range') {
        return open(child) + `<div class="tb-row">${head}${reset}<input type="number" id="tb_num_${f.id}" class="tb-num" data-for="${f.id}" min="${f.min}" max="${f.max}" step="${f.step}" aria-label="${escapeHtml(f.label)}, as a number" /></div>`
            + `<input type="range" id="${id}" min="${f.min}" max="${f.max}" step="${f.step}" />` + close;
    }
    if (f.type === 'color') {
        return open(child) + `<div class="tb-row">${head}${reset}<input type="color" id="${id}" /><input type="text" id="tb_num_${f.id}" class="tb-num tb-hex" data-for="${f.id}" maxlength="7" spellcheck="false" aria-label="${escapeHtml(f.label)}, as a hex code" /></div>`
            + (f.id === 'AccentColor' ? '<div class="tb-inline"><button type="button" id="tb_swatch_btn" class="tb-tool-btn">Suggest from this page</button><span id="tb_swatches"></span></div>' : '') + close;
    }
    return open(child) + `<div class="tb-row">${head}${reset}</div><input type="text" id="${id}" class="tb-ctl tb-wide" />` + close;
}

// Each section is its own block with a Reset. Its plain "Hide …" checkboxes go together in a compact list at its end (a
// Hide that other options depend on stays in place).
function sectionHtml(s, index) {
    const own = fields.filter(f => f.id && f._sec === index);
    const inHideList = (f) => f.type === 'checkbox' && /^Hide/.test(f.id) && !fields.some(x => x.needs && x.needs.id === f.id);
    const hides = own.filter(inHideList);
    const short = (f) => { const t = f.label.replace(/^Hide /, ''); return t.charAt(0).toUpperCase() + t.slice(1); };
    return `<section class="tb-section" data-sec="${index}" data-group="${s.group}">
        <h3><button type="button" class="tb-sec-toggle" data-sec="${index}" aria-expanded="false"><span class="tb-chev" aria-hidden="true">&#9662;</span>${s.section}</button>
            <button type="button" class="tb-sec-reset" data-sec="${index}">Reset section</button></h3>
        ${own.filter(f => !inHideList(f)).map(f => fieldHtml(f)).join('')}
        ${hides.length ? `<div class="tb-hide-list"><div class="tb-hide-head">Hide on this page</div><div class="tb-hide-grid">${hides.map(f => fieldHtml(f, short(f))).join('')}</div></div>` : ''}
    </section>`;
}

const modalHtml = (id, title, body, buttons, width) => `
    <div id="tb_${id}" class="tb-modal" role="dialog" aria-modal="true" aria-labelledby="tb_${id}_title" style="display: none;">
        <div class="tb-modal-box" style="max-width: ${width}px;"><h3 id="tb_${id}_title">${title}</h3>${body}<div class="tb-modal-btns">${buttons}</div></div>
    </div>`;

// Buttons the way the TV apps' web client marks remote focus (see tvfocus.js). Each pair: unfocused, then focused.
function tvStripHtml() {
    const icon = (d) => `<span class="material-icons"><svg viewBox="0 0 24 24" fill="currentColor"><path d="${d}"/></svg></span>`;
    const person = icon('M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z');
    const play = icon('M8 5v14l11-7z'), tick = icon('M9 16.17 4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z');
    const pair = (cls, content) => ['', ' tb-pf'].map(f => `<button type="button" tabindex="-1" class="${cls} show-focus${f}">${content}</button>`).join('');
    return `<div id="tb_pv_tvfocus" style="display: none;" aria-hidden="true">
        <div class="tb-note">Remote focus in the standard TV apps, which use an older web client than the preview: each pair is unfocused, then focused.</div>
        <div class="tb-pf-row tb-pf-skin"><span class="tb-pf-tabs" style="display: flex;">
            <button type="button" tabindex="-1" class="emby-tab-button emby-button emby-tab-button-active show-focus">Home</button>
            <button type="button" tabindex="-1" class="emby-tab-button emby-button show-focus tb-pf">Movies</button></span>
            ${pair('headerButton headerUserButton paper-icon-button-light', person)}</div>
        <div class="tb-pf-row tb-pf-detail"><span class="mainDetailButtons" style="display: flex; gap: 4px; align-items: center;">
            ${pair('button-flat btnPlay detailButton emby-button', play)}${pair('button-flat btnPlaystate detailButton emby-button', tick)}</span>
            ${pair('raised button-submit emby-button', 'Sign In')}</div>
    </div>`;
}

function buildPanel() {
    const panel = document.createElement('div');
    panel.id = 'tb-live-panel';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', 'Theme Editor');
    const iconBtn = (id, icon, title, extra) => `<button id="tb_${id}" type="button" class="tb-icon-btn" title="${title}" aria-label="${title}"${extra || ''}>${ICON[icon]}</button>`;
    const menuItem = (id, icon, text) => `<button id="tb_${id}" type="button" class="tb-menu-item" role="menuitem">${ICON[icon]}<span>${text}</span></button>`;
    const mode = (id, icon, name, title) => `<button type="button" class="tb-pv-mode" data-mode="${id}" title="${title}">${ICON[icon]}<span>${name}</span></button>`;
    panel.innerHTML = `
        <header id="tb_header">
            <h2 id="tb_title" tabindex="-1">Theme Editor <small>v${TB_VERSION}</small></h2>
            ${iconBtn('grow_btn', 'grow', 'Taller or shorter')}
            ${iconBtn('undo_btn', 'undo', 'Undo (Ctrl+Z)', ' disabled')}
            ${iconBtn('redo_btn', 'redo', 'Redo (Ctrl+Y)', ' disabled')}
            <div class="tb-more">
                ${iconBtn('more_btn', 'more', 'More actions', ' aria-haspopup="true" aria-expanded="false"')}
                <div id="tb_more_menu" class="tb-menu" role="menu">
                    ${menuItem('library_btn', 'library', 'Saved themes…')}
                    ${menuItem('schedule_btn', 'schedule', 'Schedule…')}
                    ${menuItem('previous_btn', 'history', 'History…')}
                    <div class="tb-menu-sep"></div>
                    ${menuItem('export_btn', 'export', 'Export theme code…')}
                    ${menuItem('import_btn', 'import', 'Import theme code…')}
                    <div class="tb-menu-sep"></div>
                    ${menuItem('diag_btn', 'diag', 'Diagnostics')}
                </div>
            </div>
            <button id="tb_close_btn" type="button" class="tb-icon-btn" title="Close without saving" aria-label="Close without saving">&times;</button>
        </header>
        <div id="tb_notice" role="status" style="display: none;"></div>
        <div id="tb_body">
        <div id="tb_tools">
            <div class="tb-tools-row">
                <div class="tb-seg" role="group" aria-label="Preview">${mode('page', 'browser', 'This page', 'Preview on this page')}${mode('phone', 'phone', 'Phone', 'Preview Jellyfin at phone size')}${mode('tv', 'tv', 'TV', 'Preview Jellyfin\'s TV layout')}</div>
                <button id="tb_pick_btn" type="button" class="tb-tool-btn" title="Click something in the preview to find the options that style it">${ICON.pick}Pick</button>
            </div>
            <div class="tb-tools-row">
                <input id="tb_search" class="tb-ctl" type="search" placeholder="Search options…" aria-label="Search options" />
                <select id="tb_preset" class="tb-ctl" aria-label="Start from a preset or saved theme"></select>
            </div>
            <div id="tb_groups" class="tb-groups" role="group" aria-label="Option groups">
                ${[''].concat([...new Set(sections.map(s => s.group))]).map(g => `<button type="button" class="tb-group" data-group="${g}">${g || 'All'}</button>`).join('')}
            </div>
            <div class="tb-tools-row">
                <label class="tb-check"><input id="tb_changed_only" type="checkbox" /><span>Changed only <span id="tb_changed_count" class="tb-count"></span></span></label>
                <button id="tb_essentials_btn" type="button" class="tb-link"></button>
            </div>
        </div>
        <div id="tb_scroll">
            ${tvStripHtml()}
            ${sections.map(sectionHtml).join('')}
            <div id="tb_no_results" class="tb-note" style="display: none;"></div>
        </div>
        </div>
        <footer id="tb_footer">
            <button id="tb_reset_btn" type="button" class="tb-tool-btn">Reset all</button>
            <button id="tb_save_btn" type="button" class="tb-tool-btn tb-go" disabled>Save for everyone</button>
        </footer>
        <div id="tb_toast" role="status"></div>
        ${modalHtml('library', 'Theme library', '<div id="tb_library_tabs" class="tb-groups"></div><div id="tb_library_body"></div><div id="tb_library_msg" class="tb-error" role="alert"></div>',
            '<button type="button" class="tb-tool-btn" data-close>Close</button>', 560)}
        ${modalHtml('code', '', '<div id="tb_code_hint" class="tb-note"></div><textarea id="tb_code_text" spellcheck="false" aria-label="Theme code"></textarea><div id="tb_code_msg" role="status"></div>',
            '<button id="tb_code_cancel" type="button" class="tb-tool-btn" data-close>Close</button><button id="tb_code_copy" type="button" class="tb-tool-btn">Copy</button><button id="tb_code_apply" type="button" class="tb-tool-btn tb-go">Apply</button>', 560)}
        ${modalHtml('pick', 'Options that style this', '<div id="tb_pick_what" class="tb-note"></div><div id="tb_pick_list"></div>',
            '<button id="tb_pick_again" type="button" class="tb-tool-btn">Pick something else</button><button type="button" class="tb-tool-btn" data-close>Close</button>', 460)}
        ${modalHtml('diag', 'Diagnostics', '<div id="tb_diag_list"></div>',
            '<button id="tb_diag_rerun" type="button" class="tb-tool-btn">Run again</button><button type="button" class="tb-tool-btn" data-close>Close</button>', 560)}
        ${modalHtml('confirm', '', '<div id="tb_confirm_text" class="tb-note"></div>',
            '<button id="tb_confirm_keep" type="button" class="tb-tool-btn">Cancel</button><button id="tb_confirm_ok" type="button" class="tb-tool-btn tb-danger"></button>', 400)}`;
    document.body.appendChild(panel);
    wireWindow(panel);
    wireTools(panel);
    wireFields(panel);
    wireCode();
}

// A question inside the panel (browser dialogs would block the page). Resolves to true for the action button.
function confirmBox(title, text, action) {
    el('confirm_title').textContent = title;
    el('confirm_text').textContent = text;
    el('confirm_ok').textContent = action;
    el('confirm').style.display = 'flex';
    el('confirm_keep').focus();
    return new Promise(resolve => {
        const done = (ok) => () => { el('confirm').style.display = 'none'; resolve(ok); };
        el('confirm_ok').onclick = done(true);
        el('confirm_keep').onclick = done(false);
    });
}

const isTextBox = (t) => !!t && (t.tagName === 'TEXTAREA' || (t.tagName === 'INPUT' && /^(text|search|url|number)$/.test(t.type)));

function wireWindow(panel) {
    panel.addEventListener('focusin', (e) => {
        if (isTextBox(e.target)) panel.classList.add('tb-typing');
        // Open menus and dialogs trap focus by watching focusin on the document and pulling focus back to themselves;
        // keep the editor's focus to itself so its text boxes can always be typed in.
        e.stopPropagation();
    });
    panel.addEventListener('focusout', (e) => { if (isTextBox(e.target) && !isTextBox(e.relatedTarget)) panel.classList.remove('tb-typing'); });
    panel.addEventListener('keydown', (e) => {
        // The web client has its own shortcuts (and TV-style arrow keys); typing here isn't meant for it.
        e.stopPropagation();
        if (e.key === 'Escape') {
            const open = [...panel.querySelectorAll('.tb-modal')].filter(m => m.style.display !== 'none').pop();
            if (el('more_menu').classList.contains('tb-open')) { toggleMore(false); el('more_btn').focus(); }
            else if (open && open.id === 'tb_confirm') el('confirm_keep').click();
            else if (open) open.style.display = 'none';
            return;
        }
        if (!(e.ctrlKey || e.metaKey) || isTextBox(e.target)) return;
        const k = e.key.toLowerCase();
        if (k === 'z' && !e.shiftKey) { e.preventDefault(); stepHistory(-1); }
        else if (k === 'y' || (k === 'z' && e.shiftKey)) { e.preventDefault(); stepHistory(1); }
    });

    // Phones: the on-screen keyboard covers part of the page without shrinking it, so follow the visible part.
    const vv = window.visualViewport;
    const fit = () => {
        const root = document.documentElement.style;
        root.setProperty('--tb-vh', (vv ? vv.height : window.innerHeight) + 'px');
        root.setProperty('--tb-vt', (vv ? vv.offsetTop : 0) + 'px');
        fitFrame();
    };
    if (vv) { vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit); }
    window.addEventListener('resize', fit);
    fit();
    el('grow_btn').addEventListener('click', () => { panel.classList.toggle('tb-tall'); fitFrame(); });

    el('close_btn').addEventListener('click', () => {
        if (!isDirty()) { closePanel(); return; }
        confirmBox('Discard unsaved changes?', 'You changed settings since the last save. Closing throws those changes away.', 'Discard').then(ok => { if (ok) closePanel(); });
    });
    panel.querySelectorAll('.tb-modal [data-close]').forEach(b => b.addEventListener('click', () => { b.closest('.tb-modal').style.display = 'none'; }));
}

function toggleMore(open) {
    el('more_menu').classList.toggle('tb-open', open);
    el('more_btn').setAttribute('aria-expanded', String(open));
}

function wireTools(panel) {
    el('undo_btn').addEventListener('click', () => stepHistory(-1));
    el('redo_btn').addEventListener('click', () => stepHistory(1));
    el('more_btn').addEventListener('click', (e) => { e.stopPropagation(); toggleMore(!el('more_menu').classList.contains('tb-open')); });
    panel.addEventListener('click', () => toggleMore(false));
    el('library_btn').addEventListener('click', () => openLibrary('themes'));
    el('schedule_btn').addEventListener('click', () => openLibrary('schedule'));
    el('previous_btn').addEventListener('click', () => openLibrary('history'));
    el('diag_btn').addEventListener('click', runDiagnostics);
    el('diag_rerun').addEventListener('click', runDiagnostics);
    el('pick_btn').addEventListener('click', startPicking);
    el('pick_again').addEventListener('click', () => { el('pick').style.display = 'none'; startPicking(); });
    panel.querySelectorAll('.tb-pv-mode').forEach(b => b.addEventListener('click', () => setPreviewMode(b.getAttribute('data-mode'))));
    el('search').addEventListener('input', applyFilter);
    el('changed_only').addEventListener('change', applyFilter);
    el('groups').querySelectorAll('.tb-group').forEach(b => b.addEventListener('click', () => setGroup(b.getAttribute('data-group'))));
    el('essentials_btn').addEventListener('click', () => {
        essentialsOnly = !essentialsOnly;
        prefs.set('essentials', essentialsOnly ? '1' : '0');
        applyFilter();
    });
    // A preset or saved theme replaces every setting. Nothing is saved until Save.
    el('preset').addEventListener('change', () => {
        const theme = el('preset').value && themeByRef(el('preset').value);
        el('preset').value = '';
        if (theme) setValues(theme.settings);
    });
    el('reset_btn').addEventListener('click', () => { setValues({}); showToast('Everything is back to Jellyfin\'s defaults. Undo brings your theme back.'); });
    el('save_btn').addEventListener('click', save);
}

function wireFields(panel) {
    fields.forEach(f => {
        if (!f.id) return;
        el(f.id).addEventListener('input', applyLive);
        el(f.id).addEventListener('change', applyLive);
    });
    // Typed numbers and hex colours. Half-typed values wait; leaving the box shows the value in effect.
    panel.querySelectorAll('.tb-num').forEach(box => {
        const id = box.getAttribute('data-for'), hex = box.classList.contains('tb-hex');
        box.addEventListener('input', () => {
            const x = box.value.trim();
            if (hex ? !/^#[0-9a-f]{6}$/i.test(x) : (x === '' || !box.checkValidity())) return;
            el(id).value = x.toLowerCase();
            applyLive();
        });
        box.addEventListener('blur', () => { box.value = el(id).value; });
    });
    panel.querySelectorAll('.tb-reset-one').forEach(b => b.addEventListener('click', () => {
        const id = b.getAttribute('data-reset');
        setValues(Object.assign(readValues(), { [id]: optionById[id].default }));
        el(id).focus();
    }));
    panel.querySelectorAll('.tb-sec-reset').forEach(b => b.addEventListener('click', () => {
        const v = readValues();
        fields.forEach(f => { if (f.id && f._sec === Number(b.getAttribute('data-sec'))) v[f.id] = f.default; });
        setValues(v);
    }));
    // Sections start collapsed. The ones left open are remembered in this browser by name (so reordering sections is safe).
    let open = [];
    try { open = JSON.parse(prefs.get('open-names', '[]')); } catch (e) { /* start collapsed */ }
    panel.querySelectorAll('.tb-section').forEach((s, i) => {
        const toggle = s.querySelector('.tb-sec-toggle');
        const show = () => toggle.setAttribute('aria-expanded', String(!s.classList.contains('tb-collapsed')));
        if (open.indexOf(sections[i].section) === -1) s.classList.add('tb-collapsed');
        show();
        toggle.addEventListener('click', () => {
            s.classList.toggle('tb-collapsed');
            show();
            prefs.set('open-names', JSON.stringify([...panel.querySelectorAll('.tb-section:not(.tb-collapsed)')].map(x => sections[Number(x.getAttribute('data-sec'))].section)));
        });
    });
    // Accent suggestions from the artwork on the current page.
    el('swatch_btn').addEventListener('click', () => {
        const out = el('swatches'), artwork = window.ThemeBuilder.pageArtworkUrl();
        out.textContent = artwork ? 'Looking…' : 'No artwork here. Open a title first.';
        if (!artwork) return;
        window.ThemeBuilder.paletteFromImage(artwork, 5).then(colors => {
            out.textContent = colors.length ? '' : 'No strong colours found.';
            colors.forEach(c => {
                const b = document.createElement('button');
                b.type = 'button'; b.className = 'tb-swatch'; b.title = c; b.style.background = c;
                b.setAttribute('aria-label', 'Use ' + c);
                b.addEventListener('click', () => { el('AccentColor').value = c; applyLive(); });
                out.appendChild(b);
            });
        });
    });
}

// Theme code: export the current (unsaved) settings as JSON, or paste JSON to import.
function wireCode() {
    const text = el('code_text'), msg = el('code_msg');
    const open = (exporting) => {
        el('code_title').textContent = exporting ? 'Export theme' : 'Import theme';
        el('code_hint').textContent = exporting ? 'Copy this code to back up or share the theme.'
            : 'Paste a theme code, then Apply. Options missing from the code go back to their defaults. Nothing is saved until you save.';
        text.value = exporting ? JSON.stringify({ themeBuilder: TB_VERSION, settings: readValues() }, null, 2) : '';
        text.readOnly = exporting;
        el('code_copy').style.display = exporting ? '' : 'none';
        el('code_apply').style.display = exporting ? 'none' : '';
        msg.textContent = '';
        el('code').style.display = 'flex';
        text.focus();
        if (exporting) text.select();
    };
    el('export_btn').addEventListener('click', () => open(true));
    el('import_btn').addEventListener('click', () => open(false));
    el('code_copy').addEventListener('click', () => {
        // navigator.clipboard needs HTTPS; execCommand also works over plain http on a LAN.
        text.select();
        let ok = false;
        try { ok = document.execCommand('copy'); } catch (e) { /* reported below */ }
        msg.className = '';
        msg.textContent = ok ? 'Copied.' : 'Select the text and press Ctrl+C to copy.';
    });
    el('code_apply').addEventListener('click', () => {
        let data = null;
        try { data = JSON.parse(text.value); } catch (e) { /* reported below */ }
        const settings = data && (data.settings || data);
        if (!settings || typeof settings !== 'object' || !fields.some(f => f.id && settings[f.id] !== undefined)) {
            msg.className = 'tb-error';
            msg.textContent = 'That doesn\'t look like a Theme Builder code.';
            return;
        }
        setValues(settings);
        el('code').style.display = 'none';
    });
}

function save() {
    const button = el('save_btn'), values = readValues();
    button.disabled = true;
    button.textContent = 'Saving…';
    return api('POST', 'save', { settings: values }).then(next => {
        setLibrary(next);
        savedSnapshot = JSON.stringify(values);
        showToast(next.active ? `Saved. "${next.active.name}" is scheduled now, so this shows from the day after ${dayText(next.active.end)}.` : 'Saved. Everyone gets it the next time they open or reload Jellyfin.');
        return window.ThemeBuilder.refreshSaved();
    }).catch(err => {
        console.error('[ThemeBuilder] Save failed', err);
        showToast('Saving failed: ' + err.message);
    }).then(() => { button.textContent = 'Save for everyone'; updateHistoryButtons(); });
}

function closePanel() {
    if (stopPicking) stopPicking();
    clearTimeout(historyTimer);
    closeFrame();
    previewMode = 'page';
    savedSnapshot = null;
    document.getElementById('tb-live-panel').classList.remove('tb-open');
    document.documentElement.classList.remove('tb-docked');
    // The saved theme takes over again.
    window.ThemeBuilder.setLive(null);
}

function openPanel() {
    if (!document.getElementById('tb-live-panel')) buildPanel();
    const panel = document.getElementById('tb-live-panel');
    if (panel.classList.contains('tb-open')) return Promise.resolve();
    // Without the saved theme the panel would show the defaults, and saving would replace the real one with them.
    return api('GET', 'library').then(saved => {
        setLibrary(saved);
        writeValues(saved.settings);
        savedSnapshot = JSON.stringify(readValues());
        editHistory = [savedSnapshot];
        editHistoryPos = 0;
        panel.classList.add('tb-open');
        document.documentElement.classList.add('tb-docked');
        setPreviewMode('page');
        el('title').focus({ preventScroll: true });
    }).catch(err => {
        console.error('[ThemeBuilder] Could not load the saved theme', err);
        Dashboard.alert('The Theme Editor could not load the saved theme: ' + err.message);
    });
}

window.ThemeBuilder.editor = {
    open: openPanel,
    diagnose: runDiagnostics
};
// For tests/editor-test.html.
if (window.__TB_TEST__) {
    window.__ThemeBuilderTest = { buildCss, tvFocusCss, optionsFor, revealField, needMet, normaliseSettings, personalSettings, accentTokens, pageColour,
        fields, optionById, PRESETS, PRESET_GROUPS, openPanel, defaultValues };
}
