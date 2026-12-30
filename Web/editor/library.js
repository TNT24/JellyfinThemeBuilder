// ---- Theme library: saved themes, the yearly schedule and earlier saves ----

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const dayText = (d) => Number(d.slice(3)) + ' ' + MONTHS[Number(d.slice(0, 2)) - 1];

let libraryTab = 'themes';
let scheduleDraft = [];

function themeByRef(ref) {
    if (ref.indexOf('preset:') === 0) return PRESETS[ref.slice(7)] ? { name: ref.slice(7), settings: PRESETS[ref.slice(7)] } : null;
    return library.themes.find(t => 'theme:' + t.id === ref) || null;
}

const presetOptions = () => PRESET_GROUPS.map(([group, names]) => `<optgroup label="${escapeHtml(group)}">${names.map(n => `<option value="preset:${escapeHtml(n)}">${escapeHtml(n)}</option>`).join('')}</optgroup>`).join('');
const savedOptions = () => library && library.themes.length
    ? `<optgroup label="Saved themes">${library.themes.map(t => `<option value="theme:${escapeHtml(t.id)}">${escapeHtml(t.name)}</option>`).join('')}</optgroup>` : '';

// Called whenever the server hands back the library: the dropdown, the schedule notice and an open dialog follow it.
function setLibrary(next) {
    library = next;
    el('preset').innerHTML = '<option value="">Start from…</option>' + savedOptions() + presetOptions();
    const a = library.active, notice = el('notice');
    notice.style.display = a ? '' : 'none';
    notice.textContent = a ? `Everyone sees "${a.name}" until ${dayText(a.end)} (scheduled). You're editing the everyday theme, which comes back after that.` : '';
    scheduleDraft = library.schedule.map(s => Object.assign({}, s));
    if (el('library').style.display !== 'none') renderLibrary();
}

function swatch(settings) {
    const v = normaliseSettings(settings);
    return `<span class="tb-mini" aria-hidden="true"><span style="flex: 2; background: ${pageColour(v)};"></span><span style="background: ${v.SurfaceColor};"></span><span style="background: ${v.AccentColor};"></span></span>`;
}

function openLibrary(tab) {
    libraryTab = tab || libraryTab;
    el('library').style.display = 'flex';
    renderLibrary();
    const first = el('library').querySelector('.tb-group.tb-active');
    if (first) first.focus();
}

function renderLibrary() {
    const tabs = [['themes', 'Saved themes'], ['schedule', 'Schedule'], ['history', 'History']];
    el('library_tabs').innerHTML = tabs.map(([id, name]) => `<button type="button" class="tb-group${id === libraryTab ? ' tb-active' : ''}" data-tab="${id}" aria-pressed="${id === libraryTab}">${name}</button>`).join('');
    el('library_tabs').querySelectorAll('button').forEach(b => b.addEventListener('click', () => openLibrary(b.getAttribute('data-tab'))));
    ({ themes: renderThemes, schedule: renderSchedule, history: renderHistory })[libraryTab](el('library_body'));
}

function libraryError(err) {
    const box = el('library_msg');
    box.textContent = err ? err.message : '';
}

// Runs a change on the server, then shows the result.
function change(promise, done) {
    libraryError(null);
    return promise.then(next => {
        setLibrary(next);
        if (done) showToast(done);
        // The change may alter what everyone sees now (a schedule for today, a theme that's showing).
        return window.ThemeBuilder.refreshSaved();
    }).catch(libraryError);
}

function renderThemes(body) {
    body.innerHTML = `
        <form id="tb_saveas" class="tb-inline">
            <input id="tb_saveas_name" class="tb-ctl" type="text" maxlength="60" placeholder="Name, e.g. Christmas" aria-label="Name for the current settings" required />
            <button type="submit" class="tb-tool-btn tb-go">Save current settings</button>
        </form>
        <p class="tb-note">Saving a theme here doesn't change what anyone sees. Load it and save, or schedule it.</p>
        ${library.themes.map(t => `
            <div class="tb-item" data-id="${escapeHtml(t.id)}">
                ${swatch(t.settings)}
                <span class="tb-item-main"><b>${escapeHtml(t.name)}</b>
                    <label><input type="checkbox" class="tb-share"${t.shared ? ' checked' : ''} /> Users can pick it in My Theme</label></span>
                <button type="button" class="tb-tool-btn tb-load">Load</button>
                <button type="button" class="tb-tool-btn tb-delete" aria-label="Delete ${escapeHtml(t.name)}">Delete</button>
            </div>`).join('') || '<p class="tb-note">No saved themes yet.</p>'}
        ${library.themes.some(t => t.shared) && !readValues().AllowUserThemes ? '<p class="tb-note">My Theme is off. Turn on "Let Every User Pick a Personal Theme" (Extras) for users to see shared themes.</p>' : ''}`;
    el('saveas').addEventListener('submit', (e) => {
        e.preventDefault();
        const name = el('saveas_name').value.trim();
        const same = library.themes.find(t => t.name.toLowerCase() === name.toLowerCase());
        const save = () => change(api('POST', 'themes', { id: same && same.id, name, shared: !!same && same.shared, settings: readValues() }), `Saved as "${name}".`);
        if (!name) return;
        if (same) confirmBox('Replace this theme?', `"${same.name}" already exists. Its settings will be replaced by the current ones.`, 'Replace').then(ok => { if (ok) save(); });
        else save();
    });
    body.querySelectorAll('.tb-item').forEach(row => {
        const t = library.themes.find(x => x.id === row.getAttribute('data-id'));
        row.querySelector('.tb-load').addEventListener('click', () => {
            setValues(t.settings);
            el('library').style.display = 'none';
            showToast(`Loaded "${t.name}". Save to use it for everyone.`);
        });
        row.querySelector('.tb-share').addEventListener('change', (e) => change(api('POST', 'themes', { id: t.id, name: t.name, shared: e.target.checked })));
        row.querySelector('.tb-delete').addEventListener('click', () => {
            const planned = library.schedule.some(s => s.theme === 'theme:' + t.id);
            confirmBox('Delete this theme?', `"${t.name}" will be deleted for good${planned ? ', along with its schedule' : ''}.`, 'Delete')
                .then(ok => { if (ok) change(api('DELETE', 'themes/' + encodeURIComponent(t.id)), `Deleted "${t.name}".`); });
        });
    });
}

