// Ashen Vow — PETA KISAH (storyline map).
//
// Pure data + helpers: no DOM, no storage, no gameplay mutation. The shell
// renders this list in the main menu so the whole story — from the first vow
// to the current arc — can be read without starting a run.
//
// Arc numerals follow the canonical campaign numbering used by the credit
// scenes (Arc I, II, III, IV, V, VI, VIII, IX, X) plus Arc XI for The
// Lanternwake. Arc IV (The Rift) and Arc V (The Ashfall Accord) are playable
// since v0.44.0 / v0.46.0; Arc VII is still an unused number reserved by
// MASTERPLAN.md. Side sagas carry no numeral on purpose.
//
// Each arc also carries a guardian roster. Guardians are real bosses from the
// campaign tables, tagged with a role (final / story / optional / mini /
// secret) and a procedural glyph, so the map can draw boss icons without any
// image assets.

export const STORY_CURRENT_ID = 'lastvow';

export const STORY_ARCS = [
  {
    id: 'hearthfall',
    kind: 'prolog',
    numeral: 'PROLOG',
    title: 'HEARTHFALL',
    subtitle: 'The Hollow Court — sumpah pertama di bawah Opus.',
    color: '#a89078',
    era: 'v0.8.0',
    scope: '6 zona · 60 ruang',
    chapters: 6,
    bosses: 12,
    summary:
      'Sebelum ada puncak, ada perapian. Hearthfall mencatat sumpah paling tua: sebuah istana yang menyala hanya selama ada yang mengingatnya. Enam zona, dua belas penjaga, dan satu The First Vow yang menolak dipadamkan.',
    beats: [
      'Perapian Agung di Hollow Court mendingin; enam rumah menyimpan abu penghuninya.',
      'Dua belas bos berjaga di zona-zona istana, dari mini-boss tiga fase sampai penjaga zona empat fase.',
      'Rumah, sepuluh penghuni, dan delapan perabot membangun kembali perapian di antara run.',
      'The First Vow jatuh; perapian menyala lagi, tetapi sumpahnya sudah berpindah tangan.',
    ],
    cast: ['The First Vow', 'Nara Ashwright', 'Elowen Hearthkeeper', 'Ione Glassblade'],
    note: 'Kronologi paling awal yang tercatat. Berdiri sendiri — tidak wajib ditamatkan sebelum Arc I.',
  },
  {
    id: 'arc1',
    kind: 'main',
    numeral: 'ARC I',
    title: 'THE ASHEN VOW',
    subtitle: 'Sumpah yang dibawa pulang dari puncak.',
    color: '#d07a35',
    era: 'v0.1.0',
    scope: '14 ruang · 0–13',
    chapters: 8,
    bosses: 6,
    summary:
      'Gerbang Abu terbuka di kerajaan yang sudah lama lupa siapa yang berkuasa. Para penjaga mengunci jalan menuju puncak, dan satu sumpah menuntut darah untuk setiap langkah. Ini awal mula semua arc: pedang, relik, dan mahkota bara.',
    beats: [
      'Sir Mordrake, The Fallen Warden, jatuh di Singgasana Bara; gerbang baratnya membuka Mycelial Hollow.',
      'Vhael sang Wyrm, The Hollow Choir, dan jalan tulang menuju Menara Lonceng.',
      'Mycelial Hollow: The Sporebound dan Root of the First Vow yang memberi satu flask permanen.',
      'The Oathbreaker gugur di Puncak Sumpah — abu pertama akhirnya punya nama.',
    ],
    cast: ['Sir Mordrake', 'Vhael', 'The Hollow Choir', 'The Sporebound', 'The Oathbreaker'],
    note: 'Enam bos: Warden, Wyrm, Choir, Sporebound, Root, dan Oathbreaker. Tiga di antaranya tiga fase.',
  },
  {
    id: 'echoes',
    kind: 'interlude',
    numeral: 'GEMA',
    title: 'ECHOES OF THE FORGOTTEN WORLD',
    subtitle: 'Seratus level, sepuluh bab, satu nama yang diingat.',
    color: '#8a86e8',
    era: 'v0.3.0',
    scope: '100 level · 10 bab',
    chapters: 10,
    bosses: 30,
    summary:
      'Setelah mahkota bara jatuh, dunia mengingat hal-hal yang seharusnya dilupakan. Sepuluh biome, seratus level, dan tiga puluh bos mengantar ke Yang Terlupakan — nama yang terlalu lama tidak diucapkan.',
    beats: [
      'Sepuluh bab, masing-masing tujuh level standar, satu level lingkungan, satu mini-boss, dan satu bos besar.',
      'Thornveil Haven tumbuh di antara run: sepuluh NPC tetap, delapan upgrade, dua belas quest.',
      'Enam event musiman dan 120 koleksi mencatat setiap sudut dunia yang sempat dilihat.',
      'Yang Terlupakan gugur; gema terakhir tidak lagi sendirian.',
    ],
    cast: ['Yang Terlupakan', 'Penghuni Thornveil Haven', 'Dua puluh mini-boss'],
    note: 'Saga sisi terbesar: 100 level dan 30 bos, terpisah dari penomoran arc utama.',
  },
  {
    id: 'faewood',
    kind: 'side',
    numeral: 'TAMAN PERI',
    title: 'FAEWOOD',
    subtitle: 'Sayap spektral, langit yang retak, dan raja iblis yang jatuh.',
    color: '#9edc9a',
    era: 'v0.10.0',
    scope: '12 ruang · 414–425',
    chapters: 10,
    bosses: 2,
    summary:
      'Di bawah akar raksasa, peri-peri kecil menjaga taman yang tumbuh dari sisa sumpah. Sepuluh tahap jamur berujung pada dua arena: Slime Magma yang mendidih, lalu Sylvara — naga spektral yang berubah wujud setiap fase.',
    beats: [
      'Sepuluh tahap berurutan dari Lubang Masuk sampai Altar Spora, ditemani Pipp, Nia, Moss, dan Wick.',
      'Gelora, Slime Magma, jatuh di arena magma dengan empat fase.',
      'Sylvara, Peri Naga Spektral, berubah menjadi seraph di fase tiga dan Vharos, Demon Lord, di fase empat.',
      'Kerajaan Opus bebas; epilog tiga puluh detik menutup kisah Taman Peri.',
    ],
    cast: ['Gelora, Slime Magma', 'Sylvara, Peri Naga Spektral', 'Vharos, Demon Lord'],
    note: 'Dua bos, empat fase masing-masing, dua form surgawi dan neraka.',
  },
  {
    id: 'fallen',
    kind: 'main',
    numeral: 'ARC II',
    title: 'THE FALLEN ONES',
    subtitle: 'Langit yang tidak pernah berhenti memanggil.',
    color: '#d8c890',
    era: 'v0.13.0',
    scope: '59 ruang · 426–484',
    chapters: 11,
    bosses: 15,
    summary:
      'Setelah Puncak Sumpah, langit membuka diri. Sebelas wilayah surgawi, lima belas bos, dan tiga akhiran menunggu: berpihak pada tuan rumah, membebaskan Yang Terjatuh, atau menyerap kekuatan Seraphiel sendiri.',
    beats: [
      'Radiance, Judgment Mark, dan Shadow Stance menggantikan ritme pedang biasa.',
      'Purity Shield menahan damage mentah; hanya serangan yang tepat yang menyentuh HP aslinya.',
      'Empat bos opsional — Weeping Cherub, Throne of Thorns, Auditor Vael, The Fallen Mirror — membuka Eclipse.',
      'Seraphiel, The Dawn That Breaks, jatuh dari singgasananya; tiga jalan menunggu.',
    ],
    cast: ['Seraphiel', 'The Choir of Seven', 'Ophanim Prime', 'Mother Sorrow'],
    note: 'Tiga akhiran: Dawn, Dusk, dan Eclipse. Eclipse butuh keempat bos opsional.',
  },
  {
    id: 'crusade',
    kind: 'main',
    numeral: 'ARC III',
    title: 'THE RADIANT CRUSADE',
    subtitle: 'Zirah kosong di Gerbang Penghakiman.',
    color: '#e8c46a',
    era: 'v0.14.0',
    scope: '20 ruang · 485–504',
    chapters: 5,
    bosses: 5,
    summary:
      'Perang salib bergerak di antara reruntuhan langit. Lima tingkat pengepungan, dua puluh satu musuh, dan Valor Chain yang menuntut agresi: setiap pukulan mengisi rantai, setiap luka mengosongkannya.',
    beats: [
      'Kemah Perang menjadi checkpoint; lima panji permanen dan tiga jalur upgrade Sigil.',
      'Marshal Aurion, The Ballista Choir, Lady Vesperine, dan Warden Ophelion jatuh satu per satu.',
      'Crusader Strike menghabiskan empat langkah rantai untuk menghancurkan zirah.',
      'The Giant Paladin Templar Knight gugur dalam tiga fase; celah di langit terbuka.',
    ],
    cast: ['Marshal Aurion', 'Lady Vesperine', 'Warden Ophelion', 'The Giant Paladin Templar Knight'],
    note: 'Kemenangannya membuka celah menuju Arc IV — The Rift — yang kini bisa dimainkan.',
  },
  {
    id: 'rift',
    kind: 'main',
    numeral: 'ARC IV',
    title: 'THE RIFT',
    subtitle: 'Dua kenyataan yang saling mengiris — The Devilish Scum.',
    color: '#c94a6a',
    era: 'v0.44.0',
    scope: '27 ruang · 874–900',
    chapters: 5,
    bosses: 6,
    summary:
      'Di bawah Perang Salib yang runtuh, Celah membelah lantai menjadi Fasa A dan Fasa B. Lima wilayah, delapan tipe musuh Celah, dua ruang rahasia, dan enam bos yang berakhir pada The Devilish Scum. Tekan [F] untuk Phase-Shift dan bangun Oath Resonance hingga peringkat ASHEN.',
    beats: [
      'Rift Mouth, Inverted Bastion, Sea of Glass Knives, Hollow Orchard of Echoes, dan The Seam.',
      'Mekanik Dual-Reality Fracture: pelat Fasa A/B bergantian tiap 8 detik atau lewat Phase-Shift [F].',
      'Oath Resonance (D → ASHEN) menaikkan kecepatan +12%, daya serang +30%, dan memecah Selubung Celah.',
      'Dua ruang rahasia (Fractured Reliquary & Unseamed Vault) terbuka melalui jembatan Fasa B.',
    ],
    cast: ['Herald of the Maw', 'Inverted Castellan', 'Shattered Glass Seraph', 'Orchard Echo Matriarch', 'Arbiter of the Seam', 'The Devilish Scum'],
    note: 'Menjatuhkan The Devilish Scum membuka Jahitan Akhir dan menutup Arc IV.',
  },
  {
    id: 'ashfall',
    kind: 'main',
    numeral: 'ARC V',
    title: 'THE ASHFALL ACCORD',
    subtitle: 'Perang diplomatik dua kubu — The Treaty-Breaker.',
    color: '#d97b4a',
    era: 'v0.46.0',
    scope: '20 ruang · 931–950',
    chapters: 4,
    bosses: 5,
    summary:
      'Di antara Perang Salib dan Yang Terjatuh, Perjanjian Gugur Abu memaksa pilihan faksi yang mengganti bos di Jembatan Perjanjian (Ser Varga vs Seraph Lune) sebelum berhadapan dengan The Treaty-Breaker dalam 5 fase.',
    beats: [
      'Ashen Border, Treaty Bridge, Cinder Embassy, dan Hall of Broken Oaths (ruang 931–950).',
      'Pilihan Faksi (Crusade Accord vs Fallen Compact) mengubah bonus tempur dan lawan di Wilayah II.',
      'The Treaty-Breaker memimpin 5 fase pertempuran terakhir menuju Sovereign Store.',
    ],
    cast: ['Accord Herald', 'Ser Varga', 'Seraph Lune', 'Ash Diplomat', 'The Treaty-Breaker'],
    note: 'Menutup Arc V membuka Sovereign Class puncak Chronos Monarch di Store.',
  },
  {
    id: 'astral',
    kind: 'main',
    numeral: 'ARC VI',
    title: 'THE ASTRAL DOMINION',
    subtitle: 'Tahta di antara bintang dan kehampaan.',
    color: '#9fc8ff',
    era: 'v0.17.0',
    scope: '20 ruang · 505–524',
    chapters: 5,
    bosses: 5,
    summary:
      'Di luar celah, dominion astral menjaga sisa hukum yang belum runtuh. Lima wilayah, dua puluh stage, dan satu aturan yang tidak berubah: setiap hall standar berisi tepat dua puluh musuh, empat archetype, satu elite.',
    beats: [
      'Starfall Passage, Nebula Gardens, The Astral Observatory, Voidbound Citadel, The Eternal Throne.',
      'Star-Eaten Sentinel, Nebula Harvester, Clockwork Oracle, dan Gravity Tyrant berjaga.',
      'The Architect of Eternity bertarung dalam empat fase di singgasana terakhir.',
      'Dominion berpindah tangan dan membuka jalan menuju The Unwritten Expanse.',
    ],
    cast: ['The Architect of Eternity', 'The Clockwork Oracle', 'The Gravity Tyrant'],
    note: 'Kemenangan di Astral atau The Rift membuka gerbang menuju The Unwritten Expanse.',
  },
  {
    id: 'unwritten',
    kind: 'main',
    numeral: 'UNWRITTEN',
    title: 'THE UNWRITTEN EXPANSE',
    subtitle: 'Tepi perkamen di luar halaman — The Blank Author.',
    color: '#e8d7ae',
    era: 'v0.45.0',
    scope: '30 ruang · 901–930',
    chapters: 3,
    bosses: 4,
    summary:
      'Di luar batas Astral dan Celah, tiga puluh lembar tak bertinta menyimpan juru tulis yang dilupakan. Pilih Oath Sigil yang bereaksi terhadap peringkat Resonance dan lepaskan Ink Severance [G] di peringkat B+.',
    beats: [
      'Blank Cartography, Margins of Memory, dan The Final Blank (ruang 901–930).',
      'Empat Oath Sigil (Blank Page, Scorched Ink, Quicksilver Nib, Author’s Vow) bersinergi dengan Oath Resonance.',
      'The Unwritten Scribe, Palimpsest Warden, Margin Archivist, hingga The Blank Author (4 fase).',
    ],
    cast: ['The Unwritten Scribe', 'Palimpsest Warden', 'Margin Archivist', 'The Blank Author'],
    note: 'Menjatuhkan The Blank Author menutup sayap Unwritten Expanse.',
  },
  {
    id: 'atlas',
    kind: 'side',
    numeral: 'ATLAS',
    title: 'THE SUNDERED ATLAS',
    subtitle: 'Delapan wilayah, satu halaman terakhir.',
    color: '#c8a2e8',
    era: 'v0.6.0',
    scope: '240 ruang · 114–353',
    chapters: 8,
    bosses: 16,
    summary:
      'Peta dunia itu sendiri pecah, dan setiap pecahannya menyimpan satu wilayah lengkap dengan penjaganya. Delapan zona, 240 ruang, dan empat akhiran menunggu di ujung Perpustakaan yang terbakar.',
    beats: [
      'Vael Gardens, Gilded Aviary, Starfall Observatory, Witherwood, Sandglass Wastes, Catacombs of the Faithless, Abyssal Deep, Clockwork Foundry.',
      'Delapan penjaga zona dan delapan guardian menjaga tiap pecahan atlas.',
      'Aureus, The Prime Engine, adalah mesin pertama yang menempa waktu menjadi roda gigi.',
      'Empat akhiran: The Mended Vow, The Blank Page, The New Cartographer, The Broken Compass.',
    ],
    cast: ['Aureus, The Prime Engine', 'Sylva Vael', 'Corvus, The Withering King', 'Nyx, The Leviathan Below'],
    note: 'Saga sisi terbesar setelah Echoes. Tidak memakai nomor arc dan tidak memblokir arc utama.',
  },
  {
    id: 'eclipse',
    kind: 'main',
    numeral: 'ARC VIII',
    title: 'ECLIPSE OF THE FORGOTTEN GODS',
    subtitle: 'Nama di balik segel, dan tangan yang menulis hukum.',
    color: '#c86ad8',
    era: 'v0.18.0',
    scope: '37 ruang + 100 lantai · 525–661',
    chapters: 6,
    bosses: 7,
    summary:
      'Enam biome, tiga puluh stage, dan satu Forgotten Pantheon. Gerhana bukan cuaca: ia sidang. Setiap stage standar tetap memuat dua puluh musuh, empat archetype, dan satu elite, sementara tujuh encounter menutup jalan menuju The First Author.',
    beats: [
      'Obsidian Kingdom, Celestial Graveyard, Shattered Clockwork, Hollow Divinity, Eternal Eclipse, Throne Beyond Creation.',
      'The Obsidian King, Gravekeeper of Eternity, First Chronomancer, Silent Divinity, Eclipse Monarch, Forgotten High God.',
      'Godfall Ascension membuka seratus lantai dan lima kelas baru; guild serta tiga raid berjalan di sisinya.',
      'The First Author — bos rahasia opsional — hanya terbuka lewat enam pecahan penjaga.',
    ],
    cast: ['The Forgotten High God', 'The First Author', 'The Obsidian King', 'The First Chronomancer'],
    note: 'Tujuh bos; The First Author opsional dan tidak memblokir kampanye.',
  },
  {
    id: 'veil',
    kind: 'main',
    numeral: 'ARC IX',
    title: 'THE VEIL OF THE FORGOTTEN',
    subtitle: 'Arsip yang menulis ulang dirinya sendiri.',
    color: '#7fa6c8',
    era: 'v0.24.0',
    scope: '30 stage · 6 bab',
    chapters: 6,
    bosses: 7,
    summary:
      'Tabir bukan dinding, melainkan halaman. Scary Mode membuka arsip yang mencatat setiap nama yang pernah dihapus, dan Sanity bukan nyawa: ia hanya menentukan seberapa jelas kau melihat halaman itu.',
    beats: [
      'Tiga puluh stage di enam bab, semuanya memakai kontrak dua puluh musuh: sembilan belas normal dan satu elite.',
      'Ghost Index mencatat delapan puluh entitas dalam dua belas klasifikasi, dari Revenant sampai Primordial.',
      'Investigasi, refuge, dan Mind & Spirit membangun ulang cara bertahan tanpa menambah damage.',
      'Arsitek Tabir gugur; halaman terakhir akhirnya ditulis.',
    ],
    cast: ['The Veil Architect', 'The Choir of Witnesses', 'Penghuni Ghost Index'],
    note: 'Arsip dan Sanity punya save sendiri; tidak menimpa progres kampanye utama.',
  },
  {
    id: 'eternal',
    kind: 'main',
    numeral: 'ARC X',
    title: 'THE ETERNAL NIGHT',
    subtitle: 'Malam pertama, dan nama yang tidak boleh dilupakan.',
    color: '#5f7bd3',
    era: 'v0.25.0',
    scope: '40 stage · 8 bab',
    chapters: 8,
    bosses: 9,
    summary:
      'Malam tidak turun; ia diputuskan. Delapan bab, empat puluh stage, dan sembilan bos menuntun ke The First Forgotten — nama yang menjadi alasan semua malam ini ada. The Unwritten Wing menambah satu bab penuh berisi anomali.',
    beats: [
      'Investigasi deterministik, Spectral Hunt, workshop, world events, dan ekspedisi ko-op lokal.',
      'Sembilan bos, dari The Clockless Mayor sampai The Night Sovereign.',
      'The Unwritten Wing menambah lima stage anomali dan The Unwritten sebagai penjaga baru.',
      'The First Forgotten bertarung dalam lima fase; fajar tidak lagi meminta izin.',
    ],
    cast: ['The First Forgotten', 'The Night Sovereign', 'The Unwritten', 'The Abyssal Bellkeeper'],
    note: 'Arc X punya save sendiri (ashen-vow-eternal-v1) dan membaca Ghost Index Arc IX secara langsung.',
  },
  {
    id: 'cistern',
    kind: 'side',
    numeral: 'BAB IX',
    title: 'TIDEWROUGHT CISTERN',
    subtitle: 'Air yang berhenti menghakimi.',
    color: '#5fd3c2',
    era: 'v0.35.0',
    scope: '7 ruang · 662–668',
    chapters: 4,
    bosses: 1,
    summary:
      'Di bawah Puncak Sumpah, sistem penampungan menampung setiap sumpah yang gagal. Empat hall, dua relung rahasia, dan satu bangsawan yang sudah tenggelam seratus tahun. Tidak ada yang naik dari sini tanpa membawa basah.',
    beats: [
      'Empat hall berurutan, masing-masing dengan kontrak dua puluh musuh dan satu elite.',
      'Dua relung rahasia di balik dinding: Sunken Alcove dan Low Cave Whisper.',
      'Vasska, The Tidebound Regent, memakai pasang sebagai senjata dalam tiga fase.',
      'Sistem katup dibuka; jalan menuju The Lanternwake mulai menyala.',
    ],
    cast: ['Vasska, The Tidebound Regent', 'Drowned Thrall', 'Tide Acolyte'],
    note: 'Butuh Arc I tuntas (The Oathbreaker) sebelum bisa dibuka.',
  },
  {
    id: 'arc11',
    kind: 'main',
    numeral: 'ARC XI',
    title: 'THE LANTERNWAKE',
    subtitle: 'Api sembilan sumbu, dan nama yang menjaga nyala.',
    color: '#ffb85c',
    era: 'v0.36.0',
    scope: '5 ruang · 669–673',
    chapters: 5,
    bosses: 1,
    summary:
      'Arc terakhir yang bisa dimainkan sekarang. Setelah katup Cistern dibuka, cahaya kecil bergerak di lorong yang seharusnya kosong. Empat hall penuh wick-moth, lantern-wisp, taper-hound, dan ash-bearer menuntun ke Orsella, The Wickbearer.',
    beats: [
      'Empat hall, dua puluh musuh per hall: sembilan belas normal dan satu elite wickbearer_acolyte.',
      'Setiap hall disusun deterministik, jadi tidak ada dua lorong yang sama persis.',
      'Orsella memakai mesin tide-regent: sapuan, kipas, gelombang tanah, dan summons wick_moth.',
      'Empat fase, 1.180 HP, dan satu syarat: Cistern harus sudah dibuka sebelum nyala ini muncul.',
    ],
    cast: ['Orsella, The Wickbearer', 'Wick Moth', 'Lantern Wisp', 'Taper Hound'],
    note: 'Transisi menuju BAB XI Frostglass Cathedral, Cinder Maw, Arc VII Meridian, dan Arc XII Last Vow.',
  },
  {
    id: 'frostglass',
    kind: 'side',
    numeral: 'BAB XI',
    title: 'FROSTGLASS CATHEDRAL',
    subtitle: 'Kaca retak dua pijakan, dan Warung Abu tersembunyi.',
    color: '#88d4ff',
    era: 'v0.50.0',
    scope: '6 ruang · 951–956',
    chapters: 6,
    bosses: 1,
    summary:
      'Katedral kaca membeku di lereng utara menyimpan pijakan kristal yang retak pada pijakan pertama dan pecah pada pijakan kedua, serta brankas Warung Abu untuk menitipkan 25% abu sebelum menghadapi Ysolde, the Glass Abbess.',
    beats: [
      'Empat serambi kaca rapuh menguji ketepatan lompatan dan menghadapi Prism Halberdier.',
      'Gudang Abu Biara membuka penitipan 25% abu (nonaktif pada mode Nightmare/Abyssal).',
      'Ysolde, the Glass Abbess bertarung tiga fase di puncak lantai kristal.',
    ],
    cast: ['Ysolde, the Glass Abbess', 'Prism Halberdier', 'Glass Choir Acolyte'],
    note: 'BAB XI (951–956) membuka penurunan ke Cinder Maw.',
  },
  {
    id: 'cindermaw',
    kind: 'side',
    numeral: 'BAB XII',
    title: 'CINDER MAW',
    subtitle: 'Pasang magma naik dan kaldera terakhir di bawah altar.',
    color: '#ff7038',
    era: 'v0.50.0',
    scope: '6 ruang · 957–962',
    chapters: 6,
    bosses: 1,
    summary:
      'Lubang magma di bawah katedral memaksa penjaga terus naik di atas platform basalt saat permukaan lahar menanjak sebelum berhadapan empat fase dengan Gharrow, Maw of Cinders.',
    beats: [
      'Empat jalur basalt di atas pasang lahar yang bergerak naik-turun.',
      'Basalt Cinder Stalker dan Slag Furnace Guard berjaga di batu pijakan tinggi.',
      'Gharrow, Maw of Cinders menyapu kaldera dengan empat fase erupsi.',
    ],
    cast: ['Gharrow, Maw of Cinders', 'Slag Furnace Guard', 'Basalt Cinder Stalker'],
    note: 'BAB XII (957–962) menjembatani perjalanan menuju Arc VII The Hollow Meridian.',
  },
  {
    id: 'meridian',
    kind: 'main',
    numeral: 'ARC VII',
    title: 'THE HOLLOW MERIDIAN',
    subtitle: 'Angka tujuh yang lama kosong, diisi gema masa depan.',
    color: '#6ce6d4',
    era: 'v0.50.0',
    scope: '20 ruang · 963–982',
    chapters: 5,
    bosses: 5,
    summary:
      'Meridian Kosong akhirnya menutup celah nomor ARC VII yang sebelumnya kosong di kronologi. Dua puluh ruang menembus bayangan masa depan Mordrake dan Vhael sebelum memuncak pada Meridian Oathbreaker.',
    beats: [
      'Melengkapi urutan ARC I–XII tanpa lagi angka arc yang kosong.',
      'Melawan lima penjaga kronologi: Clockmaid, Future Mordrake, Future Vhael, The Hollow Hour, dan Meridian Oathbreaker.',
      'Membuka gerbang menuju Arc XII: The Last Vow di puncak terakhir.',
    ],
    cast: ['Meridian Oathbreaker', 'Future Mordrake', 'Future Vhael', 'The Hollow Hour'],
    note: 'Arc VII kini aktif dan playable (963–982).',
  },
  {
    id: 'lastvow',
    kind: 'main',
    numeral: 'ARC XII',
    title: 'THE LAST VOW',
    subtitle: 'Sumpah terakhir sebelum mahkota bara benar-benar tenang.',
    color: '#ffe082',
    era: 'v0.50.0',
    scope: '12 ruang · 983–994',
    chapters: 3,
    bosses: 3,
    summary:
      'Akhir kampanye utama dari Gerbang Abu (0) hingga Takhta Sumpah Abadi (994). Tiga bos — Ash Regent, The Last Warden, dan The Unbroken Oath dalam enam fase — membuka True Ending dan Oath Ledger.',
    beats: [
      'Tiga babak beruntun: Tangga Peziarah, Benteng Penjaga Terakhir, dan Takhta Sumpah Abadi.',
      'The Unbroken Oath memadukan mekanik lintas Arc I–XI dalam enam fase berturut-turut.',
      'Kemenangan membuka True Ending dan meringkas perjalanan lengkap dalam Oath Ledger.',
    ],
    cast: ['The Unbroken Oath', 'The Last Warden', 'Ash Regent'],
    note: 'True Ending Arc XII aktif penuh hingga ruang 994.',
  },
];

