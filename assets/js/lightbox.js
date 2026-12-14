(() => {
  const dialog = document.getElementById('lightbox');
  const links = [...document.querySelectorAll('[data-lightbox]')];
  if (!dialog || !links.length) return;

  const img = dialog.querySelector('.lightbox__img');
  const figure = dialog.querySelector('.lightbox__figure');
  const count = dialog.querySelector('.lightbox__count');
  let index = 0;

    const preload = (i) => {
    const a = links[(i + links.length) % links.length];
    const p = new Image();
    if (a.dataset.srcset) { p.sizes = '100vw'; p.srcset = a.dataset.srcset; }
    else p.src = a.href;
  };

  const show = (i) => {
    index = (i + links.length) % links.length;
    const a = links[index];
    img.sizes = '100vw';
    img.srcset = a.dataset.srcset;
    img.src = a.href;
    img.alt = a.querySelector('img').alt;
    count.textContent = `${index + 1} / ${links.length}`;
    preload(index + 1);
    preload(index - 1);
    dialog.dispatchEvent(new CustomEvent('lightbox:show', { detail: { link: a } }));
  };

  links.forEach((a, i) => a.addEventListener('click', (e) => {
    e.preventDefault();
    dialog.showModal();   // native: focus trap, Esc to close, focus returns to the thumbnail
    show(i);
  }));

  dialog.querySelector('.lightbox__close').addEventListener('click', () => dialog.close());
  dialog.querySelector('.lightbox__prev').addEventListener('click', () => show(index - 1));
  dialog.querySelector('.lightbox__next').addEventListener('click', () => show(index + 1));

  // Click empty space around the image to close
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog || e.target === figure) dialog.close();
  });

  dialog.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') show(index - 1);
    if (e.key === 'ArrowRight') show(index + 1);
  });

  // Swipe (touch/pen). Pinch-zoom is left to the browser; swipes are ignored while zoomed in.
  let startX = null, startY = null;
  figure.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') return;
    startX = e.clientX; startY = e.clientY;
  });
  figure.addEventListener('pointercancel', () => { startX = null; });
  figure.addEventListener('pointerup', (e) => {
    if (startX === null) return;
    const dx = e.clientX - startX, dy = e.clientY - startY;
    startX = null;
    if (window.visualViewport && window.visualViewport.scale > 1.05) return;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) show(index + (dx < 0 ? 1 : -1));
  });
})();