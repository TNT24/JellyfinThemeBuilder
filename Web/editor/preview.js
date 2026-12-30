// ---- Previews: this page beside the panel, or the real web client in a phone or TV sized frame ----
// The server adds a small script to index.html that gives a frame opened with ?tbframe= the matching layout, without
// touching the layout this browser uses.

const FRAME_SIZES = { phone: [390, 844], tv: [1920, 1080] };
let frame = null, frameTimer = null;

function previewDocument() {
    return frame && frame.contentDocument && frame.contentDocument.body ? frame.contentDocument : document;
}

function frameRuntime() {
    try { return frame && frame.contentWindow && frame.contentWindow.ThemeBuilder; } catch (e) { return null; }
}

function updateFrame(css) {
    const runtime = frameRuntime();
    if (runtime) runtime.setLive(css);
}

function fitFrame() {
    if (!frame) return;
    const stage = document.getElementById('tb-stage'), [w, h] = FRAME_SIZES[previewMode];
    const pad = 24, scale = Math.min((stage.clientWidth - 2 * pad) / w, (stage.clientHeight - 2 * pad) / h, 1);
    Object.assign(frame.style, {
        width: w + 'px', height: h + 'px', transform: `scale(${scale})`,
        left: Math.max(0, (stage.clientWidth - w * scale) / 2) + 'px', top: Math.max(0, (stage.clientHeight - h * scale) / 2) + 'px'
    });
}

function closeFrame() {
    clearInterval(frameTimer);
    const stage = document.getElementById('tb-stage');
    if (stage) stage.remove();
    frame = null;
}

function setPreviewMode(mode) {
    if (stopPicking) stopPicking();
    if (mode !== previewMode || !frame) {
        closeFrame();
        previewMode = mode;
        if (FRAME_SIZES[mode]) openFrame(mode);
    }
    document.querySelectorAll('#tb-live-panel .tb-pv-mode').forEach(b => {
        const on = b.getAttribute('data-mode') === mode;
        b.classList.toggle('tb-active', on);
        b.setAttribute('aria-pressed', String(on));
    });
    applyLive();
}

function openFrame(mode) {
    const stage = document.createElement('div');
    stage.id = 'tb-stage';
    stage.innerHTML = '<div class="tb-stage-note" role="status">Loading the preview…</div>';
    frame = document.createElement('iframe');
    frame.title = mode === 'tv' ? 'TV preview' : 'Phone preview';
    frame.className = 'tb-frame tb-frame-' + mode;
    frame.src = location.pathname + '?tbframe=' + mode + location.hash;
    stage.appendChild(frame);
    document.body.appendChild(stage);
    fitFrame();
    // Style it as soon as its own runtime is up, and again if it reloads.
    const note = stage.querySelector('.tb-stage-note');
    let styled = null, waited = 0;
    frameTimer = setInterval(() => {
        const runtime = frameRuntime();
        if (runtime && runtime !== styled) {
            styled = runtime;
            note.textContent = '';
            runtime.setLive(buildCss(readValues()));
        } else if (!styled && (waited += 250) === 20000) {
            note.textContent = 'The preview didn\'t load. A reverse proxy that forbids frames (X-Frame-Options: DENY) can cause this.';
        }
    }, 250);
}
