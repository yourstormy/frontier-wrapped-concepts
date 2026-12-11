// SOL/USD ring and helix. The time ruler and both projections share one UTC range.
(() => {
  'use strict';
  const root = document.getElementById('ft-market-replay'),
    $ = (s) => root.querySelector(s);
  const key = root.dataset.variant,
    light = root.dataset.appearance === 'light',
    ring = key === 'v9-market-replay' || root.dataset.geometry === 'ring';
  const ui = window.FTPage.mount({ key });
  ui.canvas.replaceWith(root);
  if (light) {
    ui.art.classList.add('art-light');
    document.body.classList.add('market-light');
    root.innerHTML = `
    <div class="ft-art">
      <div class="ft-readout">
        <div class="ft-market"><strong>SOL / USD</strong><span>1D</span></div>
        <div class="ft-quote">Coinbase · 2026</div>
        <div class="ft-detail"></div>
      </div>
      <div class="ft-actions">
        <button class="ft-reset" type="button" hidden aria-label="Return to the automatic market tour">
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            aria-hidden="true"
          >
            <path d="M3 10a9 9 0 1 1 1.8 8M3 4v6h6" /></svg
          ><span>Auto view</span>
        </button>
        <button
          type="button"
          class="ft-unroll"
          aria-label="Unwrap the year into a flat chart"
          aria-pressed="false"
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            aria-hidden="true"
          >
            <path d="M12 2v4m0 4v4m0 4v4M8 12H2l4-4m-4 4 4 4m10-4h6l-4-4m4 4-4 4" /></svg
          ><span>Unwrap</span>
        </button>
      </div>
      <canvas
        class="ft-scene"
        tabindex="0"
        role="application"
        aria-label="SOL price ${ring ? 'ring' : 'helix'}. Drag or use the arrow keys to orbit. Scroll, pinch or use plus and minus to zoom. Shift and drag to pan. Select two candles to measure a move. Space toggles motion and Home resets the view."
      ></canvas>
      <div class="ft-price ft-entry">
        <span><span class="ft-prefix"></span><time></time></span><strong></strong>
      </div>
      <div class="ft-price ft-exit">
        <span><span class="ft-prefix"></span><time></time></span><strong></strong>
      </div>
      <div class="ft-move"><span class="ft-delta"></span><span class="ft-period"></span></div>
    </div>
    <span class="ft-sr" role="status" aria-live="polite"></span>`;
  }
  const title = light ? ui.art.querySelector('.title') : null;
  const art = $('.ft-art'),
    scene = $('.ft-scene'),
    meter = $('.ft-range'),
    ruler = $('.ft-range canvas'),
    button = $('.ft-unroll'),
    reset = $('.ft-reset'),
    quote = $('.ft-quote'),
    detail = $('.ft-detail'),
    move = $('.ft-move'),
    delta = $('.ft-delta'),
    period = $('.ft-period'),
    style = getComputedStyle(root),
    typeface = style.getPropertyValue('--data-font').trim(),
    background = style.getPropertyValue('--ink').trim();
  const [entry, exit] = root.querySelectorAll('input'),
    [labelA, labelB] = root.querySelectorAll('.ft-price');
  // Coinbase Exchange, SOL-USD, daily UTC. [open, high, low, close] in cents, volume in SOL.
  const data = [
    [12444, 12708, 12394, 12673, 561103],
    [12674, 13319, 12568, 13225, 1501165],
    [13224, 13392, 12954, 13332, 583804],
    [13332, 13549, 13305, 13404, 728587],
    [13405, 13985, 13308, 13790, 1104565],
    [13789, 14344, 13606, 14104, 1355579],
    [14104, 14132, 13428, 13625, 913148],
    [13625, 13995, 13254, 13825, 1064324],
    [13824, 14099, 13479, 13579, 1276867],
    [13579, 13686, 13518, 13567, 285542],
    [13566, 14136, 13556, 13950, 895926],
    [13950, 14470, 13820, 13905, 1505559],
    [13904, 14890, 13766, 14543, 1468661],
    [14542, 14841, 14332, 14670, 1448384],
    [14668, 14671, 14088, 14237, 1073851],
    [14236, 14550, 14015, 14483, 823362],
    [14484, 14493, 14326, 14366, 334271],
    [14366, 14393, 13762, 13781, 572843],
    [13778, 13778, 13005, 13336, 1044019],
    [13334, 13454, 12472, 12566, 1748519],
    [12566, 13207, 12514, 12944, 1309903],
    [12944, 13090, 12658, 12835, 688540],
    [12835, 13005, 12515, 12728, 665560],
    [12729, 12792, 12646, 12702, 234490],
    [12702, 12728, 11712, 11873, 1053442],
    [11873, 12546, 11841, 12409, 1067416],
    [12409, 12771, 12293, 12702, 691067],
    [12702, 12816, 12459, 12516, 692817],
    [12516, 12531, 11517, 11761, 1477041],
    [11762, 11894, 11179, 11742, 1825527],
    [11743, 11872, 9652, 10544, 3232742],
    [10544, 10658, 9793, 10066, 1913226],
    [10067, 10604, 9583, 10446, 2900619],
    [10445, 10499, 9659, 9776, 2125188],
    [9774, 9952, 8911, 9192, 3632643],
    [9191, 9325, 7743, 7819, 6218857],
    [7819, 8977, 6748, 8740, 6301027],
    [8738, 8916, 8412, 8754, 2028174],
    [8755, 8903, 8570, 8692, 1189960],
    [8693, 8865, 8277, 8672, 1828738],
    [8672, 8746, 8184, 8295, 1320309],
    [8296, 8435, 7800, 7923, 2039254],
    [7924, 8219, 7653, 7833, 2003705],
    [7832, 8559, 7746, 8427, 1882291],
    [8429, 8885, 8417, 8803, 1304086],
    [8802, 9121, 8485, 8610, 1874286],
    [8610, 8689, 8251, 8640, 1442738],
    [8641, 8763, 8288, 8505, 1206488],
    [8505, 8603, 8044, 8156, 1232736],
    [8156, 8264, 7958, 8246, 1031512],
    [8246, 8544, 8174, 8464, 1621404],
    [8465, 8674, 8395, 8515, 595284],
    [8514, 8558, 8241, 8275, 645767],
    [8275, 8281, 7712, 7788, 2080056],
    [7787, 7962, 7563, 7899, 1438397],
    [7900, 9212, 7873, 8806, 2824960],
    [8804, 8927, 8436, 8591, 1868437],
    [8591, 8829, 8031, 8184, 1878976],
    [8184, 8570, 7713, 8437, 2118539],
    [8437, 8889, 8171, 8360, 2016061],
    [8361, 9031, 8236, 8664, 2747690],
    [8663, 8750, 8247, 8699, 2434638],
    [8698, 9411, 8477, 9088, 2822814],
    [9089, 9299, 8784, 8878, 1503509],
    [8878, 8932, 8364, 8467, 1799453],
    [8467, 8507, 8227, 8322, 554625],
    [8322, 8411, 8025, 8159, 780235],
    [8160, 8706, 8154, 8496, 1656067],
    [8495, 8881, 8484, 8589, 1240777],
    [8590, 8812, 8434, 8658, 1137044],
    [8659, 8773, 8472, 8684, 1153696],
    [8683, 9306, 8670, 8819, 2146473],
    [8818, 8871, 8654, 8807, 439486],
    [8807, 9323, 8734, 9233, 953719],
    [9233, 9770, 9119, 9620, 2100287],
    [9621, 9696, 9317, 9465, 1223582],
    [9464, 9568, 8856, 9008, 1414285],
    [9007, 9141, 8701, 8890, 1148662],
    [8890, 9044, 8812, 8982, 710334],
    [8983, 9079, 8713, 8755, 324152],
    [8755, 8920, 8512, 8620, 750638],
    [8620, 9227, 8508, 9142, 1594405],
    [9143, 9220, 8838, 9076, 1337227],
    [9076, 9344, 9070, 9168, 1146679],
    [9167, 9198, 8536, 8647, 1196518],
    [8648, 8699, 8178, 8305, 1360962],
    [8304, 8420, 8167, 8202, 520036],
    [8202, 8317, 7900, 8137, 517236],
    [8137, 8497, 8109, 8248, 1132599],
    [8249, 8453, 8006, 8312, 1584201],
    [8312, 8663, 8076, 8117, 1503584],
    [8116, 8177, 7669, 7895, 1870988],
    [7895, 8091, 7886, 8039, 826459],
    [8039, 8159, 7959, 8083, 471712],
    [8083, 8210, 7848, 8185, 783924],
    [8186, 8317, 7960, 8003, 1185695],
    [8001, 8700, 7836, 8556, 2182515],
    [8555, 8590, 8225, 8257, 1164455],
    [8257, 8590, 8141, 8334, 1135517],
    [8335, 8568, 8268, 8486, 877816],
    [8486, 8629, 8382, 8497, 513391],
    [8497, 8504, 8129, 8154, 877245],
    [8154, 8683, 8140, 8656, 1471210],
    [8655, 8771, 8334, 8376, 1566992],
    [8375, 8585, 8269, 8492, 1289744],
    [8492, 9053, 8385, 8909, 1665835],
    [8908, 9080, 8739, 8880, 1743019],
    [8880, 8920, 8582, 8621, 739712],
    [8620, 8715, 8296, 8348, 1110172],
    [8350, 8625, 8336, 8531, 976038],
    [8533, 8693, 8433, 8607, 1242558],
    [8608, 8936, 8603, 8691, 1392597],
    [8690, 8719, 8450, 8617, 1393141],
    [8617, 8699, 8497, 8622, 1352019],
    [8622, 8683, 8554, 8620, 339151],
    [8620, 8734, 8586, 8695, 507844],
    [8696, 8810, 8365, 8480, 1262357],
    [8481, 8492, 8296, 8405, 719055],
    [8405, 8556, 8135, 8302, 1233285],
    [8302, 8398, 8214, 8305, 911504],
    [8305, 8486, 8305, 8376, 844901],
    [8375, 8496, 8343, 8426, 329133],
    [8426, 8496, 8357, 8391, 374873],
    [8390, 8588, 8324, 8409, 1090562],
    [8409, 8698, 8402, 8627, 947620],
    [8626, 9001, 8609, 8915, 1191499],
    [8915, 9043, 8762, 8840, 916139],
    [8842, 9284, 8793, 9202, 656917],
    [9202, 9416, 9185, 9311, 501027],
    [9312, 9690, 9259, 9644, 1111625],
    [9644, 9839, 9425, 9736, 1688417],
    [9735, 9766, 9356, 9427, 944771],
    [9426, 9596, 9022, 9114, 1023092],
    [9114, 9366, 8977, 9213, 814062],
    [9214, 9265, 8849, 8919, 1081655],
    [8919, 8938, 8548, 8651, 453805],
    [8651, 8725, 8341, 8519, 516440],
    [8519, 8575, 8343, 8531, 981068],
    [8532, 8590, 8363, 8423, 762297],
    [8422, 8700, 8376, 8609, 777452],
    [8609, 8791, 8523, 8727, 835780],
    [8726, 8777, 8387, 8429, 835533],
    [8430, 8742, 8131, 8565, 1065367],
    [8566, 8686, 8358, 8517, 652214],
    [8517, 8644, 8463, 8497, 380859],
    [8498, 8603, 8303, 8359, 672239],
    [8361, 8468, 8200, 8230, 677389],
    [8228, 8295, 7988, 8200, 1032661],
    [8199, 8310, 8024, 8192, 872981],
    [8191, 8305, 8177, 8261, 309975],
    [8261, 8327, 8122, 8232, 282682],
    [8231, 8298, 7897, 8116, 793818],
    [8116, 8118, 7264, 7412, 1448942],
    [7413, 7561, 7083, 7152, 1377492],
    [7150, 7200, 6667, 6879, 1716444],
    [6878, 6902, 6142, 6362, 2503644],
    [6363, 6483, 6011, 6215, 1185553],
    [6217, 6790, 6191, 6646, 1102390],
    [6647, 6816, 6491, 6681, 1120173],
    [6680, 6743, 6346, 6492, 1149204],
    [6493, 6571, 6228, 6313, 1012186],
    [6314, 6732, 6313, 6685, 1034457],
    [6686, 6876, 6584, 6679, 756290],
    [6677, 6953, 6656, 6890, 540176],
    [6890, 7124, 6692, 7124, 545034],
    [7124, 7605, 7065, 7393, 1136336],
    [7393, 7559, 7227, 7346, 784788],
    [7346, 7462, 7072, 7198, 1019255],
    [7199, 7261, 6812, 6963, 825474],
    [6963, 7000, 6786, 6968, 492446],
    [6967, 7421, 6943, 7314, 562716],
    [7316, 7458, 7222, 7238, 524962],
    [7237, 7492, 7133, 7188, 775321],
    [7187, 7197, 6808, 6960, 656368],
    [6960, 7033, 6462, 6801, 1056356],
    [6800, 6955, 6394, 6761, 1347772],
    [6762, 7382, 6582, 7179, 2047711],
    [7180, 7307, 7011, 7039, 446749],
    [7039, 7227, 6964, 7128, 497283],
    [7128, 7633, 7024, 7505, 1731604],
    [7505, 7512, 7186, 7355, 1027361],
    [7354, 7887, 7216, 7738, 1554012],
    [7738, 8268, 7682, 8063, 1302947],
    [8062, 8314, 8025, 8228, 677192],
    [8228, 8391, 8129, 8172, 595843],
    [8172, 8235, 7960, 8152, 466146],
    [8152, 8365, 7916, 8189, 954228],
    [8190, 8274, 8029, 8052, 821538],
    [8053, 8072, 7618, 7776, 1167624],
    [7776, 7876, 7664, 7799, 833178],
    [7799, 7960, 7701, 7807, 845272],
    [7806, 7880, 7670, 7674, 409640],
    [7673, 7773, 7560, 7688, 414305],
    [7686, 7815, 7402, 7491, 832771],
    [7492, 7790, 7447, 7781, 880850],
    [7782, 7896, 7689, 7724, 668709],
    [7723, 7757, 7497, 7526, 581048],
    [7524, 7569, 7331, 7498, 680303],
    [7498, 7558, 7446, 7546, 272641],
    [7547, 7662, 7529, 7633, 304805],
    [7633, 7832, 7540, 7770, 721899],
    [7770, 7881, 7742, 7809, 644507],
    [7810, 7880, 7696, 7795, 546952],
    [7796, 7850, 7536, 7582, 586166],
    [7583, 7639, 7338, 7390, 456984],
    [7390, 7467, 7348, 7446, 240233],
    [7447, 7702, 7440, 7669, 260979],
    [7671, 7742, 7368, 7413, 533057],
    [7414, 7451, 7227, 7373, 683341],
    [7373, 7444, 7224, 7360, 657053],
    [7359, 7491, 7306, 7444, 544911],
    [7444, 7521, 7249, 7279, 778734],
    [7281, 7314, 7051, 7188, 387588],
    [7187, 7424, 7186, 7354, 361043],
    [7355, 7421, 7188, 7349, 596244],
    [7348, 7440, 7298, 7370, 474191],
    [7369, 7474, 7319, 7397, 542890],
    [7397, 7430, 7228, 7263, 458949],
    [7262, 7431, 7238, 7363, 642205],
    [7362, 7673, 7354, 7596, 401494],
    [7594, 7775, 7569, 7621, 422024],
    [7620, 7709, 7552, 7592, 594081],
    [7593, 7660, 7458, 7622, 708139],
    [7622, 7721, 7524, 7556, 583937],
    [7553, 7654, 7504, 7621, 485681],
    [7620, 7626, 7459, 7533, 395156],
    [7532, 7566, 7496, 7528, 225931],
    [7527, 7563, 7409, 7454, 223702],
    [7454, 7616, 7436, 7595, 454895],
    [7595, 7739, 7515, 7701, 537390],
    [7701, 8726, 7658, 8534, 1712273],
    [8534, 8805, 8394, 8764, 1248015],
    [8763, 9499, 8755, 9372, 2184475],
    [9373, 10270, 8780, 9379, 2527823],
    [9380, 9729, 9156, 9543, 1408212],
    [9544, 9899, 9322, 9897, 2025140],
    [9898, 10296, 9540, 9659, 2163494],
    [9660, 10243, 9499, 10209, 1170423],
    [10211, 11054, 10052, 10918, 2482406],
    [10918, 11014, 10226, 10415, 1643121],
    [10414, 10588, 10303, 10561, 612693],
    [10563, 10747, 10032, 10175, 817064],
    [10175, 10499, 10087, 10304, 1124663],
    [10303, 10436, 9832, 9994, 1004520],
    [9994, 10065, 9733, 10040, 811323],
    [10039, 10590, 9919, 10394, 1151754],
    [10393, 10476, 10023, 10194, 972626],
    [10195, 10438, 10160, 10318, 528811],
    [10318, 10736, 10316, 10656, 906313],
    [10655, 10707, 10296, 10379, 652774],
    [10378, 10481, 10170, 10337, 791460],
    [10337, 10517, 10026, 10154, 876166],
    [10150, 10218, 9838, 9862, 884103],
    [9861, 10578, 9800, 10245, 1376546],
    [10244, 10256, 10119, 10174, 522614],
    [10175, 10233, 9914, 9926, 500012],
    [9926, 10490, 9894, 10252, 975088],
    [10253, 10285, 9571, 9682, 1237867],
    [9682, 9883, 9600, 9857, 847097],
    [9857, 10198, 9838, 10154, 1071250],
    [10152, 11433, 10080, 11270, 1912909],
    [11271, 11459, 10999, 11103, 969465],
    [11103, 11143, 10734, 11115, 801545],
    [11115, 11998, 11065, 11890, 1740193],
    [11890, 11946, 11554, 11856, 1144688],
    [11857, 11975, 11299, 11499, 1140589],
    [11497, 11776, 11249, 11702, 1341086],
    [11700, 12294, 11582, 12212, 1900017],
    [12212, 12243, 11983, 12137, 599306],
    [12138, 12492, 12009, 12197, 895534],
    [12198, 12292, 11721, 11881, 834335],
    [11882, 12165, 11631, 11912, 848535],
    [11912, 12279, 11701, 11806, 666248],
    [11804, 11956, 11665, 11838, 737043],
    [11836, 12373, 11707, 11862, 980093],
    [11865, 12008, 11851, 11959, 306145],
    [11961, 12226, 11957, 12157, 389769],
    [12155, 12204, 11887, 12077, 549221],
    [12077, 12200, 11888, 12069, 442640],
    [12067, 12069, 11519, 11625, 626301],
    [11622, 11676, 10562, 10954, 1028539],
    [10950, 11194, 10831, 10904, 570912],
    [10906, 11068, 10883, 10998, 252206],
    [10999, 11262, 10883, 11121, 392226],
    [11121, 11326, 10528, 10563, 859189],
    [10562, 10892, 10155, 10673, 768371],
    [10672, 10855, 10340, 10418, 802688],
    [10418, 10643, 10045, 10534, 849284],
    [10531, 10730, 10234, 10432, 710505],
    [10431, 10514, 10111, 10334, 261366],
    [10331, 10464, 10032, 10399, 423319],
    [10397, 10610, 10344, 10496, 409207],
    [10494, 10822, 10353, 10642, 667911],
    [10643, 10913, 10552, 10687, 582554],
    [10688, 10741, 10291, 10353, 464712],
    [10352, 10511, 10160, 10271, 453585],
    [10270, 10300, 9853, 10223, 397913],
    [10224, 10263, 10024, 10123, 230943],
    [10123, 10255, 9970, 10076, 461190],
    [10076, 10174, 9901, 10121, 335933],
    [10120, 10377, 10033, 10231, 483908],
    [10235, 10308, 9484, 9537, 892891],
    [9537, 9850, 9214, 9615, 1262390],
    [9614, 9687, 9501, 9531, 557741],
    [9529, 9580, 9302, 9439, 497460],
    [9439, 9578, 9070, 9183, 953332],
    [9183, 9384, 9111, 9271, 557297],
    [9271, 9806, 8973, 9552, 1322849],
    [9552, 9701, 8815, 8920, 1307751],
    [8921, 9148, 8882, 9002, 686835],
    [9002, 9056, 8859, 8967, 239696],
    [8968, 8988, 8495, 8645, 587783],
    [8643, 8837, 8504, 8662, 908483],
    [8661, 8672, 8127, 8324, 1218202],
    [8324, 8576, 8210, 8318, 846165],
    [8318, 8382, 8037, 8162, 866488],
    [8162, 8232, 7708, 7811, 1569270],
    [7812, 7842, 6854, 7025, 2424251],
    [7025, 7324, 6737, 7273, 1668779],
    [7273, 7286, 6987, 7151, 1413841],
    [7151, 7570, 7098, 7512, 1780754],
    [7510, 7559, 7212, 7355, 948638],
    [7353, 7557, 7201, 7306, 1038973],
    [7306, 7346, 6701, 6872, 1982641],
    [6870, 7101, 6482, 7016, 1671501],
    [7016, 7129, 6859, 7061, 1274406],
    [7062, 7840, 6978, 7194, 1894834],
    [7193, 7259, 6849, 6957, 1302775],
    [6957, 7099, 6573, 7037, 1634862],
    [7038, 7183, 6968, 7093, 684522],
    [7093, 7384, 7003, 7159, 1156149],
    [7159, 7221, 7001, 7048, 649586],
    [7046, 7280, 6905, 7131, 806667],
    [7130, 7276, 7006, 7248, 908195],
    [7248, 7417, 7187, 7240, 948215],
    [7241, 7365, 7032, 7047, 890445],
    [7047, 7145, 6224, 6865, 3674285],
    [6865, 6976, 5210, 5754, 4249237],
    [5754, 5804, 5297, 5657, 4417235],
    [5656, 6295, 5643, 6115, 2527752],
    [6115, 6294, 5889, 5910, 2605486],
    [5910, 6111, 5854, 5966, 1678689],
    [5966, 6325, 5885, 6236, 2085264],
    [6235, 6240, 5760, 5794, 2143064],
  ];
  const n = data.length,
    end = n - 1,
    DAY = 86400000,
    start = Date.UTC(2026, 0, 1);
  const fmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', day: '2-digit', month: 'short' });
  const usd = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
  });
  const percent = new Intl.NumberFormat('en-US', {
    style: 'percent',
    signDisplay: 'exceptZero',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const date = (i) => fmt.format(start + i * DAY).replace('Sept', 'Sep'),
    money = (i) => usd.format(data[i][3] / 100),
    clamp = (a, b, v) => Math.min(b, Math.max(a, v));
  const settings = { accent: '#bbff3d' },
    reduced = matchMedia('(prefers-reduced-motion: reduce)');
  // Indices into the UTC series, in chronological order. A replay never
  // interpolates the displayed price, only the sweep between daily bars.
  const moments = [
    [13, 35, 'Winter sell-off'],
    [53, 74, 'March recovery'],
    [156, 183, 'June rebound'],
    [227, 267, 'Summer rally'],
    [276, 317, 'Autumn sell-off'],
  ];

  const canPlay = () => !reduced.matches && !window.FTPage.isShot;
  const initial = canPlay();
  let episode = 3,
    [a, b] = moments[episode],
    tour = initial,
    cursor = initial ? a + 11 : b,
    hover = null,
    rate = 1,
    userZoom = null,
    shiftX = 0,
    shiftY = 0,
    paused = false,
    hold = 0,
    clock = 0,
    dayAngle = (a + b) / 2,
    focusDay = cursor,
    focusPrice = data[cursor][3] / 100,
    turn = null,
    custom = false,
    preview = 0,
    anchor = -1,
    over = -1,
    unwrapped = false,
    flat = 0,
    zoom = 1,
    targetZoom = 1,
    panX = 0,
    panY = 0,
    targetX = 0,
    targetY = 0,
    vx = 0,
    vy = 0,
    drag = null,
    rangeDrag = null,
    resetting = false,
    dirty = false,
    visible = true,
    frame = 0,
    prev = 0;
  let w,
    h,
    ctx,
    rctx,
    rw,
    rh,
    titleInset = 0,
    handles = [];
  const pointers = new Map();
  const monthFormat = new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' });
  const days = data.map((_, i) => new Date(start + i * DAY));
  const dates = days.map((_, i) => date(i)),
    prices = days.map((_, i) => money(i));
  const volumes = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 });
  const months = days.map((day) => (day.getUTCDate() === 1 ? monthFormat.format(day) : ''));
  const orbit = window.createMarketOrbit(data, dates, months, typeface, ring, light ? background : null);
  // Compose the user's orientation with the moving shot. The offset lives in
  // screen coordinates, so the next trade can orbit without levelling the camera.
  const offset = orbit.view.clone();
  const pose = () => orbit.autoPose(dayAngle, clock).premultiply(offset);
  function rotateView(dx, dy, roll) {
    orbit.rotate(dx, dy, roll);
    offset.copy(orbit.view).multiply(orbit.autoPose(dayAngle, clock).invert()).normalize();
  }
  orbit.view.copy(pose());
  const show = (node, value) => {
    if (node.textContent !== value) node.textContent = value;
  };
  const closeChange = (from, to) => percent.format(data[to][3] / data[from][3] - 1);

  function announce() {
    const label = dates[a] + ' – ' + dates[b] + ' 2026, SOL/USD ' + closeChange(a, b);
    $('.ft-sr').textContent = label;
  }
  function setup(el) {
    const box = el.getBoundingClientRect(),
      dpr = Math.min(2, window.devicePixelRatio || 1);
    el.width = Math.round(box.width * dpr);
    el.height = Math.round(box.height * dpr);
    const c = el.getContext('2d');
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    return [c, box.width, box.height];
  }
  function framing(rotation) {
    const frame = orbit.framing(w, h, focusDay, focusPrice, clock, rotation, userZoom);
    if (turn) {
      // Traverse the seam between November and January without rewinding the year.
      const previous = orbit.framing(w, h, turn.day, turn.price, clock, rotation, userZoom);
      const scale = !ring && userZoom === null ? 1 - 0.24 * Math.sin(Math.PI * turn.blend) ** 2 : 1;
      frame.zoom *= scale;
      frame.x = (previous.x + (frame.x - previous.x) * turn.blend) * scale;
      frame.y = (previous.y + (frame.y - previous.y) * turn.blend) * scale;
    }
    return frame;
  }
  function autoLens(immediate = false, rotation = orbit.view) {
    if (!w || !h) return;
    const frame = framing(rotation);
    targetZoom = frame.zoom;
    targetX = frame.x + shiftX;
    targetY = frame.y + shiftY;
    if (immediate) {
      zoom = targetZoom;
      panX = targetX;
      panY = targetY;
    }
  }
  function resize() {
    const first = !w;
    [ctx, w, h] = setup(scene);
    if (ruler) [rctx, rw, rh] = setup(ruler);
    if (title) {
      titleInset = Math.ceil(scene.getBoundingClientRect().bottom - title.getBoundingClientRect().top);
    }
    if (first || (tour && !resetting)) autoLens(true);
    if (w > 0 && (!ruler || rw > 0)) render();
  }
  const line = (c, x, y, X, Y, col, width = 1) => {
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(X, Y);
    c.lineWidth = width;
    c.strokeStyle = col;
    c.stroke();
  };
  function track(from, to, head) {
    const c = rctx,
      x = handlesAt;
    c.clearRect(0, 0, rw, rh);
    handles = [x(from), x(to)];
    const [x1, x2] = handles,
      mid = rh * 0.5;
    c.fillStyle = settings.accent;
    c.globalAlpha = 0.14;
    c.fillRect(x1, mid - 12, x(head) - x1, 24);
    c.globalAlpha = 1;
    const step = rw > 480 ? 2 : 4;
    for (let i = 0; i <= end; i += step) {
      const m = days[i],
        isMonth = m.getUTCDate() <= step,
        hh = isMonth ? 10 : i % (step * 4) ? 3 : 6;
      line(
        c,
        x(i),
        mid - hh,
        x(i),
        mid + hh,
        i >= from && i <= to ? (i <= head ? settings.accent : '#718847') : isMonth ? '#bbb' : '#5b5b5b',
        isMonth ? 1.3 : 1,
      );
    }
    if (head < to) {
      line(c, x(head), mid - 15, x(head), mid + 15, '#fff', 1.8);
    }
    if (over >= 0) line(c, x(over), mid - 11, x(over), mid + 11, '#eee', 1);
    for (const [k, xx] of handles.entries()) {
      c.fillStyle = settings.accent;
      c.fillRect(xx - 3, mid - 13, 6, 26);
      c.fillStyle = '#0d0d0d';
      c.fillRect(xx - 0.55, mid - 6, 1.1, 12);
      if (document.activeElement === [entry, exit][k]) {
        c.strokeStyle = 'white';
        c.lineWidth = 1;
        c.strokeRect(xx - 6, mid - 16, 12, 32);
      }
    }
  }
  function render() {
    if (!w || !h) return;
    const selecting = anchor >= 0,
      other = over < 0 ? anchor : over;
    const from = selecting ? Math.min(anchor, other) : a,
      to = selecting ? Math.max(anchor, other) : b;
    const head = selecting ? to : cursor,
      day = Math.floor(head);
    // Let the completed result rest, then introduce the next entry before
    // revealing its running return. Never interpolate prices between closes.
    const fade =
      !tour || selecting
        ? 1
        : preview
          ? clamp(0, 1, preview / 200)
          : turn
            ? clamp(0, 1, (turn.blend - 0.35) / 0.45)
            : clamp(0, 1, (2100 - hold) / 370);
    const reveal = selecting ? Number(to !== from) : tour ? clamp(0, 1, head - from) : 1;
    const labels = orbit.draw(ctx, w, h, {
      zoom,
      panX,
      panY,
      flat,
      from,
      to,
      head,
      over,
      fade,
      reveal,
      titleInset,
    });
    [labelA, labelB, move].forEach((node, i) => {
      const { x, y } = labels[i];
      node.style.opacity = String(fade * (i ? reveal : 1));
      node.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%)`;
    });
    if (rctx) track(from, to, head);
    show(delta, closeChange(from, day));
    const caption = custom ? 'Your range' : moments[episode][2];
    show(
      period,
      selecting || ring || w < 370 ? day - from + 'd change' : caption + ' · ' + (day - from) + 'd',
    );
    function price(el, prefix, i) {
      show(el.querySelector('strong'), prices[i]);
      show(el.querySelector('.ft-prefix'), prefix + ' · ');
      show(el.querySelector('time'), dates[i]);
    }
    price(labelA, 'Entry', from);
    price(labelB, head < to ? 'Close' : 'Exit', day);
    show(quote, over < 0 ? 'Coinbase · 2026' : dates[over] + ' · ' + prices[over]);
    let info = '';
    if (over >= 0) {
      const [o, high, low, close, vol] = data[over];
      info = 'Vol ' + volumes.format(vol) + ' SOL';
      if (zoom > 1.38 && !unwrapped)
        info +=
          '\nO ' +
          usd.format(o / 100) +
          '   H ' +
          usd.format(high / 100) +
          '\nL ' +
          usd.format(low / 100) +
          '   C ' +
          usd.format(close / 100);
    }
    show(detail, info);
    art.classList.toggle('inspecting', over >= 0);
    art.classList.toggle('moving', !!drag?.moved);
    reset.hidden = !(dirty || paused || anchor >= 0 || custom);
  }
  function sync() {
    const auto = (custom || anchor >= 0 || paused) && canPlay();
    show(reset.querySelector('span'), auto ? 'Auto view' : 'Reset view');
    reset.setAttribute('aria-label', auto ? 'Return to the automatic market tour' : 'Reset view');
    if (entry && exit) {
      entry.max = b - 1;
      exit.min = a + 1;
      for (const [el, i] of [
        [entry, a],
        [exit, b],
      ]) {
        el.value = i;
        el.setAttribute('aria-valuetext', dates[i] + ' ' + prices[i]);
      }
    }
    show(button.querySelector('span'), unwrapped ? 'Rewrap' : 'Unwrap');
    button.setAttribute('aria-pressed', String(unwrapped));
    button.setAttribute(
      'aria-label',
      unwrapped
        ? ring
          ? 'Rewrap the year into a ring'
          : 'Rewrap the year into a helix'
        : 'Unwrap the year into a flat chart',
    );
  }
  function active() {
    return (
      tour &&
      (!drag || (drag.moved && !unwrapped)) &&
      !rangeDrag &&
      anchor < 0 &&
      !document.activeElement?.matches('.form-side input')
    );
  }
  // Long user selections can span multiple turns. Follow the cursor rather
  // than aiming the camera several months ahead of the active candle.
  function cameraDay(day) {
    const center = (a + b) / 2;
    return day + clamp(-7, 7, (center - day) * 0.32);
  }
  function startReplay() {
    cursor = a;
    hold = 0;
    const end = cameraDay(a);
    const period = ring ? 365 : 136;
    dayAngle += Math.round((end - dayAngle) / period) * period;
    turn = { start: dayAngle, end, day: focusDay, price: focusPrice, ms: 0, blend: 0 };
    focusDay = a;
    focusPrice = data[a][3] / 100;
    sync();
  }
  function advance(dt, elapsed) {
    clock += dt;
    if (preview > 0) {
      preview = Math.max(0, preview - elapsed);
      if (!preview) startReplay();
    } else if (turn) {
      turn.ms += custom ? elapsed : dt;
      const t = clamp(0, 1, turn.ms / (custom ? 1200 : 2450)),
        v = t * t * t * (10 - 15 * t + 6 * t * t);
      dayAngle = turn.start + (turn.end - turn.start) * v;
      turn.blend = v;
      if (t === 1) turn = null;
    } else if (cursor < b) {
      cursor = Math.min(b, cursor + ((b - a) * dt) / clamp(custom ? 2400 : 6000, 24000, (b - a) * 212));
      const chase = 1 - Math.exp(-dt / 520);
      dayAngle += (cameraDay(cursor) - dayAngle) * chase;
      focusDay += (cursor - focusDay) * (1 - Math.exp(-dt / 280));
      focusPrice += (data[Math.floor(cursor)][3] / 100 - focusPrice) * chase;
    } else if ((hold += dt) > 2100) {
      if (!custom) {
        episode = (episode + 1) % moments.length;
        [a, b] = moments[episode];
      }
      startReplay();
    }
  }
  function tick(now) {
    frame = 0;
    if (!visible || document.hidden) return;
    const dt = prev ? clamp(0, 64, now - prev) : 16;
    prev = now;
    const smoothing = reduced.matches ? 1 : 1 - Math.exp(-dt / 100);
    const toward = (value, target) =>
      Math.abs(target - value) < 0.0001 ? target : value + (target - value) * smoothing;
    if (resetting) {
      const dest = pose();
      orbit.view.slerp(dest, smoothing);
      if (orbit.view.angleTo(dest) < 0.001) {
        resetting = false;
        orbit.view.copy(dest);
      }
    } else if (active()) {
      const speed = hover || drag ? 0.28 : 1;
      rate += (speed - rate) * (1 - Math.exp(-dt / 190));
      advance(dt * rate, dt);
      orbit.view.copy(pose());
    }
    if (!drag && (vx || vy)) {
      const f = Math.exp(-dt / 92);
      const travel = 92 * (1 - f);
      rotateView(vx * travel, vy * travel);
      vx *= f;
      vy *= f;
      if (Math.hypot(vx, vy) < 0.00001) vx = vy = 0;
    }
    if (active() && !resetting) autoLens(!dirty);
    flat = toward(flat, Number(unwrapped));
    zoom = toward(zoom, targetZoom);
    panX = toward(panX, targetX);
    panY = toward(panY, targetY);
    // A stationary cursor can meet a new candle as the chart drifts.
    if (hover && !drag && !resetting && !vx && !vy) over = orbit.nearest(hover.x, hover.y, w < 475 ? 10 : 13);
    render();
    if (
      resetting ||
      active() ||
      (!drag && (vx || vy)) ||
      flat !== Number(unwrapped) ||
      zoom !== targetZoom ||
      panX !== targetX ||
      panY !== targetY
    )
      refresh();
    else prev = 0;
  }
  function refresh() {
    if (!frame && visible && !document.hidden) frame = requestAnimationFrame(tick);
  }
  function visibility() {
    prev = 0;
    if (!visible || document.hidden) {
      cancelAnimationFrame(frame);
      frame = 0;
    } else refresh();
  }
  function steer() {
    if (!tour && !paused) return takeControl();
    if (resetting) rotateView(0, 0);
    dirty = true;
    resetting = false;
    vx = vy = 0;
    over = -1;
    refresh();
  }
  function takeControl() {
    paused = false;
    tour = false;
    turn = null;
    preview = 0;
    resetting = false;
    dirty = true;
    vx = vy = 0;
    over = -1;
    refresh();
  }
  function home() {
    takeControl();
    dayAngle = a + (b - a) * 0.5;
    offset.identity();
    userZoom = null;
    shiftX = shiftY = 0;
    targetZoom = 1;
    targetX = targetY = 0;
    anchor = -1;
    hold = 0;
    resetting = true;
    tour = canPlay();
    if (tour || !ring) {
      focusDay = cursor;
      focusPrice = data[Math.floor(cursor)][3] / 100;
      dayAngle = cameraDay(cursor);
      autoLens(false, pose());
    }
    dirty = false;
    sync();
    refresh();
  }
  // Range editing suspends the clock only while the user is dragging.
  // Show the full comparison first, then replay those same dates on a loop.
  function manual(left, right) {
    custom = true;
    dirty = true;
    anchor = over = -1;
    vx = vy = hold = 0;
    turn = null;
    a = left;
    b = cursor = right;
    focusDay = cursor;
    focusPrice = data[cursor][3] / 100;
    tour = canPlay() && !paused;
    preview = 700;
    dayAngle = cameraDay(cursor);
    resetting = !unwrapped;
    if (resetting) autoLens(false, pose());
    else orbit.view.copy(pose());
    sync();
    refresh();
  }
  function moveTo(mid, len = b - a) {
    const left = clamp(0, end - len, Math.round(mid - len / 2));
    manual(left, left + len);
  }
  function setPoint(k, value) {
    const t = Math.round(value);
    if (k === 0) manual(clamp(0, b - 1, t), b);
    else manual(a, clamp(a + 1, end, t));
  }
  function handlesAt(i) {
    return 10 + ((rw - 20) * i) / end;
  }
  function position(e, node = scene) {
    const rect = node.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }
  function pan(x, y) {
    const bound = Math.max(0.08, (targetZoom - 1) * 0.5 + 0.14);
    if (tour || paused) {
      const base = framing(orbit.view);
      shiftX = clamp(-bound, bound, x - base.x);
      shiftY = clamp(-bound, bound, y - base.y);
      targetX = base.x + shiftX;
      targetY = base.y + shiftY;
    } else {
      targetX = clamp(-bound, bound, x);
      targetY = clamp(-bound, bound, y);
    }
    refresh();
  }
  // Pan against the current pose, even if a rotation or pinch arrived
  // since the last animation frame.
  function panBy(dx, dy) {
    if (!tour && !paused) return pan(targetX + dx, targetY + dy);
    const base = framing(orbit.view);
    pan(base.x + shiftX + dx, base.y + shiftY + dy);
  }
  function zoomAt(factor, x = w * 0.5, y = h * 0.5 + 15) {
    if (unwrapped) return;
    steer();
    const next = clamp(0.64, 5, targetZoom * factor),
      ratio = next / targetZoom;
    targetZoom = next;
    userZoom = next;
    // Keep the ray through the pointer fixed while the field of view changes.
    const dx = x / w - 0.5,
      dy = ring ? y / h - 0.448 : (y - (w < 475 ? 13 : 15)) / h - 0.5;
    if (ring && (tour || paused)) {
      const base = framing(orbit.view);
      pan(base.x + dx + (shiftX - dx) * ratio, base.y + dy + (shiftY - dy) * ratio);
    } else pan(dx + (targetX - dx) * ratio, dy + (targetY - dy) * ratio);
  }
  scene.addEventListener(
    'wheel',
    (e) => {
      if (unwrapped || (!e.ctrlKey && e.deltaY > 0 && targetZoom <= 0.64)) return;
      e.preventDefault();
      const { x, y } = position(e);
      const delta = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? h : 1);
      zoomAt(Math.exp(-clamp(-0.48, 0.48, delta * (e.ctrlKey ? 0.011 : 0.0018))), x, y);
    },
    { passive: false },
  );
  function gesture() {
    const [p, q] = pointers.values();
    if (!q) return p;
    return {
      x: (p.x + q.x) / 2,
      y: (p.y + q.y) / 2,
      span: Math.max(1, Math.hypot(q.x - p.x, q.y - p.y)),
      angle: Math.atan2(q.y - p.y, q.x - p.x),
    };
  }
  scene.addEventListener('pointerenter', (e) => {
    if (e.pointerType !== 'touch') hover = position(e);
    refresh();
  });
  scene.addEventListener('pointerdown', (e) => {
    if ((e.button !== 0 && e.button !== 2) || pointers.size >= 2) return;
    scene.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, position(e));
    const p = gesture();
    vx = vy = 0;
    if (resetting) steer();
    drag = {
      ...p,
      origin: p.x,
      mid: (a + b) / 2,
      length: b - a,
      time: e.timeStamp,
      pan: e.shiftKey || e.button === 2,
      moved: pointers.size > 1,
    };
    if (pointers.size > 1) steer();
    refresh();
  });
  scene.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'touch') hover = position(e);
    if (!pointers.has(e.pointerId)) {
      if (e.pointerType !== 'touch' && !drag && !vx && !vy && !resetting) {
        const p = position(e);
        const i = orbit.nearest(p.x, p.y, w < 475 ? 10 : 13);
        if (i !== over) {
          over = i;
          refresh();
        }
      }
      return;
    }
    pointers.set(e.pointerId, position(e));
    const p = gesture(),
      dx = p.x - drag.x,
      dy = p.y - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 4) return;
    if (!drag.moved) {
      steer();
      drag.moved = true;
      anchor = -1;
    }
    if (unwrapped) {
      moveTo(drag.mid + ((p.x - drag.origin) * end) / (w - (w < 475 ? 47 : 66)), drag.length);
    } else if (p.span) {
      zoomAt(p.span / drag.span, drag.x, drag.y);
      panBy(dx / w, dy / h);
      rotateView(0, 0, drag.angle - p.angle);
    } else if (drag.pan) {
      panBy(dx / w, dy / h);
    } else {
      const speed = 4.6 / (Math.min(w, h) * Math.sqrt(zoom));
      const t = clamp(8, 60, e.timeStamp - drag.time);
      rotateView(dx * speed, dy * speed);
      vx = clamp(-0.0024, 0.0024, 0.55 * vx + (0.45 * dx * speed) / t);
      vy = clamp(-0.0024, 0.0024, 0.55 * vy + (0.45 * dy * speed) / t);
    }
    Object.assign(drag, p, { time: e.timeStamp });
    refresh();
  });
  function finish(e) {
    if (!pointers.delete(e.pointerId)) return;
    if (pointers.size) {
      drag = { ...drag, ...gesture(), time: e.timeStamp, moved: true };
      return;
    }
    if (e.type !== 'pointerup' || reduced.matches || e.timeStamp - drag.time > 75) vx = vy = 0;
    if (!drag.moved && e.type === 'pointerup') {
      const p = position(e),
        i = orbit.nearest(p.x, p.y, e.pointerType === 'touch' ? 19 : 14);
      if (i >= 0) {
        vx = vy = 0;
        if (anchor < 0) {
          anchor = i;
          show($('.ft-sr'), dates[i] + ' selected. Pick a second candle.');
        } else if (anchor !== i) {
          manual(Math.min(i, anchor), Math.max(i, anchor));
          announce();
        } else anchor = -1;
      } else if (anchor >= 0) anchor = -1;
    }
    drag = null;
    over = -1;
    refresh();
  }
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture'])
    scene.addEventListener(name, finish);
  scene.addEventListener('pointerleave', () => {
    hover = null;
    over = -1;
    refresh();
  });
  scene.addEventListener('contextmenu', (e) => e.preventDefault());
  scene.addEventListener('dblclick', home);
  scene.addEventListener('keydown', (e) => {
    const keys = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    if (e.key in keys) {
      const [x, y] = keys[e.key];
      if (unwrapped) moveTo((a + b) / 2 + x + y);
      else {
        steer();
        if (e.shiftKey) panBy(x * 0.06, y * 0.06);
        else rotateView(x * 0.13, y * 0.13);
      }
    } else if (e.key === '+' || e.key === '=') zoomAt(1.25);
    else if (e.key === '-') zoomAt(0.8);
    else if (e.key === 'Home' || e.key === '0') home();
    else if (e.key === ' ') {
      if (tour || paused) {
        paused = tour;
        tour = !paused && canPlay();
        vx = vy = 0;
        sync();
      } else if (canPlay()) {
        if (custom || anchor >= 0) {
          custom = false;
          [a, b] = moments[episode];
          cursor = a;
          sync();
        }
        home();
      }
    } else return;
    e.preventDefault();
    refresh();
  });
  if (meter) {
    meter.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || !e.isPrimary) return;
      const { x } = position(e, meter),
        dist = handles.map((xx) => Math.abs(xx - x)),
        k = dist[0] < dist[1] ? 0 : 1;
      meter.setPointerCapture(e.pointerId);
      const mode = dist[k] < 14 ? k : -1;
      if (mode === -1 && (x < handles[0] || x > handles[1])) moveTo(((x - 10) * end) / (rw - 20));
      rangeDrag = { id: e.pointerId, x, a, b, mode };
      refresh();
    });
    meter.addEventListener('pointermove', (e) => {
      if (e.pointerId !== rangeDrag?.id) return;
      const d = rangeDrag,
        by = ((position(e, meter).x - d.x) * end) / (rw - 20);
      if (d.mode < 0) moveTo((d.a + d.b) / 2 + by, d.b - d.a);
      else setPoint(d.mode, (d.mode ? d.b : d.a) + by);
    });
    function finishRange(e) {
      if (rangeDrag?.id !== e.pointerId) return;
      rangeDrag = null;
      announce();
      refresh();
    }
    for (const name of ['pointerup', 'pointercancel', 'lostpointercapture'])
      meter.addEventListener(name, finishRange);
    [entry, exit].forEach((input, k) => {
      input.addEventListener('input', () => setPoint(k, Number(input.value)));
      input.addEventListener('change', announce);
    });
  }
  document.addEventListener('focusin', refresh);
  document.addEventListener('focusout', refresh);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && anchor >= 0) {
      anchor = over = -1;
      refresh();
      announce();
    }
  });
  button.addEventListener('click', () => {
    unwrapped = !unwrapped;
    over = -1;
    vx = vy = 0;
    sync();
    refresh();
    announce();
  });
  reset.addEventListener('click', () => {
    if (custom && canPlay()) {
      custom = paused = false;
      vx = vy = 0;
      tour = true;
      anchor = -1;
      preview = 0;
      resetting = false;
      [a, b] = moments[episode];
      startReplay();
      refresh();
    } else {
      if (custom || anchor >= 0) {
        custom = false;
        [a, b] = moments[episode];
        cursor = reduced.matches ? b : a;
      }
      home();
    }
    announce();
  });
  reduced.addEventListener('change', () => {
    if (reduced.matches) {
      takeControl();
      vx = vy = 0;
    } else if (custom) manual(a, b);
    else if (anchor < 0) home();
    sync();
    refresh();
  });
  document.addEventListener('visibilitychange', visibility);
  new IntersectionObserver(([record]) => {
    visible = record.isIntersecting;
    visibility();
  }).observe(root);
  const observer = new ResizeObserver(resize);
  observer.observe(art);
  if (title) {
    observer.observe(title);
    // A static canvas still needs to redraw when its embedded font arrives.
    document.fonts?.load('12px ' + typeface).then(refresh);
  }
  sync();
  resize();
  refresh();
})();