// ── Guardian icons ─────────────────────────────────────────────────────────
// Every arc features a handful of its real bosses. `role` drives the legend:
//   final    — the arc's closing encounter (one per arc)
//   story    — required guardian on the critical path
//   optional — side boss that opens endings, relics or secrets
//   mini     — small keeper of a single room or key
//   secret   — hidden behind a special condition
// `source` marks bosses that live in their own mode save (veil / eternal)
// instead of the shared campaign boss table.

export const STORY_GUARDIAN_ROLES = {
  final: { label: 'BOSS AKHIR', tone: '#e06a4a', glyph: 'crown', hint: 'Penutup arc — mengunci akhiran cerita.' },
  story: { label: 'PENJAGA UTAMA', tone: '#e0a94a', glyph: 'shield', hint: 'Bos wajib yang membuka jalan ke bos berikutnya.' },
  optional: { label: 'OPSIONAL', tone: '#8fb8d8', glyph: 'star', hint: 'Tidak wajib; membuka akhiran, relik, atau hadiah.' },
  mini: { label: 'MINI-BOSS', tone: '#a09380', glyph: 'blade', hint: 'Penjaga kecil satu ruang atau satu kunci.' },
  secret: { label: 'RAHASIA', tone: '#b07ad8', glyph: 'void', hint: 'Tersembunyi di balik syarat khusus.' },
};

