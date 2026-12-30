// ---- Editor state: values, live preview, unsaved changes, undo/redo, filtering ----

const TB_VERSION = "__TB_VERSION__";
const DEVICE_NAMES = { browser: 'browsers', phone: 'phones', tv: 'TV apps' };
const ALL_DEVICES = ['browser', 'phone', 'tv'];
const sections = fields.filter(f => f.section);
fields.reduce((sec, f) => { if (f.section) return sec + 1; f._sec = sec; return sec; }, -1);

let library = null;             // everything saved on the server: { settings, themes, schedule, history, active }
let savedSnapshot = null;       // settings as last loaded/saved
let editHistory = [];           // settings snapshots (JSON)
let editHistoryPos = -1;
let historyTimer = null;
let restoringHistory = false;
let previewMode = 'page';       // page (this one, beside the panel), phone or tv (the web client in a frame)

const el = (id) => document.getElementById('tb_' + id);
const rowOf = (id) => document.querySelector(`#tb-live-panel .tb-field[data-id="${id}"]`);
const escapeHtml = (t) => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// US spellings find the British ones the labels use.
const searchText = (s) => String(s).toLowerCase().replace(/colou?r/g, 'colour').replace(/cent(er|re)/g, 'centre').replace(/gr[ae]y/g, 'grey').replace(/favou?rite/g, 'favourite');

function readValues() {
    const v = {};
    fields.forEach(f => { if (f.id) v[f.id] = f.type === 'checkbox' ? el(f.id).checked : el(f.id).value; });
    return v;
}

// Shows settings in the panel: made complete first, so an older or partial theme works too.
function writeValues(saved) {
    const v = normaliseSettings(saved);
    fields.forEach(f => {
        if (!f.id) return;
        if (f.type === 'checkbox') el(f.id).checked = v[f.id];
        else el(f.id).value = v[f.id];
    });
}

function setValues(saved) {
    writeValues(saved);
    applyLive();
}

const isDirty = () => savedSnapshot !== null && JSON.stringify(readValues()) !== savedSnapshot;

// Why an option does nothing right now, or ''.
function inactiveReason(f, v) {
    if (!needMet(f, v)) {
        if (!f.needs) return 'Takes effect with a background image, accent glow or gradient set.';
        const n = f.needs, name = '"' + optionById[n.id].label.replace(/ \(.*\)$/, '') + '"';
        return n.off ? `Has no effect while ${name} is on.`
            : n.on ? `Takes effect with ${name} on.`
            : n.set ? `Takes effect once ${name} is set.`
            : n.is ? `Only for ${name}: ${optionById[n.id].options.find(o => o[0] === n.is)[1].replace(/ \(.*\)$/, '')}.`
            : n.not ? `Takes effect with a ${name} picked.`
            : n.above !== undefined ? `Takes effect with ${name} above ${n.above}.`
            : `Only shows while ${name} is below ${n.below}.`;
    }
    const device = previewMode === 'page' ? 'browser' : previewMode;
    return (f.devices || ALL_DEVICES).indexOf(device) === -1 ? `Not used on ${DEVICE_NAMES[device]}, which you're previewing.` : '';
}

function applyLive() {
    const v = readValues(), css = buildCss(v);
    window.ThemeBuilder.setLive(css);
    updateFrame(css);
    updateTvFocusPreview(v, css);

    let changed = 0;
    fields.forEach(f => {
        if (!f.id) return;
        const row = rowOf(f.id), hint = el('hint_' + f.id), why = inactiveReason(f, v);
        const isChanged = String(v[f.id]) !== String(f.default);
        if (isChanged) changed++;
        row.classList.toggle('tb-changed', isChanged);
        row.classList.toggle('tb-inactive', !!why);
        if (hint.textContent !== why) hint.textContent = why;
        // Number and hex boxes follow their slider or picker (unless being typed in).
        const box = el('num_' + f.id);
        if (box && document.activeElement !== box) box.value = v[f.id];
    });
    el('changed_count').textContent = changed ? String(changed) : '';
    const panel = document.getElementById('tb-live-panel');
    panel.style.setProperty('--tb-accent', v.AccentColor);
    panel.style.setProperty('--tb-accent-text', contrastText(v.AccentColor));
    // The accent as text and dots on the panel's own dark background, where a dark one would vanish.
    panel.style.setProperty('--tb-accent-on', readableOn(v.AccentColor, '#111111'));
    // Folding and the Essentials view depend on the values (and on what's changed).
    applyFilter();
    recordHistory();
}

// Snapshots are taken 400 ms after the last change, so dragging a slider is one undo step.
function recordHistory() {
    if (restoringHistory || savedSnapshot === null) return;
    clearTimeout(historyTimer);
    historyTimer = setTimeout(() => {
        const snap = JSON.stringify(readValues());
        if (snap === editHistory[editHistoryPos]) return;
        editHistory = editHistory.slice(0, editHistoryPos + 1);
        editHistory.push(snap);
        if (editHistory.length > 100) editHistory.shift();
        editHistoryPos = editHistory.length - 1;
        updateHistoryButtons();
    }, 400);
    updateHistoryButtons();
}

