// Drag the ring to scrub the market. The two handles select UTC closes.
(() => {
  'use strict';
  const root = document.getElementById('ft-market-replay'),
    $ = (s) => root.querySelector(s);
  const ui = window.FTPage.mount({ key: 'v9-market-replay' });
  ui.canvas.replaceWith(root);
  const art = $('.ft-art'),
    scene = $('.ft-scene'),
    meter = $('.ft-range'),
    ruler = $('.ft-range canvas'),
    button = $('.ft-unroll'),
    play = $('.ft-play'),
    quote = $('.ft-quote'),
    detail = $('.ft-detail'),
    delta = $('.ft-delta'),
    period = $('.ft-period'),
    move = $('.ft-move'),
    mono = getComputedStyle(root).getPropertyValue('--mono');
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
  const settings = { angle: 12, depth: 1, accent: '#bbff3d', volume: true },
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
  const initial = !reduced.matches && !window.FTPage.isShot;
  let episode = 3,
    [a, b] = moments[episode],
    playing = initial,
    custom = false,
    visible = true,
    cursor = initial ? a + 8 : b,
    hold = 0,
    turn = null,
    anchor = -1,
    center = initial ? a + 12 : (a + b) / 2,
    flat = 0,
    unwrapped = false,
    drag = null,
    over = -1,
    tilt = 0,
    desiredTilt = 0,
    frame = 0,
    prev = 0;
  let w,
    h,
    ctx,
    rctx,
    rw,
    rh,
    handles = [],
    pick = [],
    marks = [],
    unit = 1,
    yaw = 0,
    targetYaw = 0;
  const monthFormat = new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' });
  const days = data.map((_, i) => new Date(start + i * DAY));
  const dates = days.map((_, i) => date(i)),
    prices = days.map((_, i) => money(i));
  const volumes = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 });
  const monthStarts = Array.from({ length: 365 }, (_, i) => new Date(start + i * DAY).getUTCDate() === 1);
  const show = (node, value) => {
    if (node.textContent !== value) node.textContent = value;
  };
  const closeChange = (from, to) => percent.format(data[to][3] / data[from][3] - 1);
  const maxV = Math.max(...data.map((d) => d[4]));
  function announce() {
    const label = dates[a] + ' – ' + dates[b] + ' 2026, SOL/USD ' + closeChange(a, b);
    $('.ft-sr').textContent = label;
  }
  function setup(el) {
    const box = el.getBoundingClientRect(),
      dpr = Math.min(3, window.devicePixelRatio || 1);
    el.width = Math.round(box.width * dpr);
    el.height = Math.round(box.height * dpr);
    const c = el.getContext('2d');
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    return [c, box.width, box.height];
  }
  function resize() {
    [ctx, w, h] = setup(scene);
    [rctx, rw, rh] = setup(ruler);
    unit = Math.min(w / 704, h / 562);
    if (w > 0 && rw > 0) render();
  }
  const line = (c, x, y, X, Y, col, width = 1) => {
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(X, Y);
    c.lineWidth = width;
    c.strokeStyle = col;
    c.stroke();
  };
  const shade = (k, alpha) => 'rgba(' + k + ',' + k + ',' + k + ',' + clamp(0, 1, alpha) + ')';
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
      other = over >= 0 ? over : anchor,
      from = selecting ? Math.min(anchor, other) : a,
      to = selecting ? Math.max(anchor, other) : b,
      head = selecting ? to : cursor,
      day = Math.floor(head),
      sweeping = head < to;
    const c = ctx,
      acid = settings.accent,
      small = w < 490 || h < 390,
      s = unit,
      tau = Math.PI * 2;
    c.clearRect(0, 0, w, h);
    pick = [];
    marks = [];
    const ca = Math.cos,
      si = Math.sin,
      ang = (-(settings.angle + tilt * 4) * Math.PI) / 180,
      co = ca(ang),
      sn = si(ang);
    const cx = w * 0.5,
      cy = h * (small ? 0.491 : 0.475),
      R = 704 * s * 0.423,
      P = 0.29,
      zm = Math.sqrt(1 - P * P),
      Y = R * (0.456 + tilt * 0.039) * settings.depth;
    const pscale = s * 1.795,
      arc = (i) => ((i - center - yaw) * tau) / 365;
    const smooth = flat * flat * (3 - 2 * flat);
    // Each day's projected prices lie on one straight wick. Reuse its
    // origin & slope for the grid, volume, OHLC bars, and the playhead.
    function basis(i) {
      const u = arc(i),
        z = ca(u),
        f = 1 / (1 - P * z),
        d = (z - P) * f,
        px = si(u) * R * zm * f,
        py = Y * d,
        k = pscale * f * (1 - smooth);
      return {
        x:
          (cx + co * px - sn * py) * (1 - smooth) +
          w * (0.043 + ((small ? 0.867 : 0.898) * i) / end) * smooth,
        y: (cy + sn * px + co * py) * (1 - smooth) + h * (0.29 + (0.49 * (153 - 95)) / 105) * smooth,
        dx: -sn * k,
        dy: co * k + ((h * 0.49) / 105) * smooth,
        d,
      };
    }
    const axes = Array.from({ length: 365 }, (_, i) => basis(i));
    function project(i, price) {
      const axis = axes[i] || basis(i);
      return [axis.x + (95 - price) * axis.dx, axis.y + (95 - price) * axis.dy];
    }
    function path(from, to, price, color, width, dash) {
      c.strokeStyle = color;
      c.lineWidth = width;
      c.setLineDash(dash || []);
      c.beginPath();
      const count = Math.max(2, Math.ceil(to - from));
      for (let j = 0; j <= count; j++) {
        const [x, y] = project(from + (j * (to - from)) / count, price);
        if (j) c.lineTo(x, y);
        else c.moveTo(x, y);
      }
      c.stroke();
      c.setLineDash([]);
    }
    const depth = (i) => axes[i].d;
    // Draw the far arc first so front candles remain legible as the ring turns.
    const sorted = Array.from({ length: n }, (_, i) => i).sort((i, j) => depth(i) - depth(j));
    const front = (i) => smooth + (1 - smooth) * clamp(0, 1, (depth(i) + 0.24) / 1.24);
    const range = (i) => i >= from && i <= to;
    const passed = (i) => i >= from && i <= day;
    const points = Array.from({ length: n }, (_, i) => project(i, data[i][3] / 100));
    if (smooth < 0.995) {
      c.globalAlpha = 1 - smooth;
      for (const price of [45, 48, 72, 96, 120, 144]) {
        path(0, end, price, shade(255, price === 48 ? 0.25 : 0.09), 0.8, price > 48 ? [1.5, 4] : []);
      }
      for (let i = 0; i < 365; i++) {
        const first = monthStarts[i],
          isMajor = first || i === end;
        if (isMajor) line(c, ...project(i, 47), ...project(i, 149), shade(240, 0.1 + front(i) * 0.1), 0.7);
        line(
          c,
          ...project(i, 147),
          ...project(i, isMajor ? 152 : 149.1),
          shade(230, 0.38 + 0.34 * front(i)),
          1.05,
        );
      }
      c.globalAlpha = 1;
    }
    if (smooth > 0.01) {
      c.globalAlpha = smooth;
      for (const level of [60, 90, 120, 150]) path(0, end, level, '#353535', 0.7, [2, 4]);
      for (let i = 0; i < n; i++)
        if (monthStarts[i]) line(c, ...project(i, 46), ...project(i, 148), '#242424', 0.8);
      c.globalAlpha = 1;
    }
    if (settings.volume) {
      for (const i of sorted) {
        const f = front(i),
          len = Math.sqrt(data[i][4] / maxV) * 16.5;
        c.globalAlpha = (0.23 + 0.58 * f) * (range(i) ? 1 : 0.66);
        line(
          c,
          ...project(i, 48),
          ...project(i, 48 + len * (1 - 1.95 * smooth)),
          passed(i) ? acid : range(i) ? '#6c8442' : '#bcbcbc',
          Math.max(0.72, (1.48 + 1.72 * f) * (1 - smooth * 0.66) * s),
        );
      }
    }
    c.globalAlpha = 1;
    const fog = c.createRadialGradient(cx, h * 0.462, 0, cx, h * 0.462, w * 0.303);
    fog.addColorStop(0, 'rgba(13,13,13,1)');
    fog.addColorStop(0.49, 'rgba(13,13,13,.97)');
    fog.addColorStop(1, 'rgba(13,13,13,0)');
    let covered = false;
    function candle(i) {
      const [o, hi, lo, cl, vol] = data[i],
        f = front(i),
        focus = range(i),
        d = depth(i);
      if (!covered && d >= 0.1) {
        covered = true;
        c.globalAlpha = 1 - smooth;
        c.fillStyle = fog;
        c.fillRect(0, 0, w, h);
      }
      const [x, y] = points[i],
        up = cl >= o;
      const [ox, oy] = project(i, o / 100),
        [hx, hy] = project(i, hi / 100),
        [lx, ly] = project(i, lo / 100);
      const angle = Math.atan2(ly - hy, lx - hx),
        nx = si(angle),
        ny = -ca(angle);
      const width =
        (1 - smooth) * Math.max(1.06, (1.72 + 3.29 * Math.max(0, d) + 0.52 * Math.pow(vol / maxV, 0.3)) * s) +
        smooth * Math.max(0.8, s * 1.33);
      const k = passed(i) ? acid : focus ? '#7d994a' : up ? '#f5f5f5' : '#a7a7a7';
      c.globalAlpha = i === over ? 1 : focus ? 0.92 + 0.08 * f : 0.48 + 0.5 * f;
      line(c, hx, hy, lx, ly, k, Math.max(0.9, width * 0.25));
      const len = Math.hypot(x - ox, y - oy),
        ext = Math.max(0, (1.15 - len) / 2) * (up ? 1 : -1);
      const X = x - ca(angle) * ext,
        Y = y - si(angle) * ext,
        U = ox + ca(angle) * ext,
        V = oy + si(angle) * ext;
      const m = width * 0.5;
      c.beginPath();
      c.moveTo(X - nx * m, Y - ny * m);
      c.lineTo(X + nx * m, Y + ny * m);
      c.lineTo(U + nx * m, V + ny * m);
      c.lineTo(U - nx * m, V - ny * m);
      c.closePath();
      if (up || width < 2.2 || len < 2.2) {
        c.fillStyle = k;
        c.fill();
      } else {
        c.fillStyle = '#0d0d0d';
        c.fill();
        c.strokeStyle = k;
        c.lineWidth = Math.min(1, width * 0.3);
        c.stroke();
      }
      if (f > 0.16) pick.push({ x, y, i });
    }
    sorted.forEach(candle);
    c.globalAlpha = 1;
    if (sweeping && !turn) {
      // Scan the recording plane from the wick to the volume band.
      const trail = Math.min(5, head - from);
      const mix = head - day;
      const high = (data[day][1] * (1 - mix) + data[day + 1][1] * mix) / 100;
      const cap = Math.min(151, high + 8) * (1 - smooth) + 148 * smooth;
      for (let j = 0; j < 10; j++) {
        const t = head - trail * (1 - j / 10);
        c.beginPath();
        for (const [x, y] of [
          project(t, cap),
          project(t + trail / 10, cap),
          project(t + trail / 10, 48),
          project(t, 48),
        ])
          c.lineTo(x, y);
        c.closePath();
        c.fillStyle = 'rgba(187,255,61,' + (0.012 + j * 0.012) + ')';
        c.fill();
      }
      const [x, y] = points[day].map((p, k) => p + (points[day + 1][k] - p) * mix);
      line(c, ...project(head, cap), ...project(head, 48), 'rgba(187,255,61,.65)', 1);
      c.beginPath();
      c.arc(x, y, clamp(8, 13, 13 * s), 0, tau);
      c.fillStyle = 'rgba(187,255,61,.17)';
      c.fill();
      c.beginPath();
      c.arc(x, y, clamp(3, 4.5, 4.5 * s), 0, tau);
      c.fillStyle = '#fff';
      c.fill();
      c.lineWidth = 1.5;
      c.strokeStyle = '#0d0d0d';
      c.stroke();
    }
    if (over >= 0 && !drag && !selecting) {
      c.setLineDash([2, 3]);
      line(
        c,
        ...project(over, (data[over][1] / 100 + 8) * (1 - smooth) + 148 * smooth),
        ...project(over, 48),
        '#ccc',
        0.9,
      );
      c.setLineDash([]);
      const [x, y] = points[over];
      c.beginPath();
      c.arc(x, y, 4, 0, tau);
      c.strokeStyle = '#fff';
      c.lineWidth = 1;
      c.stroke();
      c.fillStyle = '#0d0d0d';
      c.fill();
    }
    const fontSize = clamp(11, 12.5, 12 * s);
    c.font = fontSize + 'px ' + mono;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    let lastX = -200,
      placed = [];
    for (let i = 0; i < n; i++) {
      const day = days[i];
      if (
        day.getUTCDate() !== 1 ||
        (!unwrapped && depth(i) < 0.29) ||
        (small && unwrapped && day.getUTCMonth() % 2 === 1)
      )
        continue;
      let [x, y] = project(i, 40);
      if (!unwrapped) {
        x += clamp(-15, 15, (x - w / 2) * 0.078);
        y = Math.min(h - 9, y + (small ? 4 : 1));
      }
      if (unwrapped) x = Math.max(18, x);
      if (x < 18 || x > w - 18 || y > h - 8 || placed.some((p) => Math.hypot(p[0] - x, p[1] - y) < 32))
        continue;
      if (unwrapped && x - lastX < 32) continue;
      c.fillStyle = range(i) ? acid : '#969696';
      c.globalAlpha = unwrapped ? smooth : 1 - smooth;
      c.fillText(monthFormat.format(day), x, unwrapped ? h * 0.937 : y);
      placed.push([x, y]);
      lastX = x;
    }
    c.globalAlpha = 1;
    if (smooth > 0.5) {
      c.textAlign = 'left';
      c.globalAlpha = (smooth - 0.5) * 2;
      c.fillStyle = '#a6a6a6';
      for (const p of [60, 90, 120, 150]) {
        const [x, y] = project(end, p);
        c.fillText(String(p), x + 3, y);
      }
      c.globalAlpha = 1;
    }
    const caption = custom ? 'Your range' : moments[episode][2];
    show(delta, closeChange(from, day));
    show(
      period,
      selecting
        ? 'Pick a second candle'
        : over >= 0 && !drag
          ? 'Select two candles'
          : caption + ' · ' + (day - from) + 'd',
    );
    // Fade the influence of nearby highs at the edge of the readout.
    // A hard cutoff makes the title jump as a single tall wick rotates past.
    let base = h * 0.445;
    const clear = clamp(39, 59, w * 0.089);
    for (const { x, i } of pick) {
      if (depth(i) < 0.25) continue;
      const dist = Math.max(0, Math.abs(x - w * 0.5) - clear * 1.35);
      const [, highY] = project(i, data[i][1] / 100);
      base = Math.min(base, highY - clear + (dist * dist) / clear);
    }
    base = clamp(h * 0.292, h * 0.445, base);
    const offset = base * (1 - smooth) + h * (small ? 0.196 : 0.151) * smooth;
    move.style.transform = 'translate(-50%,calc(-50% + ' + offset + 'px))';
    function pin(i, faded = false) {
      c.globalAlpha = faded ? 0.48 : 1;
      const [x, y] = points[i],
        dot = clamp(3.6, 5, 5 * s);
      const [bx, by] = project(i, 48);
      c.setLineDash([2, 3]);
      line(c, x, y, bx, by, acid, 0.9);
      c.setLineDash([]);
      c.beginPath();
      c.arc(x, y, dot + 1, 0, tau);
      c.fillStyle = acid;
      c.fill();
      c.lineWidth = 1.8;
      c.strokeStyle = '#0d0d0d';
      c.stroke();
      c.beginPath();
      c.arc(x, y, dot * 0.42, 0, tau);
      c.fillStyle = '#0d0d0d';
      c.fill();
      const [qx, qy] = project(i, 45);
      line(c, bx, by, qx, qy, acid, 2);
      marks.push({ x, y });
      c.globalAlpha = 1;
    }
    pin(from);
    if (to !== from) pin(to, sweeping);
    function price(el, prefix, i) {
      show(el.querySelector('strong'), prices[i]);
      show(el.querySelector('.ft-prefix'), prefix + ' · ');
      show(el.querySelector('time'), dates[i]);
    }
    price(labelA, 'Entry', from);
    price(labelB, sweeping ? 'Close' : 'Exit', day);
    const inspect = over >= 0 && !drag;
    show(quote, inspect ? dates[over] + ' · ' + prices[over] : 'Coinbase · 2026');
    show(detail, inspect ? 'Vol ' + volumes.format(data[over][4]) + ' SOL' : '');
    art.classList.toggle('inspecting', inspect);
    art.classList.toggle('picking', selecting);
    track(from, to, head);
  }
  function syncControls() {
    entry.max = b - 1;
    exit.min = a + 1;
    for (const [el, i] of [
      [entry, a],
      [exit, b],
    ]) {
      el.value = i;
      el.setAttribute('aria-valuetext', dates[i] + ' ' + prices[i]);
    }
    show(button.querySelector('span'), unwrapped ? 'Rewrap' : 'Unwrap');
    button.setAttribute('aria-pressed', String(unwrapped));
    button.setAttribute(
      'aria-label',
      unwrapped ? 'Rewrap the year into an orbit' : 'Unwrap the year into a flat chart',
    );
    play.classList.toggle('playing', playing);
    play.title = playing ? 'Pause replay' : 'Play replay';
    play.setAttribute('aria-label', play.title);
  }
  function chooseEpisode(direction) {
    episode = (episode + direction + moments.length) % moments.length;
    [a, b] = moments[episode];
    custom = false;
    anchor = over = -1;
    hold = 0;
    targetYaw = desiredTilt = 0;
    cursor = playing ? a : b;
    const target = follow();
    // Travel across the Dec/Jan seam instead of reversing a whole year.
    center += Math.round((target - center) / 365) * 365;
    if (reduced.matches || unwrapped) {
      center = target;
      turn = null;
    } else {
      turn = {
        start: center,
        target,
        elapsed: 0,
        duration: Math.min(960, 390 + Math.abs(target - center) * 5),
      };
    }
    syncControls();
    refresh();
  }
  function follow() {
    const mid = (a + b) / 2;
    if (reduced.matches || custom) return mid;
    return mid + ((cursor - a) / (b - a) - 0.5) * Math.min(27, b - a);
  }
  function running() {
    return (
      playing &&
      !drag &&
      anchor < 0 &&
      over < 0 &&
      !document.activeElement?.matches('.form-side input, .ft-range input')
    );
  }
  function advance(dt) {
    if (cursor < b) {
      const duration = clamp(Math.min(4600, (b - a) * 440), 20000, (b - a) * 165);
      cursor = Math.min(b, cursor + ((b - a) * dt) / duration);
    } else {
      hold += dt;
      if (hold >= 2100) {
        if (custom) {
          cursor = a;
          hold = 0;
        } else chooseEpisode(1);
      }
    }
  }
  function step(now) {
    frame = 0;
    if (!visible || document.hidden) return;
    const dt = prev ? clamp(0, 80, now - prev) : 0;
    prev = now;
    const active = running();
    if (turn) {
      turn.elapsed += dt;
      const t = reduced.matches ? 1 : Math.min(1, turn.elapsed / turn.duration);
      center = turn.start + (turn.target - turn.start) * t * t * (3 - 2 * t);
      if (t === 1) turn = null;
    } else if (active) advance(dt);
    const to = Number(unwrapped),
      at = anchor >= 0 || over >= 0 || turn ? center : follow();
    const approach = (v, target, rate) =>
      Math.abs(target - v) < 0.002 || reduced.matches
        ? target
        : v + (target - v) * (1 - Math.exp(-dt / rate));
    center = approach(center, at, drag ? 26 : 110);
    flat = approach(flat, to, 125);
    tilt = approach(tilt, desiredTilt, 115);
    yaw = approach(yaw, targetYaw, 115);
    render();
    if (turn || active || center !== at || flat !== to || tilt !== desiredTilt || yaw !== targetYaw)
      refresh();
    else prev = 0;
  }
  function refresh() {
    if (!frame && visible && !document.hidden) frame = requestAnimationFrame(step);
  }
  function visibility() {
    prev = 0;
    if (!visible || document.hidden) {
      cancelAnimationFrame(frame);
      frame = 0;
    } else refresh();
  }
  function manual(startDay, lastDay) {
    a = startDay;
    b = lastDay;
    anchor = over = -1;
    cursor = b;
    hold = 0;
    custom = true;
    playing = false;
    turn = null;
    syncControls();
    refresh();
  }
  function moveTo(cent, len = b - a) {
    const left = clamp(0, end - len, Math.round(cent - len / 2));
    manual(left, left + len);
  }
  function setPoint(k, value) {
    const t = Math.round(value);
    if (k === 0) manual(clamp(0, b - 1, t), b);
    else manual(a, clamp(a + 1, end, t));
  }
  function near(x, y) {
    let best = -1,
      min = 1;
    for (const p of pick) {
      const d = ((p.x - x) / (unwrapped ? 14 : 22)) ** 2 + ((p.y - y) / (unwrapped ? 64 : 48)) ** 2;
      if (d < min) {
        min = d;
        best = p.i;
      }
    }
    return best;
  }
  function point(e, node) {
    const rect = node.getBoundingClientRect();
    return [e.clientX - rect.left, e.clientY - rect.top];
  }
  function clearHover() {
    over = -1;
    desiredTilt = targetYaw = 0;
    refresh();
  }
  function begin(e) {
    const node = e.currentTarget;
    if (e.button !== 0 || !e.isPrimary || button.contains(e.target) || drag) return;
    const [x, y] = point(e, node),
      onBar = node === meter;
    let mode = -1;
    if (onBar) {
      const distances = handles.map((xx) => Math.abs(x - xx)),
        closest = distances[0] < distances[1] ? 0 : 1;
      if (distances[closest] < 15) mode = closest;
    } else if (anchor < 0) {
      mode = marks.findIndex((p) => Math.hypot(x - p.x, y - p.y) < 16);
    }
    drag = { node, id: e.pointerId, x, y, a, b, mode, onBar, moved: false, candle: onBar ? -1 : near(x, y) };
    node.setPointerCapture(e.pointerId);
    refresh();
  }
  function moving(e) {
    const node = e.currentTarget,
      [x, y] = point(e, node);
    if (!drag) {
      if (node === art && e.pointerType === 'mouse') {
        if (button.contains(e.target)) {
          clearHover();
          return;
        }
        over = turn ? -1 : near(x, y);
        if (anchor < 0 && over < 0) {
          desiredTilt = reduced.matches ? 0 : clamp(-1, 1, (y / h - 0.5) * 2);
          targetYaw = reduced.matches || unwrapped ? 0 : (x / w - 0.5) * 10;
        }
        refresh();
      }
      return;
    }
    if (drag.id !== e.pointerId) return;
    const dx = x - drag.x;
    if (Math.abs(dx) < 4 && !drag.moved) return;
    drag.moved = true;
    const px = drag.onBar ? (rw - 20) / end : unwrapped ? (w * (w < 490 ? 0.867 : 0.898)) / end : unit * 6.83;
    const by = Math.round(dx / px),
      k = drag.mode;
    if (k >= 0) setPoint(k, (k ? drag.b : drag.a) + by);
    else {
      const pos =
        drag.onBar && (drag.x < handlesAt(drag.a) || drag.x > handlesAt(drag.b))
          ? ((drag.x - 10) / (rw - 20)) * end
          : (drag.a + drag.b) / 2;
      moveTo(pos + by * (drag.onBar || unwrapped ? 1 : -1), drag.b - drag.a);
    }
  }
  function handlesAt(i) {
    return 10 + ((rw - 20) * i) / end;
  }
  function finish(e) {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.moved && e.type === 'pointerup') {
      const i = drag.candle;
      if (drag.onBar) {
        if (drag.mode < 0) moveTo(((drag.x - 10) / (rw - 20)) * end);
      } else if (i >= 0 && anchor < 0) {
        anchor = i;
        turn = null;
        playing = false;
        syncControls();
      } else if (i >= 0 && i !== anchor) {
        manual(Math.min(i, anchor), Math.max(i, anchor));
      } else anchor = -1;
    }
    drag = null;
    clearHover();
    if (anchor >= 0) show($('.ft-sr'), dates[anchor] + ' selected. Pick a second candle.');
    else announce();
  }
  for (const node of [art, meter]) {
    node.addEventListener('pointerdown', begin);
    node.addEventListener('pointermove', moving);
    for (const name of ['pointerup', 'pointercancel', 'lostpointercapture'])
      node.addEventListener(name, finish);
    node.addEventListener('pointerleave', () => {
      if (!drag) clearHover();
    });
  }
  [entry, exit].forEach((input, k) => {
    input.addEventListener('input', () => setPoint(k, Number(input.value)));
    input.addEventListener('change', announce);
  });
  document.addEventListener('focusin', refresh);
  document.addEventListener('focusout', refresh);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && anchor >= 0) {
      anchor = -1;
      clearHover();
      announce();
    }
  });
  button.addEventListener('click', () => {
    unwrapped = !unwrapped;
    clearHover();
    syncControls();
    announce();
  });
  for (const [selector, direction] of [
    ['.ft-prev', -1],
    ['.ft-next', 1],
  ]) {
    $(selector).addEventListener('click', () => {
      chooseEpisode(direction);
      announce();
    });
  }
  play.addEventListener('click', () => {
    anchor = -1;
    playing = !playing;
    if (playing && cursor === b) {
      cursor = a;
      hold = 0;
      if (custom && b - a > 90) unwrapped = true;
    }
    clearHover();
    syncControls();
    show($('.ft-sr'), (playing ? 'Playing from ' : 'Paused on ') + dates[Math.floor(cursor)]);
  });
  reduced.addEventListener('change', () => {
    if (reduced.matches) {
      playing = false;
      turn = null;
      desiredTilt = targetYaw = 0;
      syncControls();
    }
    refresh();
  });
  document.addEventListener('visibilitychange', visibility);
  new IntersectionObserver(([record]) => {
    visible = record.isIntersecting;
    visibility();
  }).observe(root);
  new ResizeObserver(resize).observe(art);
  syncControls();
  resize();
  refresh();
})();
