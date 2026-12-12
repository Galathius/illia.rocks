// DOM helpers shared by the guest and admin views. User text only ever goes through textContent.

export const store = {
  get(key) {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch {
      /* private mode or storage blocked */
    }
  },
  del(key) {
    try {
      localStorage.removeItem(key);
    } catch {
      /* ignore */
    }
  },
  json(key, fallback) {
    try {
      const v = JSON.parse(this.get(key));
      return v && typeof v === 'object' ? v : fallback;
    } catch {
      return fallback;
    }
  },
};

// el('button', { class: 'x', text: 'Hi', onclick }, child, ...)
export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'text') node.textContent = v;
    else if (k === 'class') node.className = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else if (k in node && typeof v !== 'string') node[k] = v;
    else node.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat()) {
    if (c === null || c === undefined || c === false) continue;
    node.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return node;
}

export function rock(cls = 'rock') {
  return el('img', { class: cls, src: './rock.svg', alt: '', 'aria-hidden': 'true' });
}

let toastTimer;
export function toast(message) {
  const t = document.getElementById('toast');
  t.textContent = message;
  t.hidden = false;
  t.classList.remove('show');
  void t.offsetWidth;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    t.classList.remove('show');
    t.hidden = true;
  }, 3200);
}

// Bottom sheet. `build(close)` returns the sheet content; resolves with whatever close() got.
export function sheet(build) {
  return new Promise((resolve) => {
    const dlg = el('dialog', { class: 'sheet' });
    let result;
    const close = (value) => {
      result = value;
      dlg.close();
    };
    dlg.append(el('div', { class: 'sheet-grip', 'aria-hidden': 'true' }), build(close));
    dlg.addEventListener('close', () => {
      dlg.remove();
      resolve(result);
    });
    dlg.addEventListener('click', (e) => {
      if (e.target === dlg) close();
    });
    document.body.append(dlg);
    dlg.showModal();
  });
}

export function confirmSheet({ title, text, yes, no = 'Отмена', danger = false }) {
  return sheet((close) =>
    el('div', { class: 'sheet-body' },
      el('h2', { class: 'sheet-title', text: title }),
      text && el('p', { text }),
      el('div', { class: 'sheet-actions' },
        el('button', { class: danger ? 'btn btn-danger' : 'btn btn-primary', text: yes, onclick: () => close(true) }),
        el('button', { class: 'btn', text: no, onclick: () => close(false) }),
      ),
    ),
  );
}

// Share sheet when available, clipboard otherwise. Returns true if something happened.
export async function shareLink({ title, text, url }) {
  if (navigator.share) {
    try {
      await navigator.share({ title, text, url });
      return true;
    } catch (e) {
      if (e && e.name === 'AbortError') return false;
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    toast('Ссылка скопирована');
    return true;
  } catch {
    window.prompt('Скопируй ссылку:', url);
    return true;
  }
}

export function screen(root, ...children) {
  root.replaceChildren(...children.flat().filter((c) => c !== null && c !== undefined && c !== false));
}
