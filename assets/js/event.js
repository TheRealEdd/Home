(() => {
  const CHUNK = 50;
  const picks = [...document.querySelectorAll('.pick input')];
  if (!picks.length) return;
  const $ = (id) => document.getElementById(id);
  const slug = document.querySelector('[data-event]').dataset.event;
  const count = $('pick-count'), dl = $('download'), status = $('dl-status');
  const terms = $('terms'), agree = $('terms-agree'), go = $('terms-go');

  const selected = () => picks.filter((p) => p.checked);
  const update = () => { const n = selected().length; count.textContent = n; dl.disabled = n === 0; };
  picks.forEach((p) => p.addEventListener('change', update));
  $('pick-all').addEventListener('click', () => { picks.forEach((p) => (p.checked = true)); update(); });
  $('pick-none').addEventListener('click', () => { picks.forEach((p) => (p.checked = false)); update(); });

  // Select button inside the lightbox
  const lb = $('lightbox'), sel = lb.querySelector('.lightbox__select');
  let current = null;
  const sync = () => {
    sel.setAttribute('aria-pressed', String(current.checked));
    sel.textContent = current.checked ? '✓ Selected' : 'Select';
  };
  lb.addEventListener('lightbox:show', (e) => { current = e.detail.link.parentElement.querySelector('.pick input'); sync(); });
  sel.addEventListener('click', () => {
    current.checked = !current.checked;
    current.dispatchEvent(new Event('change', { bubbles: true }));
    sync();
  });

  // Terms dialog
  dl.addEventListener('click', () => { terms.returnValue = ''; agree.checked = false; go.disabled = true; terms.showModal(); });
  agree.addEventListener('change', () => { go.disabled = !agree.checked; });
  terms.addEventListener('close', () => { if (terms.returnValue === 'go') download(); });

  async function download() {
    const files = selected().map((p) => ({ name: p.dataset.name, url: p.dataset.url }));
    const parts = Math.ceil(files.length / CHUNK);
    dl.disabled = true;
    try {
      for (let part = 0; part < parts; part++) {
        const batch = files.slice(part * CHUNK, (part + 1) * CHUNK);
        const queue = [...batch], done = [];
        await Promise.all(Array.from({ length: 4 }, async () => {
          while (queue.length) {
            const f = queue.shift();
            const res = await fetch(f.url);
            if (!res.ok) throw new Error(f.name);
            done.push({ name: f.name, data: new Uint8Array(await res.arrayBuffer()) });
            status.textContent = `Zip ${part + 1} of ${parts}: preparing ${done.length}/${batch.length}…`;
          }
        }));
        done.sort((a, b) => a.name.localeCompare(b.name));
        save(buildZip(done), parts === 1 ? `${slug}.zip` : `${slug}-part${part + 1}.zip`);
        await new Promise((r) => setTimeout(r, 500));
      }
      status.textContent = 'Done! Check your downloads folder.';
    } catch {
      status.textContent = 'Something went wrong. Please try again with fewer photos.';
    } finally {
      update();
    }
  }

  function save(blob, name) {
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement('a'), { href: url, download: name });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }

  // ---- Minimal "store only" zip writer ----
  const crcTable = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
    return t;
  })();
  const crc32 = (bytes) => {
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) c = crcTable[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };

  function buildZip(files) {
    const enc = new TextEncoder();
    const parts = [], central = [];
    const now = new Date();
    const time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
    const date = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
    let offset = 0;

    for (const f of files) {
      const name = enc.encode(f.name), size = f.data.length, crc = crc32(f.data);

      const l = new DataView(new ArrayBuffer(30));
      l.setUint32(0, 0x04034b50, true); l.setUint16(4, 20, true); l.setUint16(6, 0x0800, true);
      l.setUint16(10, time, true); l.setUint16(12, date, true);
      l.setUint32(14, crc, true); l.setUint32(18, size, true); l.setUint32(22, size, true);
      l.setUint16(26, name.length, true);
      parts.push(l.buffer, name, f.data);

      const c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true);
      c.setUint16(12, time, true); c.setUint16(14, date, true);
      c.setUint32(16, crc, true); c.setUint32(20, size, true); c.setUint32(24, size, true);
      c.setUint16(28, name.length, true); c.setUint32(42, offset, true);
      central.push(c.buffer, name);

      offset += 30 + name.length + size;
    }

    const centralSize = central.reduce((n, p) => n + p.byteLength, 0);
    const e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true);
    e.setUint16(8, files.length, true); e.setUint16(10, files.length, true);
    e.setUint32(12, centralSize, true); e.setUint32(16, offset, true);
    return new Blob([...parts, ...central, e.buffer], { type: 'application/zip' });
  }
})();