export const STORY_GLYPHS = {
  crown: { label: 'Mahkota', body: '<path d="M4 18h16"/><path d="M5 18l-1-9 5 4 3-7 3 7 5-4-1 9"/>' },
  wyrm: { label: 'Naga', body: '<path d="M3 17c4 0 5-3 8-3s4 3 7 3"/><path d="M7 10c2-4 7-4 9 0"/><path d="M17 5l2 2-2 2"/>' },
  choir: { label: 'Koor', body: '<path d="M6 18V9"/><path d="M11 18V5"/><path d="M16 18v-6"/><path d="M4 20h16"/>' },
  blade: { label: 'Bilah', body: '<path d="M6 18L18 6"/><path d="M14 4h6v6"/><path d="M4 20l4-4"/>' },
  shield: { label: 'Perisai', body: '<path d="M12 3l7 3v6c0 4-4 7-7 9-3-2-7-5-7-9V6z"/><path d="M12 8v6"/>' },
  eye: { label: 'Mata', body: '<path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="2.5"/>' },
  star: { label: 'Bintang', body: '<path d="M12 3l2.7 5.7 6.3.9-4.5 4.4 1 6.2-5.5-3-5.5 3 1-6.2L3 9.6l6.3-.9z"/>' },
  leaf: { label: 'Akar', body: '<path d="M20 4C10 4 4 9 4 16c0 2 1 3 3 3 7 0 13-6 13-15z"/><path d="M4 19c3-6 7-9 12-11"/>' },
  wave: { label: 'Pasang', body: '<path d="M2 8c3-3 5 3 8 0s5 3 8 0"/><path d="M2 14c3-3 5 3 8 0s5 3 8 0"/><path d="M2 20c3-3 5 3 8 0s5 3 8 0"/>' },
  gear: { label: 'Roda Gigi', body: '<circle cx="12" cy="12" r="3.4"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.2 5.2l2.1 2.1M16.7 16.7l2.1 2.1M18.8 5.2l-2.1 2.1M7.3 16.7l-2.1 2.1"/>' },
  mask: { label: 'Topeng', body: '<path d="M4 6c3-2 5 1 8 1s5-3 8-1v6c0 5-8 9-8 9s-8-4-8-9z"/><path d="M8 10h2M14 10h2M9 15c2 1 4 1 6 0"/>' },
  quill: { label: 'Pena', body: '<path d="M20 4c-6 1-11 5-13 10l-2 6 6-2c5-2 8-6 9-14z"/><path d="M7 17l4-4"/>' },
  mirror: { label: 'Cermin', body: '<path d="M12 3a6.5 6.5 0 0 1 6.5 6.5v3a6.5 6.5 0 0 1-13 0v-3A6.5 6.5 0 0 1 12 3z"/><path d="M12 3v15"/>' },
  bell: { label: 'Lonceng', body: '<path d="M12 3a5 5 0 0 0-5 5v4l-2 3h14l-2-3V8a5 5 0 0 0-5-5z"/><path d="M10 18a2 2 0 0 0 4 0"/>' },
  flame: { label: 'Bara', body: '<path d="M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-3 2-4 3-7 0 2 2 3 2 5 1-3 0-6 0-8z"/>' },
  void: { label: 'Kehampaan', body: '<circle cx="12" cy="12" r="9"/><path d="M12 7a5 5 0 1 0 5 5"/><path d="M12 10.5a1.5 1.5 0 1 0 1.5 1.5"/>' },
};

