/* Çeşnigir-Der · Tarihimiz ve Gezilecek Yerler sayfalarının İngilizce hâli.
   Yalnız ziyaretçi sayfanın başındaki "English" düğmesine dokununca iner (app.js: enYukle, dilSayfa); Türkçe okuyan bu dosyayı hiç indirmez.
   Türkçe sayfadaki (app.js: pageTarih, TARIH, biliyorKutu, GEZI, pageGezi) bilgilerin birebir çevirisidir: yeni bilgi eklenmez,
   kaynaklar ve "rivayet" işaretleri aynen korunur. Türkçe metin değişince buradaki karşılığı da güncellenmeli.
   Fotoğraflar, harita konumları (GEZI_KONUM) ve kaynak adresleri app.js'ten gelir. */
window.CD_EN = function (h) {
  var B = h.B, esc = h.esc, kSet = h.kSet, kSrc = h.kSrc, rows = h.rows, para = h.para, K = h.K;
  function src(list) { return h.srcHtml(list, 'Source'); }
  function credit(who, file) {
    return '<span class="kredi">Photo: <a href="https://commons.wikimedia.org/wiki/File:' + file + '" target="_blank" rel="noopener">' + who + '</a></span>';
  }
  function figure(file, alt, cap) {
    return '<figure class="fig"><img ' + kSet(B + 'images/' + file) + ' alt="' + alt + '" loading="lazy"><figcaption>' + cap + '</figcaption></figure>';
  }
  function u(k) { return k[1]; }   // kaynağın adresi (app.js K)

  /* Kaynak adları İngilizce; adresler Türkçe sayfayla aynı */
  var KE = {
    pehl: ['Pehlivanlı, Yedi Kıta 2012', u(K.pehl)],
    kosan: ['O. Zengin Koşan, “Antik Çağ’da Kızılırmak”, Gaziantep University Journal of Social Sciences 20(3), 2021, pp. 1036-1037', u(K.kosan)],
    gg: 'J. Garstang and O. R. Gurney, The Geography of the Hittite Empire, 1959',
    vikiKoy: ['Turkish Wikipedia, Köprüköy (Keskin)', u(K.vikiKoy)],
    kure: ['KÜRE Encyclopedia, Çeşnigir Köprüsü', u(K.kure)],
    kkTanitim: ['Kırıkkale Tourism and Promotion Portal', u(K.kkTanitim)],
    tekne: ['Türkiye Gazetesi', u(K.tekne)],
    acilis: ['İl Gazetesi', u(K.acilis)],
    ataAns: ['Atatürk Encyclopedia, Mustafa Kemal Pasha’s arrival in Ankara', u(K.ataAns)],
    atam: ['G. Çaykıran, Journal of the Atatürk Research Centre 108, 2023, p. 337', u(K.atam)],
    satan: ['Prof. Dr. A. Satan, “Millî Mücadelenin Kalpgâhı: Ankara’nın Millî Mücadele Merkezi Olma Süreci”, Turkish Academy of Sciences (TÜBA), pp. 115-117 (based on the memoirs of H. Gerede and M. M. Kansu)', u(K.satan)],
    ozkan: ['A. Ateş Özkan, “Anadolu ve Balkan Yapılarındaki Mimarlık Söylencelerinde İnsan Kurbanı Motifi”, Hacettepe University Journal of Turkish Studies 44, 2026, pp. 319-320', u(K.ozkan)],
    ozcelik: 'B. Özçelik, Kırıkkale Karakeçilileri’nin Halkbilimi Derlemeleri, 1995',
    ahiEvran: ['Kırşehir Ahi Evran University, Büklükale excavation', u(K.ahiEvran)],
    hdn23: ['Hürriyet Daily News, 30 June 2023', u(K.hdn23)],
    hdnIsk: ['Hürriyet Daily News, traces of the Alexander era at Büklükale', u(K.hdnIsk)],
    sabah23: ['Daily Sabah, 19 June 2023', u(K.sabah23)],
    matsu: ['K. Matsumura and M. Weeden, “Büklükale in the Hittite Period”', u(K.matsu)],
    tdv: ['A. Taneri, “Çaşnigîr”, TDV Encyclopedia of Islam 8, 1993', u(K.tdv)],
    nisanyan: ['Nişanyan Place Names, Köprüköy (Keskin)', u(K.nisanyan)],
    kardes: ['Memoirs of Mehmet Bektaş, as told by Adnan Yılmaz', u(K.kardes)]
  };

  function dilBand(crumb, h1, p) {
    return '<div class="page-band"><div class="container"><div class="crumb-satir"><div class="crumb"><a href="#/">Home</a> › ' + crumb + '</div>' + h.dilDugme('en') + '</div>' +
      '<h1>' + h1 + '</h1>' + (p ? '<p>' + p + '</p>' : '') + '</div></div>';
  }

  /* ---------------- Our History (Tarihimiz) ---------------- */
  var TARIH = [
    ['c. 3000 BC', 'The first settlement is founded on Büklükale hill, across from the bridge. People live at this crossing, the narrowest point of the river, until the Ottoman period.', [KE.ahiEvran, KE.sabah23]],
    ['Legend: 6th century BC', 'Herodotus writes that he believes King Croesus of Lydia crossed the Kızılırmak by bridges; but he gives no place name. It has been suggested that this crossing may have been over an older bridge on the site of today’s bridge (O’Grady, 2002); no document confirms this.', [KE.kosan, KE.gg]],
    ['13th century (estimate)', 'The construction date of the bridge is not known for certain; it is thought to have been built in the 13th century, in the Seljuk period, together with a nearby han (inn). According to Fügen İlter, it was built on the foundations of an older, pre-Islamic bridge. The han no longer stands.', [KE.pehl, KE.kure]],
    ['16th century', 'According to legend, the bridge is rebuilt by Mimar Sinan during the Egyptian campaign of Sultan Selim I (Yavuz). No document confirming this is known.', [KE.kure, KE.kkTanitim]],
    ['Ottoman period', 'About 50 derbendci (pass guards) are assigned to the bridge to protect the crossing. Over time, the population around the bridge grows.', [KE.pehl]],
    ['1777', 'Our village’s name appears in the earliest known record as “Çaşnigir Köprüsü” (the Çaşnigir Bridge).', [KE.nisanyan]],
    ['1791', 'When the derbend ağası (head of the pass guards) Hacı Mehmed Ağa dies, his son Süleyman is appointed in his place. But the influential Cabbarzâde family intervenes, and the post is given to them.', [KE.pehl]],
    ['1815', 'Records name the village “Çaşnigir Derbendi”. In the same year, a decree concerning the post of derbend ağası is sent to the governor (mutasarrıf) of Kırşehir.', [KE.pehl, KE.vikiKoy]],
    ['1818', 'The people of the three villages charged with guarding the pass complain that the governors are demanding taxes from which they are exempt.', [KE.pehl]],
    ['1822', 'Deli Battal, a derbend ağası who oppressed the people, is captured and punished by order of Sultan Mahmud II.', [KE.pehl]],
    ['1831', 'The pass’s tax exemption is abolished; the protection of the bridge is handed over to the superintendents (emin) of the Gümüşkân mine.', [KE.pehl]],
    ['1836', 'The preacher (hatib) of the village mosque dies and a new one is appointed. This record shows that the village had a mosque in those years.', [KE.pehl]],
    ['1840–1845', 'According to the tax (temettuat) registers, the village has 182 Muslim households (1845) and 7 non-Muslim households (1840) whose names show they were Rum (Ottoman Greeks). At five people per household, the population is around 945.', [KE.pehl]],
    ['1852', 'Letters are exchanged about repairing the dilapidated bridge; the work is ordered to be put out to open tender. In these letters, the bridge is described as the bridge built by Sultan Murad Han.', [KE.pehl]],
    ['1892', 'The French traveller Comte de Cholet, crossing the bridge, sees a stone lion statue on the left bank of the river. The statue is no longer there.', [KE.pehl, 'Cevdet Çulpan, Türk Taş Köprüleri']],
    ['26 December 1919', 'Mustafa Kemal Pasha and the Representative Committee (Heyet-i Temsiliye), travelling from Sivas to Ankara, set out from Kaman in the morning and stop in Köprüköy, a hundred kilometres from Ankara, where they drink coffee. After spending the night in the village of Beynam, they enter Ankara the next day.', [KE.satan, KE.atam], [['ataturk-karsilama-1919.jpg', 'Mustafa Kemal Pasha and the committee being welcomed, archive photograph'], ['ataturk-yol-haritasi.jpg', 'Map of the Sivas–Ankara journey; Köprüköy on 26 December']]],
    ['1936', 'The Austrian K. Ritter, who saw the bridge twice, writes that in its present form the structure cannot be counted among the pre-Ottoman bridges.', [KE.pehl]],
    ['29 February 1972', 'A municipality is founded in Köprüköy; the village becomes a township (belde).', [KE.vikiKoy]],
    ['Dam years', 'The bridge ends up inside the Kapulukaya Dam Lake; part of its piers is under water. A new bridge is built nearby, and the historic bridge is closed to vehicles.', [KE.pehl, KE.kure]],
    ['2009', 'Excavations at Büklükale begin, led by the Japanese archaeologist Kimiyoshi Matsumura. A fragment of a Hittite tablet found the following year is the westernmost Hittite tablet find known.', [KE.matsu, KE.ahiEvran]],
    ['2010', 'The bridge is restored (Highways 4th Regional Directorate); its paving is returned to its original form. Today the bridge is open to pedestrians.', [KE.pehl, KE.kure]],
    ['2013', 'When the population falls below 2,000, the municipality is closed and Köprüköy becomes a village again.', [KE.vikiKoy]],
    ['2019–2020', 'The Kırıkkale Governorship opens the Çeşnigir Canyon to tourism with viewing terraces, walking paths and boat tours.', [KE.kure, KE.tekne]],
    ['December 2025', 'The Köprüköy Çeşnigir Culture, Social Aid and Solidarity Association (Çeşnigir-Der) is founded.', ['Association records']],
    ['6 September 2026', 'The association’s headquarters opens with a ceremony in the Köprüköy town centre (Çarşı Merkezi).', [KE.acilis]]
  ];

  var OLCU = rows([['Length', '113.25 m (110 m according to Çulpan and official promotional sources)'], ['Width', '5.80 m without the parapets'], ['Main arch', '18.60 m span, 13.65 m high'],
    ['Arch spans', 'From the Ankara side: 3.75 · 4.00 · 4.13 · 6.28 · 18.60 · 5.90 m'], ['Relief openings', 'One east of the main arch, five to the west'],
    ['Hidden chambers', 'Three pointed-arch relieving chambers inside the structure'], ['Material', 'Cut stone']]) + src([KE.pehl, KE.ozkan]);

  // Parts in chronological order, same as app.js TB: [id, short name, date in menu, period under the heading]
  var TB = [['t-once', 'Before the Bridge', '3000 BC', '3000 BC – 6th century BC'], ['t-kopru', 'The Bridge', '13th c.', '13th century (estimate) and after'],
    ['t-koy', 'Our Village in Ottoman Times', '1777', 'Ottoman period: 1777 – early 1900s'], ['t-ataturk', 'Atatürk', '1919', '26 December 1919'],
    ['t-bugun', 'To Today', '1972', 'From 1972 to today'], ['t-tarihce', 'Timeline', 'Summary', 'All events, from oldest to newest']];
  function tBolum(i, alt, ic, sinif) {
    return '<section class="t-bolum' + (sinif ? ' ' + sinif : '') + '" id="' + TB[i][0] + '"><div class="t-okuma">' +
      '<p class="t-kicker">Part ' + (i + 1) + ' · ' + TB[i][1] + '</p><h2 class="t-baslik">' + alt + '</h2><p class="t-donem">' + TB[i][3] + '</p>' + ic + '</div></section>';
  }
  function tMenu() {
    return '<nav class="ic-bolum t-menu container" aria-label="Page sections">' + TB.map(function (t) {
      return '<a href="#' + t[0] + '" data-git="' + t[0] + '"><b>' + t[2] + '</b>' + t[1] + '</a>';
    }).join('') + '</nav>';
  }
  function tAlinti(soz, kim) { return '<blockquote class="t-alinti"><p>' + soz + '</p><cite>' + kim + '</cite></blockquote>'; }
  function tSonraki(i) {
    return i < TB.length ? '<p class="t-sonraki"><a href="#' + TB[i][0] + '" data-git="' + TB[i][0] + '">Next part: ' + TB[i][1] + ' ↓</a></p>' : '';
  }
  function biliyor() {
    return '<div class="container"><div class="box box-pad t-biliyor"><h3>Did you know?</h3><ul class="check-list">' +
      ['Our village’s old names: “Çaşnigir Köprüsü” in the records of 1777 and “Çaşnigir Derbendi” in 1815. Locals still often call it simply “Köprü” (the Bridge).',
        'The “çaşnigir” who gave our bridge its name was the court official who tasted the ruler’s food beforehand against poison.',
        'A fragment of a Hittite tablet found in 2010 at Büklükale, across from the bridge, is the westernmost Hittite tablet find known.',
        'According to legend, the bridge was rebuilt in the 16th century during the Egyptian campaign of Sultan Selim I (Yavuz); the work is said to be by Mimar Sinan.',
        'Deli Battal, head of the guards who protected the bridge, was punished in 1822 by order of Sultan Mahmud II for oppressing the people.',
        'In 1852, the repair of the bridge was estimated to cost 5,900 kuruş; the work was ordered to be put out to open tender.',
        'The French traveller Comte de Cholet, who crossed the bridge in 1892, writes that he saw a stone lion statue on the bank.'
      ].map(function (b) { return '<li>' + b + '</li>'; }).join('') + '</ul></div></div>';
  }

  function tarih() {
    var stats = [['13th century', 'estimated date of the bridge'], ['1777', 'earliest known record of our village’s name'], ['About 50', 'Ottoman pass guards'], ['113 m', 'length of the bridge']];
    var yazilar = h.data.duyurular.filter(function (p) { return h.isTarih(p) && (p.eski_id || p.id) !== '2026-11-22-ataturk-koyumuzden-gecti-26-aralik-1919'; });
    return '<div class="t-kapak"><img ' + kSet(B + 'images/kanyon-kopru.jpg') + ' alt="The historic Çeşnigir Bridge reflected in the green water of the Kızılırmak (Köprüköy, Keskin, Kırıkkale)." fetchpriority="high">' +
      '<div class="t-kapak-yazi"><div class="container"><div class="crumb-satir"><div class="crumb"><a href="#/">Home</a> › Our History</div>' + h.dilDugme('en') + '</div>' +
      '<h1>Our History</h1><p>A bridge that has stood for centuries at the narrowest point of the Kızılırmak, and the village that grew around it.</p></div></div>' +
      '<span class="t-kapak-kredi">' + credit(h.EG, 'Cesnigir_paradise3.jpg') + '</span></div>' +
      '<div class="container"><div class="stats t-stats">' + stats.map(function (s) { return '<div><b>' + s[0] + '</b><span>' + s[1] + '</span></div>'; }).join('') + '</div></div>' +
      tMenu() +

      /* 2. Before the Bridge */
      tBolum(0, 'Before the bridge: a 5,000-year-old crossing',
        '<p class="t-giris">Our bridge is old, but the crossing is even older. People have lived on the rocky hill across the river for five thousand years.</p>' +
        figure('buklukale.jpg', 'The rocky hill of the Büklükale archaeological site on the Kızılırmak; the Çeşnigir Bridge on the right.', 'Büklükale hill, with the Çeşnigir Bridge on the right. ' + credit(h.IS, 'B%C3%BCkl%C3%BCkale_01.jpg')) +
        para('<b>Büklükale</b>, across the river from the bridge, is an ancient city founded at the narrowest point of the river. According to the excavation team, people lived here from around 3000 BC until the Ottoman period; this narrow crossing was an important passage in every age. The team also recorded the remains of a Roman bridge nearby.') +
        para('Excavations have been under way since 2009, led by the Japanese archaeologist Kimiyoshi Matsumura. Traces of many periods, from the Hittites to the time of Alexander the Great, have come to light. The fragment of a Hittite cuneiform tablet found here in 2010 is the westernmost Hittite tablet find known.') +
        src([KE.ahiEvran, KE.hdn23, KE.hdnIsk, KE.sabah23]) +
        '<h3 class="t-ara">Did Croesus cross here?</h3>' +
        para('Herodotus writes that he believes King Croesus of Lydia crossed the Kızılırmak by bridges in the 6th century BC (the Greeks said instead that Thales diverted the river with a ditch); but Herodotus gives no place name. As the archaeologist Olcay Zengin Koşan reports, it has been suggested that this crossing may have been over an older bridge on the site of today’s bridge (O’Grady, 2002). This view is based on Garstang and Gurney having seen bridge stones from the Roman period and earlier beneath the bridge. Still, it is only a possibility; no document confirms it.') +
        src([KE.kosan, KE.gg]) +
        tSonraki(1)) +

      /* 1. The Bridge */
      tBolum(1, 'A bridge at the narrowest point of the Kızılırmak',
        '<p class="t-giris">The old road between Ankara and Kırşehir crossed the Kızılırmak where the rocks narrow the river. The stone bridge that has stood there for centuries also gave our village its name: the Çeşnigir Bridge.</p>' +
        '<div class="pair">' +
        figure('kopru-1972.jpg', 'The Çeşnigir Bridge in 1972: before the dam, the turquoise Kızılırmak flowing under its arches.', '<b>1972:</b> before the dam waters rose. ' + credit(h.VH, 'K%C3%B6pr%C3%BCk%C3%B6y_15_09_1972_historischen_%C3%87e%C5%9Fnigir-Br%C3%BCcke_%C3%BCber_den_K%C4%B1z%C4%B1l%C4%B1rmak.jpg')) +
        figure('kopru-bugun.jpg', 'The Çeşnigir Bridge today: half of its arches in the dam water.', '<b>Today:</b> the water reaches halfway up the arches. ' + credit(h.EG, 'Cesnigir_paradise3_(cropped).jpg')) + '</div>' +
        '<div class="pair">' +
          figure('kopru-eski-culpan.jpg', 'An old photograph of the Çeşnigir Bridge before the dam: the large pointed arch in the middle, the small openings beside it, a rocky hill behind and telegraph poles along the bridge (Köprüköy, Keskin, Kırıkkale).', '<b>Before the dam:</b> an old photograph; the year and the photographer are unknown. <span class="kredi">Photo: from C. Çulpan, <i>Türk Taş Köprüleri</i> (2002), as reproduced by <a href="https://dergipark.org.tr/tr/download/article-file/4744013" target="_blank" rel="noopener">A. Ateş Özkan, Türkiyat Araştırmaları Dergisi 44, 2026</a></span>') +
          '<figure class="fig"><img ' + kSet(B + 'images/yuklenen/2026-12-01-180004-kopru-ifea-1948.jpg') + ' alt="The Çeşnigir Bridge in 1948: villagers walking with their donkeys on the bridge, a rocky hill behind (Köprüköy, Keskin, Kırıkkale)." loading="lazy" style="aspect-ratio:auto"><figcaption><b>1948:</b> villagers crossing the bridge with their donkeys. <span class="kredi">Photo: <a href="https://archives.saltresearch.org/handle/123456789/8212" target="_blank" rel="noopener">Jane Laroche, IFEA collection, SALT Research, CC BY-NC-ND 4.0</a></span></figcaption></figure>' + '</div>' +
        para('The bridge is built of cut stone; it has neither an inscription nor decoration. It was built on a curve, following the line of the rocks, so that its piers would rest on solid rock. The river flows under the large pointed arch in the middle; water passes through the small side openings only in floods.') +
        '<div class="pair"><div class="box box-pad"><h3>The bridge in numbers</h3>' + OLCU + '</div>' +
        '<div class="box box-pad t-anlam"><h3>What does “Çeşnigir” mean?</h3>' +
        '<p>It comes from the Persian words <i>çâşnî</i> (flavour) and <i>gîr</i> (holder). At the Seljuk and Ottoman courts, the official who oversaw the ruler’s table and tasted the dishes beforehand against poisoning was called the <b>çaşnigir</b> (food taster). He was chosen from among the ruler’s most trusted men.</p>' +
        '<p>Why the bridge took this name is not known. Documents use both spellings, “Çaşnigir” and “Çeşnigir”.</p>' + src([KE.tdv, KE.pehl]) + '</div></div>' +
        '<h3 class="t-ara">Who built the bridge?</h3>' +
        para('As the bridge has no inscription, it is not known for certain who built it or when; the question is debated among historians. Official promotional sources describe it as a 13th-century Seljuk work. According to the art historian Fügen İlter, too, the bridge was built in the Seljuk period, together with a nearby han, on the foundations of an older, pre-Islamic bridge, and lost its original form when it was renovated in the Ottoman period.') +
        para('Another view holds that the bridge, as it stands today, is an Ottoman structure. The Austrian K. Ritter, who saw the bridge twice in 1936, writes that it cannot be counted among the pre-Ottoman bridges. A document found in the archives by the historian Prof. Dr. Hamit Pehlivanlı also supports this view:') +
        tAlinti('“The Çaşnigir Bridge, which His Majesty Sultan Murad Han ... had built”', 'Ottoman archive document, 27 July 1852 (translated)') +
        para('The document does not say which Sultan Murad. Pehlivanlı thinks that in those years the bridge may have carried an inscription that is now lost.') +
        src([KE.pehl, KE.kure]) +
        '<h3 class="t-ara" id="t-rivayet">Legends of the bridge</h3>' +
        para('Like every old bridge, ours has stories passed on by word of mouth. They are based not on documents but on tales handed down from generation to generation.') +
        '<div class="pair" style="margin-bottom:0"><div class="box box-pad"><h3>The Blood Stone (Kan Taşı)</h3>' +
        '<p>According to a legend collected among the Karakeçili, people tried eight times to build the bridge and failed every time. The master builder saw in a dream that the bridge would stand if two stones smeared with his children’s blood were set into it. These stones were placed in the great arch, and today they are pointed out as the “Kan Taşı” (Blood Stone).</p>' +
        '<p>At the end of the legend, the ruler, returning from a campaign, admires the bridge greatly. But when the master builder says “thanks to you”, the ruler is offended, saying that such works are made thanks to God; he does not cross the bridge and once again fords the river at a shallow spot.</p>' +
        src([KE.ozcelik, KE.ozkan]) + '</div>' +
        '<div class="box box-pad"><h3>Köprüköy in a folk song</h3>' +
        '<p>It is said that the event told in the folk song “Nettin Kızılırmak Allı Gelini” (“What have you done, Kızılırmak, to the bride in red”) took place in our village. According to the tale, as a wedding procession on its way to the village across the river was crossing the bridge, the bridge collapsed, and the bride and many in the procession were swept away by the river. Laments reproaching the Kızılırmak were then sung.</p>' +
        src(['Z. Umucu, Kırşehir İli Kızılırmak Havzası Ağıtları, Süleyman Demirel University, 2013 (cited by Turkish Wikipedia)', ['Timeturk, Türkülere ve hikâyelere konu olan Kızılırmak', 'https://www.timeturk.com/kultur/turkulere-hikayelere-konu-olan-kizilirmak/haber-1780026']]) + '</div></div>' +
        tSonraki(2)) +

      /* 3. Our Village */
      tBolum(2, 'A village born of a bridge',
        '<p class="t-giris">Köprüköy grew up around a security post. Guards were assigned to protect the bridge, and over time the population around it grew.</p>' +
        figure('koprukoy-gol.jpg', 'Köprüköy on the shore of the Kapulukaya Dam Lake: red-roofed houses on the rocky slope, the Çeşnigir Bridge on the left.', 'Köprüköy and the Çeşnigir Bridge from the lakeshore. ' + credit(h.IS, '%C3%87e%C5%9Fnigir_K%C3%B6pr%C3%BCs%C3%BC_02.jpg')) +
        para('In the days before the gendarmerie, the Ottoman state had the people of nearby villages guard the passes where bandits were common, and in return exempted them from certain taxes. This system was called <b>derbend</b>, and the person in charge the <b>derbend ağası</b>. The guards were responsible for the lives and property of travellers; if any harm came to them, the guards paid for it.') +
        para('About 50 derbendci were assigned to the Çeşnigir Bridge. Records name the village “Çaşnigir Köprüsü” in 1777 and “Çaşnigir Derbendi” in 1815. In the 1840s the village had 182 Muslim households and 7 non-Muslim households whose names show they were Rum (Ottoman Greeks). There was also a han and a mosque near the bridge; neither stands today.') +
        tAlinti('Deli Battal, the derbend ağası who oppressed the people, was captured and punished in 1822 by order of Sultan Mahmud II.', 'Ottoman archive documents') +
        para('Over time the system broke down; the archives record complaints about ağas who unlawfully demanded extra money from the people, and about governors demanding taxes from exempt villagers. In 1831 the pass’s exemption was abolished; after the Tanzimat reforms, road security passed first to the zaptiye (Ottoman police) and then to the gendarmerie. Of those days, only the bridge remains today.') +
        src([KE.pehl, KE.nisanyan, KE.vikiKoy]) +
        '<h3 class="t-ara" id="t-tas-yapi">The derelict stone building in the village</h3>' +
        para('In the middle of the village stands a derelict stone building of cut and rubble stone with arched windows. On its card in the state monument inventory it is named <b>“School Building”</b>; the same card gives its <b>original use as “Mosque”</b>.') +
        '<div class="pair">' +
        figure('tas-yapi-okul-ktb-1.jpg', 'The derelict stone building in Köprüköy: a rectangular building with cut-stone corners, rubble-stone walls, round-arched windows and a hipped roof (Keskin, Kırıkkale).', 'Two façades of the building. <span class="kredi">Photo: Ministry of Culture and Tourism; via <a href="https://tez.yok.gov.tr/UlusalTezMerkezi/" target="_blank" rel="noopener">Y. Saluk, İTÜ thesis (2014), Fig. B.44</a></span>') +
        figure('tas-yapi-okul-ktb-2.jpg', 'Close view of the arched windows and cut-stone corners of the derelict stone building in Köprüköy (Keskin, Kırıkkale).', 'Arched windows and cut-stone corners. <span class="kredi">Photo: Ministry of Culture and Tourism; via <a href="https://tez.yok.gov.tr/UlusalTezMerkezi/" target="_blank" rel="noopener">Y. Saluk, İTÜ thesis (2014), Fig. B.45</a></span>') + '</div>' +
        '<div class="pair"><div class="box box-pad"><h3>What the monument card says</h3>' +
        rows([['Name', 'School Building'], ['Date', 'Late 19th – early 20th century'], ['Architectural era', 'Late Ottoman'], ['Material', 'Cut stone and rubble stone, masonry with mortar'],
          ['Plan', 'Rectangle running north–south, hipped roof'], ['Windows and door', 'Round-arched windows on every side; a segmental-arched door in the middle of the north façade'],
          ['Original use', 'Mosque'], ['When the card was made', 'Empty'], ['Proposed use', 'Library'], ['Builder, inscription', 'Left blank on the card']]) + '</div>' +
        '<figure class="fig" style="margin:0"><img ' + kSet(B + 'images/tas-yapi-anit-fisi.jpg') + ' alt="The monument inventory card of the derelict stone building in Köprüköy: a typewritten form with a photo of the building, name School Building, original use Mosque (Keskin, Kırıkkale)." loading="lazy" style="aspect-ratio:auto"><figcaption>The building’s monument card. <span class="kredi">Document: monument card of the General Directorate of Antiquities and Museums, Ankara Conservation Council archive; via <a href="https://tez.yok.gov.tr/UlusalTezMerkezi/" target="_blank" rel="noopener">Y. Saluk, İTÜ thesis (2014), Fig. F.29</a></span> <a href="' + B + 'images/tas-yapi-anit-fisi.jpg" target="_blank" rel="noopener">Enlarge</a></figcaption></figure></div>' +
        para('The card gives the building’s original use as a mosque, but it does not say when or why it came to be used as a school. Who had it built is also unknown. The date the card was made cannot be read on the document.') +
        para('Citing the Ankara Conservation Council’s cultural inventory of Keskin, the thesis states that the building was placed under protection by council decision <b>no. 1543 of 4 December 1990</b>. We have not been able to see the text of the decision; this information rests on the thesis.') +
        src([['Y. Saluk, Kırıkkale-Keskin’deki Kültür Varlıklarının Belgelenmesi..., İTÜ master’s thesis, 2014, pp. 32-33, Figs. B.44-45 and F.29 (YÖK thesis no. 363623)', 'https://tez.yok.gov.tr/UlusalTezMerkezi/']]) +
        tSonraki(3)) +

      /* 4. Atatürk */
      tBolum(3, 'Atatürk passed through our village',
        '<p class="t-giris">Friday, 26 December 1919. Mustafa Kemal Pasha and the Representative Committee passed through our village in the last days of their journey to Ankara.</p>' +
        '<figure class="fig"><img ' + kSet(B + 'images/ataturk-yol-haritasi.jpg') + ' alt="Map: Mustafa Kemal Pasha’s journey of 18–27 December 1919 from Sivas to Ankara via Kayseri, Mucur, Hacıbektaş, Kırşehir, Kaman, Köprüköy and Beynam." loading="lazy" style="aspect-ratio:auto;object-fit:contain">' +
        '<figcaption>The journey from Sivas to Ankara, 18–27 December 1919. Locations are approximate; the map labels are in Turkish. <a href="' + B + 'images/ataturk-yol-haritasi.jpg" target="_blank" rel="noopener">Enlarge map</a></figcaption></figure>' +
        para('The committee set out from Sivas on 18 December and, travelling via Kayseri, Hacıbektaş and Kırşehir, reached Kaman on 25 December. In Kaman the committee was met by Rıza Bey of Keskin, head of the local national forces (Kuvâ-yı Milliye), with his horsemen. The Pasha was hosted by Ali Çavuş, one of the notables of Kaman. According to his nephew Mehmet Bektaş, when the Pasha asked where he could stay along the way, Ali Çavuş said:') +
        tAlinti('“You can stay in Hacı Ali Ağa’s guest room in the village of Köprü.”', 'Ali Çavuş in Kaman, December 1919') +
        para('Leaving Kaman at 10 in the morning on 26 December, the committee stopped in <b>Köprüköy</b>, exactly a hundred kilometres from Ankara, where coffee was served. The sources do not say where the river was crossed or name the bridge. The roads were muddy and the cars made slow progress; the committee spent the night in the village of Beynam, in the headman’s room, and entered Ankara on 27 December 1919.') +
        '<div class="pair">' +
        '<figure class="fig"><img ' + kSet(B + 'images/ataturk-karsilama-1919.jpg') + ' alt="Mustafa Kemal Pasha and the committee walking through a crowd in fur caps and coats, an old archive photograph." loading="lazy" style="aspect-ratio:auto"><figcaption>A welcome from the years of the National Struggle. Archive photograph.</figcaption></figure>' +
        '<figure class="fig"><img ' + kSet(B + 'images/ataturk-karsilama-tablo.jpg') + ' alt="A colourful painting of a crowd with drums and pipes welcoming the committee." loading="lazy" style="aspect-ratio:auto"><figcaption>A painting of the people welcoming the committee.</figcaption></figure></div>' +
        '<details class="box box-pad t-acilir"><summary>The journey day by day</summary>' +
        rows([['18 December', 'Departure from Sivas'], ['19–21 December', 'Kayseri'], ['21 December', 'Mucur'], ['22 December', 'Hacıbektaş'], ['23 December', 'Mucur again'], ['24 December', 'Kırşehir'], ['25 December', 'Kaman'],
          ['26 December', 'Departure from Kaman, stop in <b>Köprüköy</b>; night in the village of Beynam'], ['27 December', 'Ankara']]) + '</details>' +
        src([KE.satan, KE.atam, KE.kardes]) +
        tSonraki(4), 't-koyu') +

      /* 5. To today */
      tBolum(4, 'From township years to today',
        '<p class="t-giris">Köprüköy became a township in 1972; when the population fell below 2,000, it became a village again in 2013. Today the historic bridge is open to pedestrians, and the canyon has been opened to tourism.</p>' +
        src([KE.vikiKoy, KE.kure]) +
        '<div class="box box-pad t-koybilgi"><h3>Köprüköy today</h3>' +
        rows([['Location', 'Keskin, Kırıkkale; on the eastern shore of the Kapulukaya Dam Lake'], ['Distance', 'Keskin 25 km, Kırıkkale 37 km, Ankara about 113 km'], ['Altitude', '803 m'], ['Population', '662 (2025, TurkStat)'],
          ['Livelihood', 'Farming (wheat, barley, chickpeas, potatoes), livestock and fishing']]) + src([KE.vikiKoy, ['TurkStat ADNKS 2025', 'https://www.nufusune.com/35416-kirikkale-keskin-koprukoy-koy-nufusu'], KE.kure]) + '</div>' +
        '<div class="pair" style="margin-top:22px"><div class="box box-pad"><h3>Population over time</h3>' +
        rows([['1840s', 'about 945 (estimate from tax registers)'], ['1985', '3,020'], ['1990', '2,914'], ['2000', '3,836'], ['2010', '1,638'], ['2013', '1,023'], ['2020', '604'], ['2024', '720'], ['2025', '662']]) +
        '<p class="muted small" style="margin:10px 0 0">Source: tax (temettuat) registers for the 1840s (Pehlivanlı); <a href="https://tr.wikipedia.org/wiki/K%C3%B6pr%C3%BCk%C3%B6y,_Keskin" target="_blank" rel="noopener">Turkish Wikipedia, Köprüköy (Keskin)</a> for 1985–2010; <a href="https://www.nufusune.com/35416-kirikkale-keskin-koprukoy-koy-nufusu" target="_blank" rel="noopener">TurkStat Address-Based Population Registration System</a> from 2013 (results of 31 December 2025)</p></div>' +
        '<div class="box box-pad"><h3>Mayors in the township years</h3>' +
        rows([['1972', 'Hacı Erbek (first mayor)'], ['1973', 'Mehmet Güven'], ['1977', 'M. Dede Köprülü'], ['1984', 'Şerafettin Güven'], ['1989', 'Şerafettin Güven'], ['1994', 'Muzaffer Büken'], ['1999', 'Selahattin Güven'], ['2004', 'Oğuzhan Köprülü'], ['2009', 'Hasan Taşpınar']]) +
        '<p class="muted small" style="margin:10px 0 0">Source: Turkish Wikipedia, Köprüköy (Keskin); the first mayor from association information</p></div></div>' +
        tSonraki(5)) +

      '<div class="t-ara-kutu">' + biliyor() + '</div>' +

      /* 6. Timeline */
      tBolum(5, 'Timeline, year by year',
        (yazilar.length ? '<div class="box box-pad" style="margin-bottom:18px;background:#FBF5E8;border-color:#D9C49A"><h3>History articles (in Turkish)</h3><ul class="tarih-links" lang="tr">' +
          yazilar.map(function (p) { return '<li><a href="#/duyuru/' + esc(h.pid(p)) + '">' + esc(p.baslik) + '</a>' + (p.olay_tarihi ? '<span>' + esc(p.olay_tarihi) + '</span>' : '') + '</li>'; }).join('') +
          '</ul></div>' : '') +
        '<ul class="timeline">' + TARIH.map(function (t) {
          var foto = (t[3] || []).map(function (f) {
            return '<a class="t-foto" href="' + B + 'images/' + f[0] + '" target="_blank" rel="noopener"><img ' + kSrc(B + 'images/' + f[0]) + ' alt="' + esc(f[1]) + '" loading="lazy"><span>' + esc(f[1]) + '</span></a>';
          }).join('');
          return '<li><b>' + t[0] + '</b>' + t[1] + (foto ? '<span class="t-fotos">' + foto + '</span>' : '') + src(t[2]) + '</li>';
        }).join('') + '</ul>' +
        '<p class="muted small" style="margin-top:20px">Main source: Prof. Dr. Hamit Pehlivanlı, <a href="' + u(K.pehl) + '" target="_blank" rel="noopener">“Osmanlılarda Yol Emniyetinin Sağlanmasında Derbendlerin Yeri ve Çaşnigir Köprüsü Derbendi”</a> (Yedi Kıta, no. 52, December 2012; based on Ottoman archive documents and the work of Cevdet Çulpan and Fügen İlter). Other sources are given next to each item. This page is a translation of the Turkish original.</p>', 't-son');
  }

  /* ---------------- Places to Visit (Gezilecek Yerler) ---------------- */
  // GEZI ile aynı sırada: [ad, açıklama, fotoğraf açıklaması (alt)]
  var YER = [
    ['Çeşnigir Canyon Recreation Area', 'A canyon of about 500,000 square metres landscaped by the Kırıkkale Governorship in 2019–2020: the historic bridge, rest and picnic areas, and walking paths along the lake.', 'A walking path with wooden railings and rocks in the Çeşnigir Canyon recreation area; the Kızılırmak behind. Köprüköy, Keskin, Kırıkkale.'],
    ['Viewing Terraces', 'Two viewing terraces overlook the canyon; one has a glass floor. The best place to see the Kızılırmak and the fields on the opposite bank from above.', 'The glass-floored viewing terrace in the Çeşnigir Canyon seen from above: the green Kızılırmak, rocky slopes and fields below.'],
    ['Boat Tour in the Canyon', 'Boats leaving from a wooden pier take you through the rocky canyon of the Kızılırmak.', 'The wooden boat pier in the Çeşnigir Canyon and a tour boat waiting on the Kızılırmak.'],
    ['Walking and Cycling Path', 'A walking and cycling path of about 6.5 km runs along the canyon. A longer route starts at Büklükale, crosses the bridge and continues from Köprüköy to the foothills of Mount Behrek (Böğrek), the Tomb of Haydar Sultan and Deliler Kuyusu. Take water and snacks with you.', 'Stone steps leading down to the historic Çeşnigir Bridge and its arches, Köprüköy.'],
    ['Kapulukaya Dam Lake Shore', 'The lakeshore west of the village; carp and freshwater perch are caught here. The mist that fills the valley on foggy mornings is worth seeing.', 'Köprüköy from the shore of the Kapulukaya Dam Lake: houses on the slope, the Çeşnigir Bridge on the left.'],
    ['Büklükale Archaeological Site', 'A 5,000-year-old settlement on the opposite bank from the bridge. It has been excavated since 2009 under the Japanese archaeologist Kimiyoshi Matsumura; its best-known finds are a 7-metre-high city wall and a Hittite cuneiform tablet found in 2010.', 'The rocky hill of the Büklükale archaeological site on the Kızılırmak; the Çeşnigir Bridge on the right.'],
    ['Sulu Cave (Keskin)', 'A three-level, 285-metre cave in Keskin; inside it stays around 18 °C all year. In the nearby Ceritkale Canyon there is a nature walk of about 10 km.', 'Inside Sulu Cave in Keskin: a lit rock ceiling and a walkway with wooden railings.']
  ];
  var GH = { baslik: 'Places on the Map', ipucuFare: 'Hover over a point on the map to see its photo; click to go to the details of that place.',
    ipucuDokun: 'Tap a point on the map to open its photo; use “See details” to go to the details of that place.', bolge: 'Map of places to visit',
    yukleniyor: 'Loading map…', grup: 'Show on map', kopruCip: 'Çeşnigir Bridge', kopruAd: 'Historic Çeşnigir Bridge', kopruYazi: 'Read the history of the bridge',
    detay: 'See details', tikla: 'Click', dil: 'en', hata: 'The map could not be opened right now.', hataLink: 'Open in Google Maps', adlar: YER.map(function (y) { return y[0]; }) };

  function yerler() {
    return '<section class="section alt"><div class="container"><div class="sec-head"><h2>Sights</h2></div>' +
      '<figure class="fig" style="margin-bottom:24px"><img class="wide" ' + kSet(B + 'images/mesire.jpg') + ' alt="The Çeşnigir Canyon recreation area from above: a viewing terrace, walking paths and a boat pier on the Kızılırmak." loading="lazy"></figure>' +
      '<div class="cards">' + h.gezi.map(function (g, i) {
        var kredi = g[4] ? credit(g[3], g[4]) : (g[3] ? '<span class="kredi">Photo: ' + g[3] + '</span>' : '');
        return '<article class="box mk gezi-kart" id="yer-' + (i + 1) + '"><span class="gezi-no" aria-hidden="true">' + (i + 1) + '</span><img ' + kSrc(B + 'images/' + g[2]) + ' alt="' + esc(YER[i][2]) + '" loading="lazy">' +
          '<div class="box-pad"><h3>' + YER[i][0] + '</h3><p>' + YER[i][1] + '</p>' + kredi + '</div></article>';
      }).join('') + '</div>' +
      '<div class="pair" style="margin-top:28px">' +
      '<figure class="fig"><img ' + kSet(B + 'images/kanyon-kopru.jpg') + ' alt="The historic Çeşnigir Bridge reflected in the green water of the Kızılırmak (Köprüköy, Kırıkkale)." loading="lazy"><figcaption>The bridge seen from the bank. ' + credit(h.EG, 'Cesnigir_paradise3.jpg') + '</figcaption></figure>' +
      '<figure class="fig"><img ' + kSet(B + 'images/kanyon-teras.jpg') + ' alt="The Çeşnigir Canyon: the valley where the Kızılırmak runs between rocks, and a viewing terrace." loading="lazy"><figcaption>The canyon and a viewing terrace. ' + credit(h.EG, 'Cesnigir_paradise2.jpg') + '</figcaption></figure></div>' +
      '<p class="muted small" style="margin-top:20px">Sources: <a href="https://www.turkiyegazetesi.com.tr/gundem/bakan-kurumdan-tarihi-bolgede-tekne-turu-717166" target="_blank" rel="noopener">Türkiye Gazetesi</a> · <a href="https://www.discovercappadocia.com/hiking/cesnigir-bridge-koprukoy-hasandede/85" target="_blank" rel="noopener">Discover Cappadocia</a> · <a href="https://en.wikipedia.org/wiki/B%C3%BCkl%C3%BCkale" target="_blank" rel="noopener">Wikipedia, Büklükale</a> · <a href="https://cnnturk.com/yasam/galeri/dogal-agri-kesici-etkisini-duyan-buraya-kosuyor-turkiyenin-her-yerinden-ziyaretci-akini-var-hem-sifa-dagitiyor-hem-de-tarihi-sulu-magara-2182485" target="_blank" rel="noopener">CNN Türk</a></p>' +
      '</div></section>';
  }

  function gezi() {
    function sss(q, a) { return '<h3 style="margin:18px 0 6px">' + q + '</h3><p style="margin:0">' + a + '</p>'; }
    return dilBand('Places to Visit', 'Places to Visit in Köprüköy and the Çeşnigir Canyon', 'A historic bridge, a canyon and a lakeshore in the Keskin district of Kırıkkale, an easy day trip from Ankara.') +
      '<section class="section"><div class="container grid-main"><div>' +
      para('Köprüköy is a village on the eastern shore of the Kapulukaya Dam Lake on the Kızılırmak river. With the <b>Çeşnigir Bridge</b>, thought to date from the 13th century, the <b>Çeşnigir Canyon recreation area</b> around it, a glass-floored viewing terrace and boat tours, it is one of the places in Kırıkkale and around Ankara that can be seen in a single day.') +
      '<div class="sec-head" style="margin-top:26px"><h2>Things to Do</h2></div>' +
      '<ul class="check-list">' +
      '<li>See the historic Çeşnigir Bridge up close</li>' +
      '<li>Watch the Kızılırmak from the viewing terraces above the canyon (one has a glass floor)</li>' +
      '<li>Take a boat tour of the canyon from the wooden pier</li>' +
      '<li>Walk or cycle the path of about 6.5 km along the canyon</li>' +
      '<li>Have a picnic in the recreation area</li>' +
      '<li>Camp in nature</li>' +
      '<li>Go hiking on Mount Behrek (Böğrek) and the hills around it</li>' +
      '<li>Watch the sunrise and the sunset</li>' +
      '<li>Photograph the historic bridge, the light in the canyon and the reflections on the river, especially in spring and autumn</li>' +
      '<li>Have a local breakfast by the Kızılırmak and shop at the village market</li>' +
      '<li>Fish for carp and freshwater perch on the lakeshore</li>' +
      '<li>See the 5,000-year-old Büklükale site on the opposite bank and Sulu Cave in Keskin</li></ul>' +
      '</div><aside><div class="box box-pad"><h3>Where is it? How to get there</h3>' +
      rows([['Place', 'Köprüköy, Keskin / Kırıkkale'], ['From Ankara', 'about 113 km'], ['From Kırıkkale', '37 km'], ['From Keskin', '25 km'], ['Road', 'On the old Ankara–Kırşehir road']]) +
      '<p style="margin:14px 0 0"><a class="btn" href="' + h.MAP + '" target="_blank" rel="noopener">Open in map</a></p></div></aside></div></section>' +
      h.geziHaritaBolum() +
      yerler() +
      '<section class="section"><div class="container"><div class="sec-head"><h2>Frequently Asked Questions</h2></div><div class="box box-pad">' +
      sss('Where is the Çeşnigir Bridge?', 'It crosses the Kızılırmak at Köprüköy, in the Keskin district of Kırıkkale. It is 25 km from Keskin, 37 km from Kırıkkale and about 113 km from Ankara.').replace('margin:18px', 'margin:0') +
      sss('When was the Çeşnigir Bridge built?', 'The exact date is not known; it is thought to have been built in the 13th century, in the Seljuk period. For details, see <a href="#/tarihimiz">the history of the village and the bridge</a>.') +
      sss('Can I visit on a day trip from Ankara?', 'Yes. Köprüköy is about 113 km from Ankara; the bridge, the canyon, the viewing terrace and the boat tour can all be seen in one day.') +
      sss('When is the best time for photos?', 'At sunset you can see the bridge together with its reflection in the water. The mist that fills the valley on foggy mornings is also worth seeing.') +
      sss('What else is there to see nearby?', 'The Büklükale archaeological site on the opposite bank, Sulu Cave in Keskin and the nearby Ceritkale Canyon.') +
      '</div><div class="btn-row" style="margin-top:20px"><a class="btn btn-light" href="#/tarihimiz">History of the village and the bridge</a><a class="btn btn-light" href="#/fotograflar">Photos and videos</a></div></div></section>';
  }

  return { tarih: tarih, gezi: gezi, GH: GH };
};
