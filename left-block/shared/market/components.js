// Frontier UI kit • Figma 98:659. All template arguments are internal UI copy.
// User-entered addresses and handles are only ever assigned via value/textContent.
window.FTComponents = (() => {
  'use strict';
  // Use the page background for recap canvases and downloads. The hero has its own surface.
  const background = getComputedStyle(document.documentElement).getPropertyValue('--ft-bg').trim() || '#000000';
  const chosen = '../../assets/chosen/';
  function icon(name, width = 16, height = 16, className = '') {
    return `<img class="${className}" src="${chosen}${name}.svg" width="${width}" height="${height}" alt="">`;
  }
  function logo(scan = false) {
    return `<img class="lockup" src="${chosen}ui-${scan ? 'scan-' : ''}lockup.svg" width="146.109" height="24" alt="Frontier Traders">`;
  }
  function dialogBrand() {
    return `<img class="ft-dialog-brand" src="${chosen}share-lockup.svg" width="146.109" height="24" alt="Frontier Traders">`;
  }
  function closeButton(label) {
    return `<button type="button" class="ft-close" aria-label="${label}">${icon('share-close')}</button>`;
  }
  // Keep native focus trapping and the canvas alive through the exit. Wait
  // for the actual fade, including a short reversal or reduced motion.
  function modal(dialog) {
    let closing = false;
    function open() {
      if (dialog.open) return;
      dialog.showModal();
      dialog.scrollTop = 0;
      // Commit the initial style before starting both transitions together.
      dialog.getBoundingClientRect();
      dialog.classList.add('presented');
    }
    function close(after) {
      if (closing || !dialog.open) return;
      closing = true;
      dialog.classList.remove('presented');
      function finish() {
        closing = false;
        if (!dialog.isConnected || !dialog.open) return;
        dialog.close();
        after?.();
      }
      const fade = dialog.getAnimations().find((a) => a.transitionProperty === 'opacity');
      if (fade) fade.finished.then(finish, finish);
      else finish();
    }
    dialog.addEventListener('cancel', (event) => {
      if (event.defaultPrevented) return;
      event.preventDefault();
      close();
    });
    dialog.addEventListener('click', (event) => {
      if (closing) {
        event.preventDefault();
        event.stopImmediatePropagation();
      } else if (event.target === dialog || event.target.closest('.ft-close')) {
        close();
      }
    }, true);
    return {
      open, close,
      get active() {
        return dialog.open && !closing;
      },
    };
  }
  function button(text, variant = 'primary', { link = false, submit = false, arrow = true } = {}) {
    const tag = link ? 'a' : 'button';
    const props = link
      ? 'target="_blank" rel="noopener noreferrer"'
      : submit
        ? 'type="submit" data-cta disabled'
        : 'type="button"';
    return `<${tag} class="cta ft-button ft-${variant}" ${props}><span>${text}</span>${arrow ? icon('ui-' + variant) : ''}</${tag}>`;
  }
  function stepper(add) {
    const name = add ? 'plus' : 'minus';
    return `<button type="button" class="ft-step" data-${name} aria-label="${add ? 'Add' : 'Remove'} wallet">
      ${icon('ui-' + name, 48, 64)}${icon('ui-' + name + '-hover', 48, 64, 'hover')}</button>`;
  }
  function input(label, placeholder, props) {
    return `<div class="ft-field" data-fld><input type="text" spellcheck="false" autocapitalize="none" autocomplete="off" aria-label="${label}" placeholder="${placeholder}" ${props}><span class="ft-short" aria-hidden="true"></span></div>`;
  }
  function wallet(first = false) {
    return `<div class="ft-wallet-row">${input('Solana wallet address', 'Paste a Solana wallet address', 'data-input aria-describedby="wallet-error"')}${stepper(first)}</div>`;
  }
  function walletForm() {
    return `${logo()}
      <div class="ft-form-scroll">
        <form class="ft-form" novalidate>
          <div class="ft-group">
            <div class="ft-label"><label for="wallet">Your Solana wallets</label>
              <button type="button" class="wallet-help" aria-label="Wallet help" title="Paste a public Solana address. This preview uses sample trades. No signatures required.">${icon('ui-info', 14, 14)}</button>
              <button type="button" class="demo-wallet">Use demo wallet</button></div>
            <div class="ft-wallets">${wallet(true)}</div>
            <div id="wallet-error" class="ft-error" data-msg role="status"></div>
          </div>
          <div class="ft-group">
            <div class="ft-label"><label for="handle">X handle</label><span>optional</span></div>
            ${input('X handle (optional)', '@yourhandle', 'id="handle" aria-describedby="handle-error"')}
            <div id="handle-error" class="ft-error handle-error" role="status"></div>
          </div>
          <div class="ft-submit">${button('Generate my Wrapped', 'primary', { submit: true })}
            <p class="note">Read-only. No transaction signatures.</p>
          </div>
        </form>
      </div>
      <p class="privacy">Your Wrapped stays private until you share it.</p>`;
  }
  function dropdown() {
    return `<button type="button" class="ft-symbol" aria-haspopup="dialog" aria-expanded="false" aria-label="Market moves">
      <span>Market<span class="ft-moves-label"> moves</span></span>
      <span class="ft-caret">${icon('chevron')}${icon('ui-down-hover', 16, 16, 'hover')}${icon('ui-up', 16, 16, 'up')}${icon('ui-up-hover', 16, 16, 'up hover')}</span>
    </button>`;
  }
  function action(name, label, cls, props) {
    return `<button type="button" class="${cls}" ${props}>${icon(name)}<span>${label}</span></button>`;
  }
  function loader(count) {
    return `<section class="story-opening" tabindex="-1" aria-labelledby="listening-tip" aria-label="Scanning Solana demo">
      ${logo(true)}
      <p class="scan-headphones" id="listening-tip">
        <svg aria-hidden="true" width="54" height="54" viewBox="0 0 18 18" fill="currentColor">
          <path d="M1 9a8 8 0 0 1 16 0v4a3 3 0 0 1-3 3h-1a1 1 0 0 1-1-1v-5a1 1 0 0 1 1-1h1a3 3 0 0 1 1.5.4V9a6.5 6.5 0 0 0-13 0v.4A3 3 0 0 1 4 9h1a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H4a3 3 0 0 1-3-3Z"/>
        </svg>
        <span>Best experienced<br>with headphones</span>
      </p>
      <div class="scan-center" hidden>
        <h2>Scanning Solana</h2>
        <p class="scan-count"><strong>0</strong> <span>trades scanned</span></p>
        <p class="scan-label">Pricing each trade at the moment it happened.</p>
        <div class="scan-track" role="progressbar" aria-label="Demo trades scanned" aria-valuemin="0" aria-valuenow="0" aria-valuemax="${count}"><div></div></div>
        <div class="scan-detail"></div>
      </div>
      <div class="scan-sources" hidden><p>Venues found</p>
        <div><span>${icon('ui-jupiter', 16.133)}Jupiter</span><span hidden>${icon('ui-raydium', 13.858)}Raydium</span></div>
      </div>
    </section>`;
  }
  return { background, icon, logo, dialogBrand, closeButton, modal, action, button, dropdown, wallet, walletForm, loader };
})();