export const STORY_GUARDIANS = {
  hearthfall: [
    { name: 'The First Vow', title: 'The Oath Beneath Opus', role: 'final', glyph: 'crown', phases: 4 },
    { name: 'Mother Hearth', title: 'The Last Warmth', role: 'story', glyph: 'flame', phases: 4 },
    { name: 'The Nameless Sovereign', title: 'The Hollow Court', role: 'story', glyph: 'mask', phases: 4 },
    { name: 'The Orchard Saint', title: 'Gilded Rot', role: 'story', glyph: 'leaf', phases: 4 },
    { name: 'Cinder Steward', title: 'The Hearthless', role: 'mini', glyph: 'blade', phases: 3 },
  ],
  arc1: [
    { name: 'The Oathbreaker', title: 'Pemutus Sumpah', role: 'final', glyph: 'crown', phases: 3 },
    { name: 'Sir Mordrake', title: 'The Fallen Warden', role: 'story', glyph: 'shield', phases: 2 },
    { name: 'Vhael', title: 'The Ashen Wyrm', role: 'story', glyph: 'wyrm', phases: 2 },
    { name: 'The Hollow Choir', title: 'Koor Tanpa Suara', role: 'story', glyph: 'choir', phases: 2 },
    { name: 'The Sporebound', title: 'Ikatan Spora', role: 'story', glyph: 'leaf', phases: 3 },
    { name: 'Root of the First Vow', title: 'Akar Sumpah Pertama', role: 'optional', glyph: 'void', phases: 2 },
  ],
  echoes: [
    { name: 'Yang Terlupakan', title: 'The Forgotten One', role: 'final', glyph: 'void', phases: 3 },
    { name: 'Raja Ranting', title: 'The Branch King', role: 'story', glyph: 'leaf', phases: 2 },
    { name: 'Ratu Bening', title: 'The Glass Queen', role: 'story', glyph: 'mask', phases: 2 },
    { name: 'Dewa Waktu', title: 'The Time God', role: 'story', glyph: 'gear', phases: 2 },
    { name: 'Penjaga Tanduk', title: 'The Antler Warden', role: 'mini', glyph: 'shield', phases: 2 },
    { name: 'Cermin Sumpah', title: 'The Vow Mirror', role: 'mini', glyph: 'mirror', phases: 2 },
  ],
  faewood: [
    { name: 'Sylvara, Peri Naga Spektral', title: 'Dragon of Woven Light', role: 'final', glyph: 'wyrm', phases: 4 },
    { name: 'Gelora, Slime Magma', title: 'The Molten Crown', role: 'story', glyph: 'flame', phases: 4 },
  ],
  fallen: [
    { name: 'Seraphiel, the Dawn That Breaks', title: 'The Dawn That Breaks', role: 'final', glyph: 'star', phases: 3 },
    { name: 'The Choir of Seven', title: 'Seven Voices, One Verdict', role: 'story', glyph: 'choir', phases: 3 },
    { name: 'Ophanim Prime', title: 'The Interlocking Wheels', role: 'story', glyph: 'eye', phases: 3 },
    { name: 'The Fallen Mirror', title: 'A Nostalgia Fight', role: 'optional', glyph: 'mirror', phases: 3 },
    { name: 'Auditor Vael', title: 'The Bureaucrat of Sins', role: 'optional', glyph: 'quill', phases: 3 },
  ],
  crusade: [
    { name: 'The Giant Paladin Templar Knight', title: 'The Hollow Armor', role: 'final', glyph: 'crown', phases: 3 },
    { name: 'Marshal Aurion, Banner of Dawn', title: 'Banner of Dawn', role: 'story', glyph: 'flame', phases: 2 },
    { name: 'The Ballista Choir', title: 'Six Voices, Six Bolts', role: 'story', glyph: 'choir', phases: 2 },
    { name: 'Lady Vesperine, Blade of Mercy', title: 'Blade of Mercy', role: 'story', glyph: 'blade', phases: 3 },
    { name: 'Warden Ophelion, the Unbroken Wall', title: 'The Unbroken Wall', role: 'story', glyph: 'shield', phases: 3 },
  ],
  rift: [
    { name: 'The Devilish Scum', title: 'Penguasa Celah · Jahitan Terakhir', role: 'final', glyph: 'void', phases: 3 },
    { name: 'Herald of the Maw', title: 'Penjaga Mulut Celah', role: 'story', glyph: 'mask', phases: 2 },
    { name: 'Inverted Castellan', title: 'Panglima Benteng Terbalik', role: 'story', glyph: 'shield', phases: 2 },
    { name: 'Shattered Glass Seraph', title: 'Serafim Pecahan Kaca', role: 'story', glyph: 'mirror', phases: 2 },
    { name: 'Orchard Echo Matriarch', title: 'Ibu Gema Kebun Kristal', role: 'story', glyph: 'leaf', phases: 2 },
    { name: 'Arbiter of the Seam', title: 'Hakim Jahitan Pertama', role: 'story', glyph: 'blade', phases: 2 },
  ],
  ashfall: [
    { name: 'The Treaty-Breaker', title: 'Pemutus Perjanjian · Pemilik Sumpah Terakhir', role: 'final', glyph: 'quill', phases: 5 },
    { name: 'Accord Herald', title: 'Pembawa Perjanjian Pertama', role: 'story', glyph: 'bell', phases: 3 },
    { name: 'Ser Varga', title: 'Panglima Perang Salib · Faksi Lawan', role: 'optional', glyph: 'blade', phases: 3 },
    { name: 'Seraph Lune', title: 'Utusan Yang Terjatuh · Faksi Lawan', role: 'optional', glyph: 'star', phases: 3 },
    { name: 'Ash Diplomat', title: 'Penjaga Kedutaan Bara', role: 'story', glyph: 'mask', phases: 3 },
  ],
  astral: [
    { name: 'The Architect of Eternity', title: 'The Observer, The Fractured, The Dominion', role: 'final', glyph: 'eye', phases: 4 },
    { name: 'The Star-Eaten Sentinel', title: 'The Broken Constellation', role: 'story', glyph: 'star', phases: 2 },
    { name: 'The Nebula Harvester', title: 'Root of the Living Sky', role: 'story', glyph: 'void', phases: 3 },
    { name: 'The Clockwork Oracle', title: 'The Machine That Saw Tomorrow', role: 'story', glyph: 'gear', phases: 3 },
    { name: 'The Gravity Tyrant', title: 'The Weight of a Fallen Star', role: 'story', glyph: 'crown', phases: 3 },
  ],
  unwritten: [
    { name: 'The Blank Author', title: 'Pengarang Tanpa Nama · Lembar Terakhir', role: 'final', glyph: 'quill', phases: 4 },
    { name: 'The Unwritten Scribe', title: 'Juru Tulis Halaman Kosong', role: 'story', glyph: 'quill', phases: 3 },
    { name: 'Palimpsest Warden', title: 'Penjaga Tepi Ingatan', role: 'story', glyph: 'shield', phases: 3 },
    { name: 'Margin Archivist', title: 'Penjaga Catatan Tepi', role: 'story', glyph: 'eye', phases: 2 },
  ],
  atlas: [
    { name: 'Aureus', title: 'The Prime Engine', role: 'final', glyph: 'gear', phases: 3 },
    { name: 'Sylva Vael', title: 'The Verdant Matriarch', role: 'story', glyph: 'leaf', phases: 2 },
    { name: 'Caelum', title: 'The Gilded Regent', role: 'story', glyph: 'crown', phases: 3 },
    { name: 'Orrery of Nul', title: 'The Fallen Constellation', role: 'story', glyph: 'star', phases: 3 },
    { name: 'Corvus', title: 'The Withering King', role: 'story', glyph: 'void', phases: 2 },
    { name: 'Sahra', title: 'The Hourglass Tyrant', role: 'story', glyph: 'gear', phases: 3 },
    { name: 'Malachai', title: 'The Unfaithful Cardinal', role: 'story', glyph: 'mask', phases: 3 },
    { name: 'Nyx', title: 'The Leviathan Below', role: 'story', glyph: 'wave', phases: 3 },
  ],
  eclipse: [
    { name: 'The Forgotten High God', title: 'The Name Behind the Seal', role: 'final', glyph: 'crown', phases: 4 },
    { name: 'The Eclipse Monarch', title: 'The Crown of Two Skies', role: 'story', glyph: 'eye', phases: 4 },
    { name: 'The First Chronomancer', title: 'The Hand on the First Second', role: 'story', glyph: 'gear', phases: 4 },
    { name: 'The Silent Divinity', title: 'The Answer That Never Came', role: 'story', glyph: 'mask', phases: 3 },
    { name: 'The Obsidian King', title: 'The Crown Beneath the Eclipse', role: 'story', glyph: 'crown', phases: 3 },
    { name: 'The Gravekeeper of Eternity', title: 'The Hand That Buried Light', role: 'story', glyph: 'shield', phases: 3 },
    { name: 'The First Author', title: 'The Hand That Wrote the Laws', role: 'secret', glyph: 'quill', phases: 5 },
  ],
  veil: [
    { name: 'Arsitek Tabir', title: 'The Veil Architect', role: 'final', glyph: 'mask', phases: 5, source: 'veil' },
    { name: 'Penjaga Tabir', title: 'The Veil Guardian', role: 'story', glyph: 'shield', phases: 4, source: 'veil' },
    { name: 'Yang Tak Terkenang', title: 'The Unremembered', role: 'story', glyph: 'void', phases: 4, source: 'veil' },
    { name: 'Santo Tenggelam', title: 'The Drowned Saint', role: 'story', glyph: 'wave', phases: 4, source: 'veil' },
    { name: 'Janda Hitam', title: 'The Blackwood Widow', role: 'story', glyph: 'leaf', phases: 4, source: 'veil' },
    { name: 'Dokter Tanpa Wajah', title: 'The Silent Surgeon', role: 'story', glyph: 'blade', phases: 3, source: 'veil' },
    { name: 'Walikota Pucat', title: 'The Pale Mayor of Vesper Hollow', role: 'story', glyph: 'crown', phases: 3, source: 'veil' },
  ],
  eternal: [
    { name: 'The First Forgotten', title: 'Yang Pertama Dilupakan', role: 'final', glyph: 'crown', phases: 5, source: 'eternal' },
    { name: 'The Night Sovereign', title: 'Penguasa Malam Berulang', role: 'story', glyph: 'eye', phases: 4, source: 'eternal' },
    { name: 'The Unwritten', title: 'Halaman yang Belum Pernah Ditulis', role: 'story', glyph: 'quill', phases: 4, source: 'eternal' },
    { name: 'The Abyssal Bellkeeper', title: 'Penjaga Lonceng Dasar', role: 'story', glyph: 'bell', phases: 4, source: 'eternal' },
    { name: 'The Starless Keeper', title: 'Penjaga Langit Tanpa Bintang', role: 'story', glyph: 'star', phases: 5, source: 'eternal' },
    { name: 'The Architect of Rooms', title: 'Perancang Ruang Tanpa Ujung', role: 'story', glyph: 'gear', phases: 4, source: 'eternal' },
    { name: 'The Clockless Mayor', title: 'Walikota Tanpa Jarum', role: 'story', glyph: 'gear', phases: 3, source: 'eternal' },
  ],
  cistern: [
    { name: 'Vasska', title: 'The Tidebound Regent', role: 'final', glyph: 'wave', phases: 3 },
  ],
  arc11: [
    { name: 'Orsella', title: 'The Wickbearer', role: 'final', glyph: 'flame', phases: 4 },
  ],
  frostglass: [
    { name: 'Ysolde, the Glass Abbess', title: 'Kepala Biara Kaca Beku', role: 'final', glyph: 'mirror', phases: 3 },
  ],
  cindermaw: [
    { name: 'Gharrow, Maw of Cinders', title: 'Penelan Bara Abadi', role: 'final', glyph: 'flame', phases: 4 },
  ],
  meridian: [
    { name: 'Meridian Clockmaid', title: 'Penjaga Jarum Pertama', role: 'story', glyph: 'gear', phases: 3 },
    { name: 'Future Mordrake', title: 'Bayangan Warden Masa Depan', role: 'story', glyph: 'shield', phases: 3 },
    { name: 'Future Vhael', title: 'Naga Abu Abadi', role: 'story', glyph: 'wyrm', phases: 4 },
    { name: 'The Hollow Hour', title: 'Jam Tanpa Detak', role: 'story', glyph: 'bell', phases: 4 },
    { name: 'Meridian Oathbreaker', title: 'Penguasa Arc VII', role: 'final', glyph: 'crown', phases: 5 },
  ],
  lastvow: [
    { name: 'Ash Regent', title: 'Pemangku Abu Terakhir', role: 'story', glyph: 'blade', phases: 3 },
    { name: 'The Last Warden', title: 'Penjaga Takhta Terakhir', role: 'story', glyph: 'shield', phases: 4 },
    { name: 'The Unbroken Oath', title: 'Final Boss · Arc XII', role: 'final', glyph: 'crown', phases: 6 },
  ],
};

