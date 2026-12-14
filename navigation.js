(() => {
  if (window !== top) return;
  const hidden = {
    text: 'img,video,iframe,canvas,svg',
    images: 'video,iframe',
    video: 'img'
  };
  let mode = 'images', style, layer, links = [], pending = false;
  window.keyViewMode = value => {
    mode = value;
    if (!style) return;
    style.textContent = hidden[mode] + '{display:none!important}' +
      'a[href]:focus{outline:3px solid #ee7049!important;outline-offset:4px!important}';
    schedule();
  };

  function draw() {
    pending = false;
    links = [];
    const marks = document.createDocumentFragment();
    for (const link of document.querySelectorAll('a[href]')) {
      if (!link.checkVisibility({opacityProperty:true,visibilityProperty:true})) continue;
      const rect = Array.from(link.getClientRects()).find(r =>
        r.width && r.height && r.right > 0 && r.bottom > 0 &&
        r.left < innerWidth && r.top < innerHeight);
      if (!rect) continue;
      const n = links.push(link);
      const mark = document.createElement('span');
      mark.textContent = n;
      mark.style.cssText = 'position:fixed;background:#ffc85b;color:#152239;border-radius:6px;' +
        'font:bold 13px/21px Arial;text-align:center;min-width:21px;box-shadow:0 1px 4px #0003;' +
        'left:' + Math.max(0,rect.left-26) + 'px;top:' + Math.max(0,rect.top-2) + 'px';
      marks.append(mark);
    }
    layer.replaceChildren(marks);
  }

  function schedule() {
    if (!pending) requestAnimationFrame(draw);
    pending = true;
  }

  function init() {
    style = document.createElement('style');
    document.head.append(style);
    const host = document.createElement('div');
    host.style.cssText = 'all:initial;position:fixed;inset:0;pointer-events:none;z-index:2147483647';
    host.setAttribute('aria-hidden','true');
    document.body.append(host);
    layer = host.attachShadow({mode:'closed'});
    window.keyViewMode(mode);
    new MutationObserver(schedule).observe(document.body,
      {childList:true,subtree:true,attributes:true,characterData:true});
    new ResizeObserver(schedule).observe(document.body);
    for (const event of ['scroll','resize','load']) addEventListener(event,schedule,true);

    addEventListener('keydown', e => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.isComposing ||
          e.target.isContentEditable || e.target.closest?.('input,textarea,select,button,[role=textbox]')) return;
      const offsets = {KeyW:[0,-110],KeyS:[0,110],KeyA:[-110,0],KeyD:[110,0],Space:[0,innerHeight]};
      const key = e.code;
      const digit = /^(Digit|Numpad)[1-9]$/.test(key);
      const active = document.activeElement?.closest('a[href]');
      if (!offsets[key] && !digit && key !== 'KeyE' && key !== 'KeyQ' &&
          !((key === 'Enter' || key === 'NumpadEnter') && active)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (offsets[key]) return window.scrollBy(...offsets[key]);
      if (pending) draw();
      if (digit) return links[Number(key.at(-1))-1]?.click();
      if (key.endsWith('Enter')) return active.click();
      if (!links.length) return;
      const i = links.indexOf(active);
      const next = key === 'KeyE' ? i+1 : (i < 0 ? -1 : i-1);
      links[(next+links.length)%links.length].focus({preventScroll:true});
    },true);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',init);
  else init();
})();