function stepHistory(dir) {
    clearTimeout(historyTimer);
    // A change still waiting to be recorded counts as the newest step.
    const current = JSON.stringify(readValues());
    if (current !== editHistory[editHistoryPos]) {
        editHistory = editHistory.slice(0, editHistoryPos + 1);
        editHistory.push(current);
        editHistoryPos = editHistory.length - 1;
    }
    const target = editHistoryPos + dir;
    if (target < 0 || target >= editHistory.length) return;
    editHistoryPos = target;
    restoringHistory = true;
    setValues(JSON.parse(editHistory[editHistoryPos]));
    restoringHistory = false;
    updateHistoryButtons();
}

function updateHistoryButtons() {
    const pending = savedSnapshot !== null && JSON.stringify(readValues()) !== editHistory[editHistoryPos];
    el('undo_btn').disabled = !(editHistoryPos > 0 || pending);
    el('redo_btn').disabled = pending || editHistoryPos >= editHistory.length - 1;
    el('save_btn').disabled = !isDirty();
}

// Small per-browser preferences of the editor itself.
const prefs = {
    get(key, fallback) { try { const x = localStorage.getItem('tb-' + key); return x === null ? fallback : x; } catch (e) { return fallback; } },
    set(key, value) { try { localStorage.setItem('tb-' + key, value); } catch (e) { /* storage unavailable */ } }
};
let activeGroup = prefs.get('group', '');
let essentialsOnly = prefs.get('essentials', '1') !== '0';

// Which options show: search text and "Changed only" (both look across every group), else the group tab and the
// Essentials view. Options that hang off a checkbox fold away while it doesn't let them work (search and Changed only
// still find them, greyed out). A search shows matches even inside collapsed sections.
function applyFilter() {
    const term = searchText(el('search').value.trim());
    const changedOnly = el('changed_only').checked;
    const browsing = !term && !changedOnly;
    const v = readValues();
    let any = false, essentialHidden = 0;
    document.querySelectorAll('#tb-live-panel .tb-section').forEach(s => {
        let visible = 0;
        const inGroup = !browsing || !activeGroup || s.getAttribute('data-group') === activeGroup;
        const shownIds = new Set();
        s.querySelectorAll('.tb-field').forEach(row => {
            const f = optionById[row.getAttribute('data-id')], changed = row.classList.contains('tb-changed');
            const parent = f.needs ? optionById[f.needs.id] : null;
            let match = inGroup && (!term || row.getAttribute('data-text').indexOf(term) !== -1) && (!changedOnly || changed);
            if (match && browsing && parent) {
                // Folded away under an unticked (or ticked, for "Hide …") checkbox; otherwise shown with its parent.
                if (parent.type === 'checkbox' && !needMet(f, v)) match = false;
                else if (essentialsOnly && !shownIds.has(parent.id) && !changed) match = false;
            } else if (match && browsing && essentialsOnly && !f.essential && !changed) {
                match = false;
                essentialHidden++;
            }
            row.style.display = match ? '' : 'none';
            if (match) { visible++; shownIds.add(f.id); }
        });
        s.querySelectorAll('.tb-hide-list').forEach(h => {
            h.style.display = [...h.querySelectorAll('.tb-field')].some(row => row.style.display !== 'none') ? '' : 'none';
        });
        s.style.display = visible ? '' : 'none';
        s.classList.toggle('tb-searching', !!term);
        if (visible) any = true;
    });
    document.querySelectorAll('#tb-live-panel .tb-group').forEach(b => {
        const active = b.getAttribute('data-group') === activeGroup;
        b.classList.toggle('tb-active', active);
        b.setAttribute('aria-pressed', String(active));
    });
    const ess = el('essentials_btn');
    ess.style.visibility = browsing ? '' : 'hidden';
    ess.textContent = essentialsOnly ? `Show all options${essentialHidden ? ` (${essentialHidden} more)` : ''}` : 'Show essentials only';
    const none = el('no_results');
    none.textContent = changedOnly && !term ? 'Nothing is changed from the defaults.' : 'No options match your search.';
    none.style.display = any ? 'none' : '';
}

function setGroup(group) {
    activeGroup = group;
    prefs.set('group', group);
    applyFilter();
    el('scroll').scrollTop = 0;
    el('body').scrollTop = 0;   // what scrolls on phones
}

function showToast(text) {
    const t = el('toast');
    t.textContent = text;
    t.classList.add('tb-on');
    clearTimeout(t._timer);
    t._timer = setTimeout(() => t.classList.remove('tb-on'), 4000);
}

// An admin call to the plugin. Fails with the server's own explanation.
function api(method, path, body) {
    return ApiClient.ajax({
        type: method, url: ApiClient.getUrl('ThemeBuilder/' + path), dataType: 'json',
        contentType: 'application/json', data: body === undefined ? undefined : JSON.stringify(body)
    }).catch(err => (err && typeof err.text === 'function' ? err.text() : Promise.resolve('')).then(text => {
        throw new Error(text && text.length < 200 && text.indexOf('<') === -1 ? text : 'The server didn\'t accept it' + (err && err.status ? ' (HTTP ' + err.status + ')' : '') + '.');
    }));
}