for (const arc of STORY_ARCS) {
  arc.guardians = STORY_GUARDIANS[arc.id] || [];
}

export const STORY_ARC_BY_ID = Object.fromEntries(STORY_ARCS.map((arc) => [arc.id, arc]));

export const STORY_KIND_LABELS = {
  prolog: 'PROLOG',
  main: 'ARC UTAMA',
  interlude: 'INTERLUDE',
  side: 'SAGA SISI',
  locked: 'CELAH TERKUNCI',
};

export function storyArcFor(id) {
  return STORY_ARC_BY_ID[id] || null;
}

export function sanitizeStoryArcId(id) {
  return STORY_ARC_BY_ID[id] ? id : STORY_ARCS[0].id;
}

export function storyArcIndex(id) {
  return STORY_ARCS.findIndex((arc) => arc.id === id);
}

export function adjacentStoryArc(id, delta) {
  const index = storyArcIndex(id);
  if (index < 0) return null;
  const next = index + delta;
  if (next < 0 || next >= STORY_ARCS.length) return null;
  return STORY_ARCS[next];
}

export function storyStatusLabel(arc) {
  if (!arc) return '';
  if (arc.kind === 'locked') return 'TERKUNCI';
  return arc.id === STORY_CURRENT_ID ? 'TERBARU' : 'RILIS';
}

