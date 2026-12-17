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
    return `<section class="story-opening" tabindex="-1" aria-label="Scanning Solana demo">
      <div class="scan-header">
        ${logo(true)}
        <p class="scan-headphones">
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round">
            <path d="M2 10V8a6 6 0 0 1 12 0v2"/>
            <rect x="2" y="8.5" width="3.5" height="5.5" rx="1.25"/>
            <rect x="10.5" y="8.5" width="3.5" height="5.5" rx="1.25"/>
          </svg>
          Best experienced with headphones
        </p>
      </div>
      <div class="scan-center">
        <h2>Scanning Solana</h2>
        <p class="scan-count"><strong>0</strong> <span>trades scanned</span></p>
        <p class="scan-label">Pricing each trade at the moment it happened.</p>
        <div class="scan-track" role="progressbar" aria-label="Demo trades scanned" aria-valuemin="0" aria-valuenow="0" aria-valuemax="${count}"><div></div></div>
        <div class="scan-detail"></div>
      </div>
      <div class="scan-sources"><p>Venues found</p>
        <div><span>${icon('ui-jupiter', 16.133)}Jupiter</span><span hidden>${icon('ui-raydium', 13.858)}Raydium</span></div>
      </div>
    </section>`;
  }
  return { background, icon, logo, action, button, dropdown, wallet, walletForm, loader };
})();
