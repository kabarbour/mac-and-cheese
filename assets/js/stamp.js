// "Data last updated ..." line at the bottom of every chart.
//
// One component so the wording, format and font match everywhere. The time comes
// from books.json meta.updated, which scripts/build_data.py stamps when the data
// changes (i.e. when she publishes), not from when the page was loaded.
//
// Mark a chart's outer box with data-stamp in index.html. Charts that build their
// own shell in JS (the bubble timeline) are stamped after they render.

const dateFmt = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
const timeFmt = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', timeZoneName: 'short' });

// meta -> { iso, text } or null. Falls back to the older date-only meta.built,
// and to nothing at all if neither is there (the line is then left off).
export function stampText(meta) {
  if (meta?.updated) {
    const d = new Date(meta.updated);
    if (!Number.isNaN(d.getTime())) {
      // Shown in the reader's own time zone, with its short name (e.g. "EST")
      return { iso: d.toISOString(), text: `${dateFmt.format(d)} at ${timeFmt.format(d)}` };
    }
  }
  if (meta?.built && /^\d{4}-\d{2}-\d{2}$/.test(meta.built)) {
    const [y, m, day] = meta.built.split('-').map(Number);
    return { iso: meta.built, text: dateFmt.format(new Date(y, m - 1, day)) };
  }
  return null;
}

// Append (or refresh) the stamp as the last thing in each host.
export function addStamps(meta, hosts = document.querySelectorAll('[data-stamp]')) {
  const s = stampText(meta);
  if (!s) return;
  hosts.forEach((host) => {
    let p = host.querySelector(':scope > .data-stamp');
    if (!p) {
      p = document.createElement('p');
      p.className = 'data-stamp';
    }
    p.innerHTML = `<span class="data-stamp-dot" aria-hidden="true"></span>Data last updated <time datetime="${s.iso}">${s.text}</time>`;
    host.append(p);   // append also moves an existing stamp back to the bottom
  });
}