export function storyKindLabel(arc) {
  if (!arc) return '';
  return STORY_KIND_LABELS[arc.kind] || 'ARC';
}

// ── Guardian helpers ───────────────────────────────────────────────────────

export function storyGlyph(id) {
  return STORY_GLYPHS[id] || STORY_GLYPHS.crown;
}

export function storyGlyphSvg(id, { color = 'currentColor', size = 22, className = 'storymap-glyph-svg' } = {}) {
  const glyph = storyGlyph(id);
  return `<svg class="${className}" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="${color}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${glyph.body}</svg>`;
}

export function storyGuardianRole(role) {
  return STORY_GUARDIAN_ROLES[role] || STORY_GUARDIAN_ROLES.story;
}

export function storyGuardians(arc) {
  return Array.isArray(arc?.guardians) ? arc.guardians : [];
}

export function storyFinalGuardian(arc) {
  return storyGuardians(arc).find((guardian) => guardian.role === 'final') || null;
}

export function storyArcGlyph(arc) {
  return storyFinalGuardian(arc)?.glyph || 'crown';
}

export function storyGuardianTally(arc) {
  const guardians = storyGuardians(arc);
  const tally = { total: guardians.length, final: 0, story: 0, optional: 0, mini: 0, secret: 0, phases: 0 };
  for (const guardian of guardians) {
    if (Object.hasOwn(tally, guardian.role)) tally[guardian.role] += 1;
    tally.phases = Math.max(tally.phases, Number(guardian.phases) || 0);
  }
  return tally;
}

