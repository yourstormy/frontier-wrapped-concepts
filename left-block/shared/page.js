// Shared frame for the market ring and wallet form.
(() => {
  'use strict';
  const isShot = new URLSearchParams(location.search).has('shot');
  if (isShot) document.documentElement.classList.add('shot');

  function mount(root) {
    document.body.classList.add('ft-wrapped');
    document.body.innerHTML = `
  <div class="frame">
    <section class="half art art-light" data-art aria-label="Frontier Wrapped 2026">
      <div class="title">
        <h1>Frontier Wrapped</h1>
        <div class="row"><span class="yr">2026</span><span class="lbl">Your best trades across <br><span>Solana, played back</span>.</span></div>
      </div>
    </section>
    <section class="half form-side">${window.FTComponents.walletForm()}</section>
  </div>`;

    const art = document.querySelector('[data-art]');
    art.prepend(root);
    window.FTWrapped.setup(document.querySelector('.form-side'));
    return art;
  }

  // FT logomark bars (official logomark, 80×80 viewBox)
  const FT_BARS = [
    [14.958, 8.119, 43.426, 14.08],
    [5.299, 19.376, 11.26, 53.798],
    [17.647, 31.997, 41.239, 37.958],
    [50.984, 31.997, 74.56, 37.958],
    [43.131, 43.266, 49.092, 71.73],
  ];

  window.FTPage = { mount, isShot, FT_BARS };
})();
