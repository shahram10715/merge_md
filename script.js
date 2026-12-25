// ─── DOM refs ──────────────────────────────────────────────────────────────
const pickBtn   = document.getElementById('pickBtn');
const mergeBtn  = document.getElementById('mergeBtn');
const fileInput = document.getElementById('fileInput');
const statusEl  = document.getElementById('status');
const fileList  = document.getElementById('fileList');

// ─── State ─────────────────────────────────────────────────────────────────
let selectedFiles = [];   // Text files chosen by the user, awaiting merge

// ─── Helpers ───────────────────────────────────────────────────────────────
function setStatus(message, type = 'info') {
    statusEl.textContent = message;
    statusEl.className = `status ${type}`;
}

function isTextFile(file) {
    // Accept by MIME type (text/*) or by common text-based extensions
    const name = file.name.toLowerCase();
    const textExtensions = [
        '.txt', '.md', '.markdown', '.csv', '.tsv', '.json', '.xml',
        '.html', '.htm', '.css', '.js', '.mjs', '.cjs', '.ts', '.jsx', '.tsx',
        '.py', '.java', '.c', '.h', '.cpp', '.hpp', '.cs', '.go', '.rs', '.rb',
        '.php', '.sql', '.sh', '.bat', '.ps1', '.yaml', '.yml', '.toml', '.ini',
        '.cfg', '.conf', '.log', '.env', '.gitignore', '.svg', '.rst', '.tex'
    ];

    if (file.type && file.type.startsWith('text/')) return true;
    if (file.type === 'application/json' || file.type === 'application/xml') return true;
    return textExtensions.some(ext => name.endsWith(ext));
}

function downloadBlob(content, filename) {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function renderFileList(files, skipped = []) {
    fileList.innerHTML = '';

    files.forEach(file => {
        const row = document.createElement('div');
        row.className = 'file-row';
        row.innerHTML = `
            <span class="file-name">${escapeHtml(file.name)}</span>
            <span class="file-size">${file.size.toLocaleString()} bytes</span>
        `;
        fileList.appendChild(row);
    });

    if (skipped.length > 0) {
        const row = document.createElement('div');
        row.className = 'file-row skipped';
        row.innerHTML = `<span class="file-name">⚠️ Skipped (not a text file): ${skipped.map(f => escapeHtml(f.name)).join(', ')}</span>`;
        fileList.appendChild(row);
    }
}

// ─── File selection (no merging yet) ──────────────────────────────────────
function handleSelection(fileListRaw) {
    const allFiles = Array.from(fileListRaw);
    if (allFiles.length === 0) {
        selectedFiles = [];
        mergeBtn.disabled = true;
        setStatus('', 'info');
        fileList.innerHTML = '';
        return;
    }

    const textFiles = [];
    const skipped = [];
    allFiles.forEach(f => {
        if (isTextFile(f)) textFiles.push(f);
        else skipped.push(f);
    });

    // Natural alphabetical sort
    textFiles.sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' })
    );

    selectedFiles = textFiles;
    renderFileList(textFiles, skipped);

    if (textFiles.length === 0) {
        mergeBtn.disabled = true;
        setStatus('No text files selected. Nothing to merge.', 'error');
    } else {
        mergeBtn.disabled = false;
        const skippedNote = skipped.length
            ? ` (${skipped.length} non-text file(s) skipped)`
            : '';
        setStatus(`${textFiles.length} text file(s) ready. Press Merge to download merged.txt.${skippedNote}`, 'info');
    }
}

// ─── Merge (triggered only by the Merge button) ───────────────────────────
async function handleMerge() {
    if (selectedFiles.length === 0) {
        setStatus('No text files selected. Pick files first.', 'error');
        return;
    }

    mergeBtn.disabled = true;
    setStatus(`Reading ${selectedFiles.length} file(s)…`, 'info');

    const entries = [];
    for (const file of selectedFiles) {
        try {
            const text = await file.text();
            entries.push({ file, content: text });
        } catch (err) {
            console.warn('Failed to read', file.name, err);
        }
    }

    if (entries.length === 0) {
        setStatus('Could not read any of the selected files.', 'error');
        mergeBtn.disabled = false;
        return;
    }

    // Build merged content
    const parts = [];
    entries.forEach(({ file, content }, i) => {
        if (i > 0) parts.push('\n\n');
        parts.push(`<!-- Source: ${file.name} -->\n`);
        parts.push(content);
        if (!content.endsWith('\n')) parts.push('\n');
    });

    const merged = parts.join('');
    downloadBlob(merged, 'merged.txt');

    setStatus(`✅ Merged ${entries.length} file(s) and downloaded merged.txt.`, 'success');
    mergeBtn.disabled = false;
}

// ─── Event listeners ───────────────────────────────────────────────────────
pickBtn.addEventListener('click', () => {
    fileInput.value = '';
    fileInput.click();
});

fileInput.addEventListener('change', () => {
    handleSelection(fileInput.files);
});

mergeBtn.addEventListener('click', handleMerge);