export function storyLegend() {
  return Object.entries(STORY_GUARDIAN_ROLES).map(([id, role]) => ({
    id,
    label: role.label,
    tone: role.tone,
    glyph: role.glyph,
    hint: role.hint,
  }));
}

// The whole timeline as glyph nodes, for the route strip above the rail.
export function storyRoute() {
  return STORY_ARCS.map((arc) => ({
    id: arc.id,
    numeral: arc.numeral,
    title: arc.title,
    color: arc.color,
    kind: arc.kind,
    glyph: storyArcGlyph(arc),
    status: storyStatusLabel(arc),
    locked: arc.kind === 'locked',
  }));
}

// The guardian roster across every arc, for the PENJAGA index view.
export function storyRoster() {
  return STORY_ARCS.flatMap((arc) => storyGuardians(arc).map((guardian) => ({
    ...guardian,
    roleLabel: storyGuardianRole(guardian.role).label,
    arc: arc.id,
    arcNumeral: arc.numeral,
    arcTitle: arc.title,
  })));
}

// Search across arc copy, cast and guardian names. Pure and case-insensitive.
export function searchStoryArcs(query) {
  const needle = String(query || '').trim().toLowerCase();
  if (!needle) return [...STORY_ARCS];
  return STORY_ARCS.filter((arc) => {
    const haystack = [
      arc.numeral,
      arc.title,
      arc.subtitle,
      arc.summary,
      arc.note,
      ...(arc.cast || []),
      ...storyGuardians(arc).flatMap((guardian) => [guardian.name, guardian.title || '']),
    ].join(' ').toLowerCase();
    return haystack.includes(needle);
  });
}

export function storyMapSummary() {
  const shipped = STORY_ARCS.filter((arc) => arc.kind !== 'locked');
  const locked = STORY_ARCS.length - shipped.length;
  const main = STORY_ARCS.filter((arc) => arc.kind === 'main').length;
  return {
    total: STORY_ARCS.length,
    shipped: shipped.length,
    locked,
    main,
    bosses: STORY_ARCS.reduce((sum, arc) => sum + (arc.bosses || 0), 0),
    guardians: STORY_ARCS.reduce((sum, arc) => sum + storyGuardians(arc).length, 0),
    glyphs: Object.keys(STORY_GLYPHS).length,
    current: STORY_CURRENT_ID,
    currentArc: storyArcFor(STORY_CURRENT_ID),
    currentIndex: storyArcIndex(STORY_CURRENT_ID),
  };
}