function renderSchedule(body) {
    const days = (d) => Array.from({ length: 31 }, (_, i) => `<option${i + 1 === Number(d.slice(3)) ? ' selected' : ''}>${i + 1}</option>`).join('');
    const months = (d) => MONTHS.map((m, i) => `<option value="${i + 1}"${i + 1 === Number(d.slice(0, 2)) ? ' selected' : ''}>${m}</option>`).join('');
    const date = (s, key, label) => `<span class="tb-date">${label} <select class="tb-ctl" data-key="${key}" data-part="d" aria-label="${label}: day">${days(s[key])}</select><select class="tb-ctl" data-key="${key}" data-part="m" aria-label="${label}: month">${months(s[key])}</select></span>`;
    body.innerHTML = `
        <p class="tb-note">On these days, every year, everyone gets the scheduled theme instead of the everyday one, TV apps included. If two overlap, the higher one wins. Pages already open change when they reload.</p>
        ${scheduleDraft.map((s, i) => `
            <div class="tb-item tb-sched" data-i="${i}">
                <input type="checkbox" class="tb-on-off"${s.enabled ? ' checked' : ''} aria-label="On" />
                <span class="tb-item-main"><select class="tb-ctl tb-which" aria-label="Theme">${savedOptions()}${presetOptions()}</select>
                <span class="tb-dates">${date(s, 'start', 'From')}${date(s, 'end', 'to')}</span></span>
                <button type="button" class="tb-tool-btn tb-remove">Remove</button>
            </div>`).join('') || '<p class="tb-note">Nothing scheduled.</p>'}
        <div class="tb-inline"><button type="button" id="tb_sched_add" class="tb-tool-btn">Add</button><span style="flex: 1;"></span>
            <button type="button" id="tb_sched_save" class="tb-tool-btn tb-go">Save schedule</button></div>`;
    body.querySelectorAll('.tb-sched').forEach(row => {
        const s = scheduleDraft[Number(row.getAttribute('data-i'))];
        const which = row.querySelector('.tb-which');
        which.value = s.theme;
        which.addEventListener('change', () => { s.theme = which.value; });
        row.querySelector('.tb-on-off').addEventListener('change', (e) => { s.enabled = e.target.checked; });
        row.querySelectorAll('[data-key]').forEach(sel => sel.addEventListener('change', () => {
            const key = sel.getAttribute('data-key');
            const part = (p) => Number(row.querySelector(`[data-key="${key}"][data-part="${p}"]`).value);
            // 31 April becomes 30 April.
            const month = part('m'), day = Math.min(part('d'), new Date(2024, month, 0).getDate());
            row.querySelector(`[data-key="${key}"][data-part="d"]`).value = String(day);
            s[key] = String(month).padStart(2, '0') + '-' + String(day).padStart(2, '0');
        }));
        row.querySelector('.tb-remove').addEventListener('click', () => { scheduleDraft.splice(scheduleDraft.indexOf(s), 1); renderSchedule(body); });
    });
    el('sched_add').addEventListener('click', () => {
        scheduleDraft.push({ theme: library.themes.length ? 'theme:' + library.themes[0].id : 'preset:OLED Black', start: '12-01', end: '12-26', enabled: true });
        renderSchedule(body);
    });
    el('sched_save').addEventListener('click', () => change(api('POST', 'schedule', { schedule: scheduleDraft }), 'Schedule saved.'));
}

function renderHistory(body) {
    body.innerHTML = '<p class="tb-note">The everyday theme before each of your last saves. Restoring one only loads it here; save to use it.</p>'
        + (library.history.map((h, i) => {
            const v = normaliseSettings(h.settings), changed = fields.filter(f => f.id && String(v[f.id]) !== String(f.default)).length;
            return `<div class="tb-item">${swatch(h.settings)}<span class="tb-item-main"><b>${escapeHtml(new Date(h.savedAt).toLocaleString())}</b><small>${changed} option${changed === 1 ? '' : 's'} changed from the defaults</small></span><button type="button" class="tb-tool-btn" data-i="${i}">Load</button></div>`;
        }).join('') || '<p class="tb-note">No earlier saves yet.</p>');
    body.querySelectorAll('[data-i]').forEach(b => b.addEventListener('click', () => {
        setValues(library.history[Number(b.getAttribute('data-i'))].settings);
        el('library').style.display = 'none';
        showToast('Loaded the earlier theme. Save to use it for everyone.');
    }));
}
