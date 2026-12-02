import { GeneratorInputConfig, SfiModulePackageV2 } from '../types/sfi';

export const SAMPLE_PLANT_FOOD_MODULE: SfiModulePackageV2 = {
  schema_version: '2.0-SFI-COMPLETE',
  metadata: {
    title: 'Makanan Tanaman',
    age_group: 'Usia 05–10',
    topics: [
      {
        topic_name: 'Pemikiran Komputasional',
        sub_skill: 'Algoritma',
        icon_key: 'ICON_CT',
      },
      {
        topic_name: 'Pemrograman dan Coding',
        sub_skill: 'Pemecahan Masalah',
        icon_key: 'ICON_CODE',
      },
    ],
    subject_area: 'Sains, Teknologi, Rekayasa, Matematika (STEM)',
    specific_subjects: ['Biologi'],
    total_duration_minutes: 120,
    theme_styling: {
      primary_topic_hex: '#5289A7',
      age_badge_hex: '#00A3E0',
      subject_badge_hex: '#00B5F1',
    },
  },
  cover_summary: {
    summary:
      'Peserta didik akan menerapkan pengetahuan mereka tentang proses fotosintesis dengan merancang naskah urutan langkah dan membuat cerita animasi interaktif menggunakan blok kode di Scratch.',
    key_concepts: ['Fotosintesis', 'Blok Kode (Code Blocks)', 'Algoritma Urutan', 'Pemecahan Masalah'],
    software_and_tools: ['Scratch (Web / Desktop)', 'Browser Modern', 'Kartu Urutan Cerita (Cetak)'],
    learning_objectives: [
      'Memahami dan menjelaskan proses fotosintesis serta bahan yang dibutuhkan tanaman untuk membuat makanan.',
      'Mengidentifikasi contoh algoritma sebagai urutan instruksi spesifik dalam kehidupan sehari-hari.',
      'Menyusun naskah cerita fotosintesis yang jelas, terurut, dan siap diterjemahkan ke dalam blok kode.',
      'Mengevaluasi dan memperbaiki urutan blok kode agar cerita animasi berjalan sesuai rencana.',
    ],
    learning_outcomes: [
      'Menulis algoritma langkah demi langkah untuk menjelaskan proses fotosintesis secara runtut.',
      'Membuat cerita animasi interaktif di Scratch yang memvisualisasikan sinar matahari, air, karbon dioksida, dan oksigen menggunakan blok kode.',
    ],
    real_world_applications:
      'Programmer, Animator Sains, Insinyur AI, Desainer Game Edukasi, dan Pengembang Simulasi Biologi.',
  },
  section_1_overview: [
    {
      phase: 'Perkenalan',
      duration_minutes: 25,
      slide_range: 'Slide 1 - 4',
      activity_highlights: [
        'Pengenalan pelajaran Makanan Tanaman dan tujuan pembuatan cerita animasi.',
        'Pengantar proses fotosintesis: air, cahaya matahari, karbon dioksida, dan klorofil.',
        'Menggunakan rutinitas kegiatan sehari-hari untuk menunjukkan bagaimana algoritma (instruksi) harus spesifik, jelas, dan berurutan agar dapat dijalankan komputer.',
      ],
      innovation_skills: ['Pemikiran Komputasional (Algoritma)'],
    },
    {
      phase: 'Pengembangan',
      duration_minutes: 80,
      slide_range: 'Slide 5 - 10',
      activity_highlights: [
        'Menyusun naskah pendek yang menjelaskan fotosintesis dan memecahnya menjadi urutan adegan (storyboard).',
        'Peserta didik menerapkan naskah algoritma untuk menyusun blok kode (Events, Looks, Motion, Control) di Scratch guna membangun dan menguji cerita animasi fotosintesis.',
      ],
      innovation_skills: ['Pemrograman dan Coding (Pemecahan Masalah)', 'Pemikiran Komputasional (Dekomposisi)'],
    },
    {
      phase: 'Kesimpulan',
      duration_minutes: 15,
      slide_range: 'Slide 11 - 12',
      activity_highlights: [
        'Peserta didik mempresentasikan hasil animasi dan merefleksikan bagaimana mereka memperbaiki kesalahan urutan (debugging).',
        'Peserta didik saling mengajukan pertanyaan apresiatif kepada teman sebaya mengenai proses fotosintesis.',
      ],
      innovation_skills: ['Keterampilan Sosial-Emosional', 'Komunikasi & Refleksi'],
    },
  ],
  section_2_preparation: {
    logistics_items: [
      'Laptop atau tablet dengan akses internet (1 perangkat per 1–2 peserta didik).',
      'Proyektor kelas dan layar untuk menampilkan Teacher Deck serta demo langsung Scratch.',
      'Lembar Kerja Peserta Didik (LKPD) "Makanan Tanaman" tercetak dan pensil warna untuk menggambar sketsa adegan.',
      'Berkas contoh starter dan panduan blok kode dari Working Files Bundle siap dibagikan.',
    ],
    installation_steps: [
      'Pastikan browser Chrome/Edge dapat mengakses https://scratch.mit.edu atau pasang aplikasi Scratch Desktop versi terbaru untuk mode luring.',
      'Uji coba proyek contoh "fotosintesis_algoritma_guide.md" dan pastikan sprite tanaman, matahari, serta tetesan air tampil dengan baik.',
      'Siapkan satu folder bersama di komputer kelas agar peserta didik dapat menyimpan berkas proyek (.sb3) dengan format nama masing-masing.',
    ],
    additional_notes:
      'Untuk peserta didik kelas 1–3 SD (usia 5–7 tahun), pendidik dapat menyiapkan proyek templat Scratch dengan sprite yang sudah terpasang sehingga fokus utama tetap pada penyusunan urutan blok kode.',
  },
  section_3_activity_guide: {
    introduction_summary:
      'Pendidik memantik rasa ingin tahu peserta didik tentang cara tanaman mendapatkan makanan tanpa bisa berjalan ke dapur, lalu menghubungkan proses alami fotosintesis dengan konsep algoritma melalui permainan instruksi sehari-hari.',
    development_summary:
      'Peserta didik merancang papan cerita 4 langkah tentang fotosintesis, lalu menerjemahkan setiap langkah menjadi urutan blok kode di Scratch (atau kartu algoritma luring pada Opsi 1) hingga animasi selesai dan teruji.',
    has_branching_options: true,
    option_1_label: 'Opsi 1 (Tanpa Perangkat / Unplugged): Kartu Cerita Algoritma Fotosintesis',
    option_2_label: 'Opsi 2 (Dengan Perangkat / Scratch): Animasi Blok Kode Interaktif',
    conclusion_summary:
      'Peserta didik berbagi cerita animasi dengan pasangan atau kelas, menceritakan satu tantangan kode yang berhasil dipecahkan, serta menutup sesi dengan refleksi pilar keterampilan Intel SFI.',
  },
  section_4_troubleshooting: [
    {
      item_number: 1,
      problem: 'Sprite matahari dan tanaman berbicara bersamaan sehingga dialog menumpuk di layar.',
      possible_cause: 'Kedua sprite menggunakan blok "when green flag clicked" tanpa jeda waktu atau pesan siaran (broadcast).',
      resolution:
        'Arahkan peserta didik menambahkan blok "wait 2 seconds" atau menggunakan blok "broadcast [langkah_2]" agar dialog bergantian secara teratur.',
    },
    {
      item_number: 2,
      problem: 'Peserta didik bingung menerjemahkan proses fotosintesis ke langkah cerita yang runtut.',
      possible_cause: 'Konsep ilmiah terlalu abstrak bila langsung diubah menjadi kode tanpa sketsa visual terlebih dahulu.',
      resolution:
        'Kembali ke Tugas 1 di LKPD: minta peserta didik menggambar 3 kotak sederhana (1. Akar minum air, 2. Daun menangkap cahaya, 3. Tanaman menghasilkan oksigen) sebelum menyentuh komputer.',
    },
    {
      item_number: 3,
      problem: 'Koneksi internet sekolah melambat saat seluruh kelas membuka Scratch daring bersamaan.',
      possible_cause: 'Batas lebar pita jaringan terlampaui oleh banyak sesi memuat aset media sekaligus.',
      resolution:
        'Gunakan aplikasi Scratch Desktop (luring) atau alihkan sebagian kelompok ke Opsi 1 (Kartu Algoritma Unplugged) secara bergantian.',
    },
  ],
  section_5_assessment_rubric: [
    {
      skill_focus: 'Pemahaman Konsep Sains (Fotosintesis)',
      learning_outcome: 'Menjelaskan bahan masukan dan hasil utama proses fotosintesis pada tanaman.',
      approaching_expectations:
        'Menyebutkan 1–2 komponen fotosintesis dengan bantuan pendidik namun urutan proses belum lengkap.',
      meets_expectations:
        'Menjelaskan dengan tepat peran air, cahaya matahari, dan karbon dioksida dalam menghasilkan makanan serta oksigen.',
      exceeds_expectations:
        'Menjelaskan seluruh tahapan fotosintesis dengan contoh kontekstual dan keterkaitannya bagi kehidupan manusia serta hewan.',
    },
    {
      skill_focus: 'Pemikiran Komputasional (Algoritma)',
      learning_outcome: 'Menyusun urutan instruksi yang spesifik, jelas, dan logis.',
      approaching_expectations:
        'Urutan langkah masih melompat atau terlalu umum sehingga membingungkan saat diikuti.',
      meets_expectations:
        'Menyusun algoritma 4 langkah secara berurutan, jelas, dan sesuai alur cerita fotosintesis.',
      exceeds_expectations:
        'Menyusun algoritma terperinci lengkap dengan kondisi pemicu (event) dan jeda waktu presisi antar karakter.',
    },
    {
      skill_focus: 'Pemrograman & Pemecahan Masalah (Debugging)',
      learning_outcome: 'Mengimplementasikan blok kode dan memperbaiki galat saat animasi dijalankan.',
      approaching_expectations:
        'Memerlukan bimbingan langsung untuk menyambungkan blok kode dan menemukan letak kesalahan urutan.',
      meets_expectations:
        'Mampu merakit blok Events, Looks, dan Control hingga animasi berjalan lancar serta memperbaiki kesalahan minor secara mandiri.',
      exceeds_expectations:
        'Menambahkan efek gerak/suara kreatif, menguji animasi bersama teman, dan menjelaskan cara memperbaiki bug secara runtut.',
    },
  ],
  teacher_deck_slides: [
    {
      slide_number: 1,
      phase: 'Cover',
      branch_track: 'ALL',
      layout_type: 'TITLE_COVER',
      slide_title: 'Makanan Tanaman',
      bullet_points: ['Biologi · 120 menit', 'Pemikiran Komputasional & Pemrograman'],
      visual_placeholder_description:
        'Foto daun hijau segar dengan cahaya alami untuk membangkitkan konteks biologi dan fotosintesis.',
      educator_script_actions: [
        'Sapa peserta didik dengan antusias dan tampilkan judul modul "Makanan Tanaman".',
        'Sampaikan bahwa hari ini mereka akan menjadi ilmuwan cilik sekaligus pembuat cerita animasi komputer.',
      ],
      guiding_questions: ['Pernahkah kalian bertanya bagaimana pohon besar bisa makan padahal ia tidak bisa berjalan?'],
      sfi_callout_type: 'NONE',
    },
    {
      slide_number: 2,
      phase: 'Perkenalan',
      branch_track: 'ALL',
      layout_type: 'CONCEPT_BULLETS',
      slide_title: 'Gambaran Umum',
      bullet_points: [
        'Pengantar proses fotosintesis pada tanaman.',
        'Bekerja sama untuk menulis naskah cerita langkah demi langkah.',
        'Mengubah naskah menjadi algoritma untuk membuat animasi tentang fotosintesis.',
      ],
      visual_placeholder_description: 'Tata letak bersih berlatar putih dengan tiga poin agenda utama sesi.',
      educator_script_actions: [
        'Bacakan tiga langkah besar petualangan belajar hari ini secara perlahan dan ramah anak.',
        'Pastikan peserta didik memahami bahwa semua orang akan mulai dari cerita sederhana sebelum menyentuh kode.',
      ],
      guiding_questions: ['Bagian mana dari agenda hari ini yang paling membuat kalian penasaran?'],
      sfi_callout_type: 'Keterampilan',
      sfi_callout_title: 'Pemikiran Komputasional',
      sfi_callout_text: 'Memecah proyek besar menjadi tiga tahapan kecil yang mudah diikuti.',
    },
    {
      slide_number: 3,
      phase: 'Perkenalan',
      branch_track: 'ALL',
      layout_type: 'SCENARIO_DISCUSSION',
      slide_title: 'Rahasia Dapur Daun: Fotosintesis',
      bullet_points: [
        'Akar menyerap air dari dalam tanah.',
        'Daun hijau menangkap sinar matahari dan udara (karbon dioksida).',
        'Di dalam daun, semua bahan dimasak menjadi gula (makanan tanaman) dan melepaskan oksigen segar!',
      ],
      on_screen_question: 'Jika tanaman adalah koki, apa saja 3 bahan utama di dapurnya?',
      visual_placeholder_description:
        'Ilustrasi diagram sederhana tanaman: panah biru air dari akar, panah kuning sinar matahari ke daun, panah keluar oksigen.',
      educator_script_actions: [
        'Gunakan analogi "Dapur Daun" agar peserta didik usia 5–10 mudah mengingat tiga bahan utama fotosintesis.',
        'Minta peserta didik mengangkat tangan dan menyebutkan satu bahan secara bergiliran.',
      ],
      guiding_questions: [
        'Apa yang terjadi pada tanaman jika kita menaruhnya di lemari gelap tanpa cahaya matahari?',
        'Mengapa udara di sekitar taman yang banyak pohon terasa lebih sejuk?',
      ],
      sfi_callout_type: 'NONE',
    },
    {
      slide_number: 4,
      phase: 'Perkenalan',
      branch_track: 'ALL',
      layout_type: 'CONCEPT_BULLETS',
      slide_title: 'Apa Itu Algoritma?',
      bullet_points: [
        'Algoritma adalah daftar instruksi langkah demi langkah yang jelas dan berurutan.',
        'Contoh sehari-hari: menggosok gigi atau menyiram bunga harus sesuai urutan.',
        'Komputer mengikuti instruksi persis seperti yang kita tulis — tidak boleh ada langkah yang tertukar!',
      ],
      on_screen_question: 'Bolehkah kita memakai sepatu dulu baru memakai kaus kaki?',
      visual_placeholder_description:
        'Ilustrasi 3 kotak bernomor urutan menyiram tanaman: 1. Isi penyiram air → 2. Dekati pot → 3. Siram tanah perlahan.',
      educator_script_actions: [
        'Lakukan permainan cepat "Robot Guru": minta siswa memberi perintah lisan untuk mengambil spidol, lalu ikuti perintah secara harfiah untuk menunjukkan pentingnya instruksi spesifik.',
        'Hubungkan permainan ini dengan Tugas 1 pada LKPD.',
      ],
      guiding_questions: ['Mengapa urutan langkah sangat penting saat kita memberi perintah kepada komputer?'],
      sfi_callout_type: 'Keterampilan',
      sfi_callout_title: 'Algoritma',
      sfi_callout_text: 'Menyusun instruksi spesifik dan berurutan agar mudah dijalankan manusia maupun komputer.',
    },
    {
      slide_number: 5,
      phase: 'Pengembangan',
      branch_track: 'ALL',
      layout_type: 'SECTION_DIVIDER',
      slide_title: 'Tahap Pengembangan: Dari Naskah ke Animasi',
      bullet_points: [
        'Merancang papan cerita 4 adegan fotosintesis di LKPD.',
        'Memilih jalur praktik: Kartu Algoritma atau Blok Kode Scratch.',
      ],
      visual_placeholder_description: 'Halaman pembatas bab berwarna biru-hijau SFI menuju sesi praktik inti.',
      educator_script_actions: [
        'Bagikan LKPD "Makanan Tanaman" dan pensil warna kepada setiap kelompok.',
        'Jelaskan bahwa selama 20 menit pertama mereka akan menggambar sketsa cerita sebelum menyusun blok kode.',
      ],
      guiding_questions: ['Karakter apa saja yang akan muncul di cerita fotosintesis kalian?'],
      sfi_callout_type: 'Mindset',
      sfi_callout_title: 'Berpikir Kreatif',
      sfi_callout_text: 'Menggabungkan sains biologi dengan seni bercerita visual.',
    },
    {
      slide_number: 6,
      phase: 'Pengembangan',
      branch_track: 'ALL',
      layout_type: 'STEP_BY_STEP_TUTORIAL',
      slide_title: 'Menulis Naskah Cerita 4 Langkah',
      bullet_points: [
        'Adegan 1: Matahari bersinar cerah menyapa tanaman hijau.',
        'Adegan 2: Akar menyerap tetesan air dari tanah menuju batang.',
        'Adegan 3: Daun menangkap cahaya matahari dan karbon dioksida.',
        'Adegan 4: Tanaman tumbuh segar dan melepaskan gelembung oksigen!',
      ],
      visual_placeholder_description: 'Empat panel storyboard bernomor 1–4 yang cocok dengan kotak sketsa di LKPD.',
      educator_script_actions: [
        'Bimbing peserta didik mengisi kotak sketsa gambar di LKPD Tugas 1 sesuai 4 adegan.',
        'Keliling kelas untuk memastikan setiap kelompok menuliskan dialog singkat untuk minimal 2 karakter.',
      ],
      guiding_questions: ['Apa yang akan dikatakan oleh si Matahari saat ia mulai bersinar?'],
      sfi_callout_type: 'NONE',
    },
    {
      slide_number: 7,
      phase: 'Pengembangan',
      branch_track: 'OPTION_1_NON_TECH',
      layout_type: 'STEP_BY_STEP_TUTORIAL',
      slide_title: 'Opsi 1 (Unplugged): Susun Kartu Algoritma',
      bullet_points: [
        'Gunting atau urutkan kartu instruksi: MULAI → SINAR → AIR → MASAK → OKSIGEN.',
        'Tukar susunan kartu dengan teman sebelah dan minta mereka memeragakan gerakan tanaman.',
        'Cek apakah ada kartu yang terbalik urutannya, lalu perbaiki bersama.',
      ],
      visual_placeholder_description: 'Deretan kartu panah berwarna-warni menyerupai blok kode fisik di atas meja kelas.',
      educator_script_actions: [
        'Gunakan slide ini bagi kelas yang tidak menggunakan perangkat komputer atau sebagai pemanasan kinestetik.',
        'Minta satu pasang peserta didik memeragakan hasil kartu algoritmanya di depan kelas.',
      ],
      guiding_questions: ['Apa yang terjadi saat kartu "Masak Makanan" diletakkan sebelum kartu "Sinar Matahari"?'],
      sfi_callout_type: 'Keterampilan',
      sfi_callout_title: 'Dekomposisi & Urutan',
      sfi_callout_text: 'Memverifikasi logika algoritma secara fisik sebelum diterapkan pada perangkat lunak.',
    },
    {
      slide_number: 8,
      phase: 'Pengembangan',
      branch_track: 'OPTION_2_TECH',
      layout_type: 'STEP_BY_STEP_TUTORIAL',
      slide_title: 'Opsi 2 (Scratch): Mengenal Blok Kode Dasar',
      bullet_points: [
        'Events (Kuning): "when green flag clicked" untuk memulai cerita.',
        'Looks (Ungu): "say [Halo! Aku butuh air...] for 2 seconds" untuk dialog.',
        'Motion (Biru): "glide 1 secs to x: 0 y: 20" untuk menggerakkan tetesan air.',
        'Control (Oranye): "wait 2 seconds" agar karakter berbicara bergantian.',
      ],
      visual_placeholder_description:
        'Tangkapan layar antarmuka Scratch menyoroti kategori Events, Looks, Motion, dan Control di sisi kiri.',
      educator_script_actions: [
        'Demonstrasikan langsung cara menarik dan menempelkan 4 blok utama di proyektor.',
        'Minta peserta didik memilih latar taman (Backdrop) dan menambahkan Sprite Tanaman serta Matahari.',
      ],
      guiding_questions: ['Warna blok apa yang kita gunakan agar karakter bisa berbicara di layar?'],
      sfi_callout_type: 'NONE',
    },
    {
      slide_number: 9,
      phase: 'Pengembangan',
      branch_track: 'OPTION_2_TECH',
      layout_type: 'CODE_WALKTHROUGH',
      slide_title: 'Merakit Algoritma Animasi di Scratch',
      bullet_points: [
        'Pasangkan blok pemicu bendera hijau pada Sprite Matahari dan Tanaman.',
        'Atur jeda waktu (wait) agar dialog Matahari selesai dulu sebelum Tanaman menjawab.',
        'Klik Bendera Hijau untuk menguji apakah cerita berjalan mulus!',
      ],
      formula_or_code_snippet: `// Sprite: Matahari\nwhen [green flag] clicked\nsay [Halo Daun! Ini energi cahaya untukmu!] for (2) secs\nbroadcast [cahaya_tiba]\n\n// Sprite: Tanaman\nwhen I receive [cahaya_tiba]\nsay [Terima kasih! Air + Cahaya + CO2 siap dimasak!] for (3) secs\nchange size by (15)\nsay [Hore! Aku menghasilkan makanan dan Oksigen!] for (2) secs`,
      visual_placeholder_description: 'Susunan blok kode Scratch untuk Sprite Matahari dan Sprite Tanaman menggunakan Broadcast.',
      educator_script_actions: [
        'Tampilkan potongan logika blok kode ini di layar sebagai panduan visual peserta didik.',
        'Ajak siswa mencoba menekan Bendera Hijau setelah menambahkan setiap 2 blok agar mudah mendeteksi galat.',
      ],
      guiding_questions: ['Mengapa kita memakai pesan "cahaya_tiba" agar Tanaman tahu kapan harus berbicara?'],
      sfi_callout_type: 'Keterampilan',
      sfi_callout_title: 'Pemecahan Masalah (Debugging)',
      sfi_callout_text: 'Menguji kode secara bertahap dan memperbaiki urutan ketika perilaku animasi meleset.',
    },
    {
      slide_number: 10,
      phase: 'Pengembangan',
      branch_track: 'ALL',
      layout_type: 'CHALLENGE_PROMPT',
      slide_title: 'Tantangan Detektif Bug & Efek Kreatif',
      bullet_points: [
        'Tambahkan satu hal baru: suara burung, awan hujan, atau efek tanaman tumbuh lebih besar!',
        'Uji animasimu kepada teman sebelah: apakah mereka paham proses fotosintesis dari ceritamu?',
        'Catat satu kesalahan (bug) yang kamu temukan dan cara memperbaikinya di LKPD.',
      ],
      on_screen_question: 'Efek ajaib apa yang bisa membuat animasi fotosintesismu makin seru?',
      visual_placeholder_description: 'Kartu tantangan kreatif dengan ikon kaca pembesar dan bintang perbaikan kode.',
      educator_script_actions: [
        'Beri waktu 15 menit bagi peserta didik menyelesaikan Challenge Lab pada LKPD.',
        'Dampingi kelompok yang masih kesulitan menyelaraskan waktu dialog.',
      ],
      guiding_questions: ['Bagaimana caramu mengetahui letak blok kode yang menyebabkan kesalahan?'],
      sfi_callout_type: 'Mindset',
      sfi_callout_title: 'Ketekunan (Perseverance)',
      sfi_callout_text: 'Kesalahan dalam kode adalah petunjuk berharga untuk membuat solusi lebih baik.',
    },
    {
      slide_number: 11,
      phase: 'Kesimpulan',
      branch_track: 'ALL',
      layout_type: 'SCENARIO_DISCUSSION',
      slide_title: 'Pameran Mini & Saling Bertanya',
      bullet_points: [
        'Putar animasi atau tunjukkan kartu algoritma kalian kepada kelompok lain.',
        'Beri 1 pujian spesifik dan 1 pertanyaan rasa ingin tahu kepada teman.',
        'Jawab pertanyaan refleksi singkat di bagian akhir LKPD.',
      ],
      on_screen_question: 'Apa hal baru paling menarik yang kamu pelajari tentang tanaman dan algoritma hari ini?',
      visual_placeholder_description: 'Suasana galeri kelas dengan ikon dialog dua arah antar peserta didik.',
      educator_script_actions: [
        'Pilih 2–3 kelompok sukarelawan untuk menampilkan cerita animasinya di layar utama.',
        'Dorong peserta didik menggunakan istilah "fotosintesis", "algoritma", dan "debugging" saat bercerita.',
      ],
      guiding_questions: ['Perubahan apa yang kamu lakukan pada proyekmu agar animasi berhasil berjalan?'],
      sfi_callout_type: 'NONE',
    },
    {
      slide_number: 12,
      phase: 'Closing',
      branch_track: 'ALL',
      layout_type: 'SFI_PILLAR_CLOSING',
      slide_title: 'Keterampilan Inovasi yang Telah Kamu Latih',
      bullet_points: [
        'Pemikiran Komputasional: Mengubah proses fotosintesis menjadi algoritma berurutan.',
        'Pemrograman & Coding: Membangun animasi interaktif dan memecahkan bug.',
        'Keterampilan Sosial-Emosional: Berkolaborasi dan menghargai karya teman sebaya.',
      ],
      visual_placeholder_description: 'Ringkasan pilar Intel® Skills for Innovation dan apresiasi peserta didik.',
      educator_script_actions: [
        'Apresiasi seluruh peserta didik atas kreativitas dan ketekunan mereka sepanjang 120 menit sesi.',
        'Ingatkan siswa menyimpan berkas proyek dan mengumpulkan LKPD untuk dokumentasi portofolio.',
      ],
      guiding_questions: ['Di pelajaran lain, cerita sains apa lagi yang ingin kalian buat menjadi animasi?'],
      sfi_callout_type: 'Keterampilan',
      sfi_callout_title: 'Intel® Skills for Innovation',
      sfi_callout_text: 'Memadukan pemahaman sains dengan kreativitas teknologi sejak usia dini.',
    },
  ],
  student_worksheet: {
    age_adaptation_level: 'Usia 05–10',
    estimated_minutes: 60,
    mission_story:
      'Halo Petualang Sains! Di Taman Ajaib Nusantara, si Pohon Mangga kecil ingin bercerita kepada teman-teman barunya bagaimana cara ia memasak makanannya sendiri setiap pagi. Yuk bantu Pohon Mangga menyusun cerita bergambar dan mengubahnya menjadi animasi komputer yang seru!',
    mission_goal:
      'Merancang cerita bergambar 4 langkah tentang fotosintesis dan menyusun urutan blok kode animasi yang rapi tanpa tumpang tindih.',
    tasks: [
      {
        task_number: 1,
        task_title: 'Gambar Papan Cerita Dapur Daun (Fotosintesis)',
        linked_slide_range: 'Slide 3 - 6',
        task_type: 'DRAWING_SKETCH_BOX',
        instructions:
          'Gambarlah 3 bahan utama yang dibutuhkan tanaman (Matahari, Air di Akar, dan Udara CO2) beserta gelembung Oksigen yang keluar dari daun di kotak sketsa di bawah ini!',
        questions: [
          {
            prompt: 'Tuliskan 3 bahan yang dibutuhkan tanaman untuk memasak makanannya:',
            age_hint: 'Petunjuk: Lihat gambar sinar dari langit, cairan di tanah, dan udara di sekitar daun!',
            answer_lines: 2,
          },
        ],
      },
      {
        task_number: 2,
        task_title: 'Susun Urutan Algoritma Ceritamu',
        linked_slide_range: 'Slide 4 - 9',
        task_type: 'GUIDED_QUESTIONS',
        instructions:
          'Sebelum menekan tombol di Scratch, tuliskan urutan dialog singkat agar karaktermu tidak berbicara bersamaan.',
        questions: [
          {
            prompt: 'Langkah 1 — Apa yang dikatakan Matahari saat Bendera Hijau diklik?',
            age_hint: 'Petunjuk: Contohnya "Halo Daun! Ini sinar hangat untukmu!"',
            answer_lines: 2,
          },
          {
            prompt: 'Langkah 2 — Apa jawaban Tanaman setelah menerima cahaya dan air?',
            age_hint: 'Petunjuk: Ceritakan makanan apa yang dimasak daun dan udara segar apa yang keluar.',
            answer_lines: 2,
          },
        ],
      },
      {
        task_number: 3,
        task_title: 'Sketsa Efek Ajaib Animasi Scratch',
        linked_slide_range: 'Slide 8 - 10',
        task_type: 'DRAWING_SKETCH_BOX',
        instructions:
          'Gambarlah satu tambahan seru yang akan kamu buat di animasi Scratch (misalnya awan hujan turun, tanaman membesar, atau burung berkicau).',
        questions: [
          {
            prompt: 'Blok kode warna apa saja yang kamu pakai untuk membuat animasi ini?',
            age_hint: 'Petunjuk: Kuning (Events), Ungu (Looks), Biru (Motion), atau Oranye (Control).',
            answer_lines: 2,
          },
        ],
      },
    ],
    challenge_lab: {
      problem_statement:
        'Oh tidak! Saat animasi diputar, Matahari dan Tanaman berbicara pada detik yang sama sehingga teks mereka bertabrakan. Bagaimana cara kamu memperbaikinya?',
      constraints: [
        'Semua 3 bahan fotosintesis harus disebutkan di dalam cerita.',
        'Setiap karakter harus berbicara secara bergantian dengan jelas.',
        'Animasi harus memiliki awal (Bendera Hijau) dan akhir yang jelas.',
      ],
      design_prompts: [
        'Gunakan blok "wait (2) seconds" atau pesan "broadcast" agar dialog rapi.',
        'Mintalah 1 teman menonton animasimu lalu tanyakan apakah ceritanya mudah dimengerti.',
      ],
    },
    reflection: {
      reflection_questions: [
        'Bagian mana dari cerita animasimu yang paling kamu sukai? Mengapa?',
        'Kesalahan kecil (bug) apa yang sempat terjadi, dan bagaimana caramu memperbaikinya?',
      ],
      skill_checklist: [
        'Aku bisa menyebutkan 3 bahan utama fotosintesis (air, cahaya matahari, karbon dioksida).',
        'Aku bisa menyusun langkah cerita secara berurutan (algoritma).',
        'Aku berhasil merakit blok kode di Scratch atau menyusun kartu algoritma.',
        'Aku berani mencoba memperbaiki kode saat animasi belum sesuai rencana.',
      ],
    },
  },
  working_files_bundle: [
    {
      filename: 'panduan_blok_scratch_fotosintesis.md',
      file_type: 'MARKDOWN_GUIDE',
      description: 'Panduan langkah demi langkah perakitan blok kode Scratch untuk modul Makanan Tanaman (Usia 05–10).',
      content: `# Panduan Praktik Scratch: Makanan Tanaman (Fotosintesis)

## 1. Persiapan Latar & Karakter (Sprites)
1. Buka **Scratch** (https://scratch.mit.edu) lalu klik **Create**.
2. Pilih **Backdrop**: \`Garden-rock\` atau \`Blue Sky\`.
3. Tambahkan 3 Sprite:
   - **Sun** (Matahari) di pojok kanan atas.
   - **Plant / Tree** (Tanaman) di bagian tengah bawah.
   - **Water Drop** (Tetesan Air — dapat digambar cepat di Paint Editor).

## 2. Susunan Blok Kode (Algoritma Berurutan)

### Sprite 1: Sun (Matahari)
\`\`\`text
when [green flag] clicked
say [Selamat pagi Tanaman! Ini sinar matahari untukmu!] for (2.5) seconds
broadcast [mulai_air]
\`\`\`

### Sprite 2: Water Drop (Tetesan Air)
\`\`\`text
when I receive [mulai_air]
show
go to x: (-40) y: (-140)
glide (1.5) secs to x: (0) y: (-40)
hide
broadcast [masak_daun]
\`\`\`

### Sprite 3: Plant (Tanaman)
\`\`\`text
when [green flag] clicked
set size to (80) %

when I receive [masak_daun]
say [Air + Cahaya + Karbon Dioksida siap dimasak di daun!] for (3) seconds
change size by (20)
say [Fotosintesis selesai! Ini oksigen segar untuk bumi!] for (3) seconds
\`\`\`

## 3. Uji Coba & Debugging
- Klik ikon **Bendera Hijau** di pojok kanan atas panggung.
- Jika dialog terlalu cepat dibaca, ubah angka \`2.5\` menjadi \`3.5\` detik.
`,
    },
    {
      filename: 'simulasi_fotosintesis_sederhana.py',
      file_type: 'PYTHON_SCRIPT',
      description: 'Skrip simulasi interaktif berbasis teks untuk demonstrasi pendidik di kelas tentang syarat terjadinya fotosintesis.',
      content: `"""
Simulasi Sederhana Proses Fotosintesis - Intel SFI (Makanan Tanaman)
Digunakan pendidik untuk mendemonstrasikan algoritma syarat & urutan.
"""

def jalankan_fotosintesis(ada_cahaya: bool, ada_air: bool, ada_co2: bool) -> str:
    print("=== MEMULAI ALGORITMA DAPUR DAUN ===")
    if not ada_cahaya:
        return "Proses berhenti: Tanaman membutuhkan cahaya matahari."
    if not ada_air:
        return "Proses berhenti: Akar belum mendapatkan air dari tanah."
    if not ada_co2:
        return "Proses berhenti: Daun memerlukan gas karbon dioksida dari udara."

    print("1. Akar menyerap air menuju daun...")
    print("2. Klorofil menangkap energi cahaya matahari...")
    print("3. Daun mengolah air + CO2 menjadi Glukosa (Makanan) + Oksigen!")
    return "BERHASIL: Tanaman tumbuh sehat dan melepaskan oksigen segar."


if __name__ == "__main__":
    skenario = [
        ("Pagi Cerah di Taman", True, True, True),
        ("Di Dalam Lemari Gelap", False, True, True),
        ("Pot Kering Lupa Disiram", True, False, True),
    ]
    for nama, cahaya, air, co2 in skenario:
        print(f"\\n--- Skenario: {nama} ---")
        hasil = jalankan_fotosintesis(cahaya, air, co2)
        print("Hasil:", hasil)
`,
    },
    {
      filename: 'dataset_pengamatan_tanaman.csv',
      file_type: 'CSV_DATASET',
      description: 'Dataset contoh pengamatan pertumbuhan bibit kacang hijau dalam 4 kondisi cahaya & air selama 7 hari.',
      content: `hari_ke,tanaman_cerah_disiram_cm,tanaman_gelap_disiram_cm,tanaman_cerah_kering_cm,catatan_pengamatan
1,1.2,1.1,1.0,Semua bibit mulai berkecambah
2,2.4,2.0,1.2,Daun pertama mulai hijau pada pot cerah
3,3.9,2.8,1.3,Pot gelap batang pucat memanjang
4,5.5,3.4,1.3,Pot kering mulai layu
5,7.2,3.9,1.2,Daun pot cerah lebar dan hijau tua
6,9.0,4.1,1.1,Pot gelap daun kekuningan
7,11.1,4.2,1.0,Fotosintesis optimal hanya pada pot cerah dan disiram`,
    },
  ],
};

export interface RawMaterialPreset {
  id: string;
  label: string;
  badge: string;
  config: Omit<GeneratorInputConfig, 'pdfBase64' | 'pdfMimeType' | 'uploadedFileName'>;
}

export const RAW_MATERIAL_PRESETS: RawMaterialPreset[] = [
  {
    id: 'preset-plant-food',
    label: 'Makanan Tanaman (Biologi SD)',
    badge: 'Usia 05–10',
    config: {
      ageGroup: 'Usia 05–10',
      topics: [
        { topic_name: 'Pemikiran Komputasional', sub_skill: 'Algoritma' },
        { topic_name: 'Pemrograman dan Coding', sub_skill: 'Pemecahan Masalah' },
      ],
      subjectArea: 'Sains, Teknologi, Rekayasa, Matematika (STEM)',
      specificSubjects: 'Biologi',
      totalDurationMinutes: 120,
      rawText: `RPP IPAS Kelas 4 SD — Topik: Fotosintesis (Makanan Tanaman)
Durasi: 120 menit (2 pertemuan / blok proyek)
Tujuan Materi:
Siswa memahami bagaimana tumbuhan hijau membuat makanannya sendiri melalui proses fotosintesis menggunakan cahaya matahari, air dari akar, klorofil di daun, dan karbon dioksida dari udara untuk menghasilkan glukosa dan oksigen.
Aktivitas Inti yang Diinginkan:
- Ajak siswa memahami konsep algoritma lewat kegiatan sehari-hari.
- Siswa membuat naskah cerita pendek tentang fotosintesis lalu mengubahnya menjadi cerita animasi sederhana menggunakan blok kode di Scratch (disediakan juga opsi tanpa komputer memakai kartu urutan).
- Siswa mempresentasikan hasilnya dan menjelaskan perbaikan jika urutan animasinya salah.`,
    },
  },
  {
    id: 'preset-water-data',
    label: 'Detektif Kualitas Air Sungai (Sains Data SMP)',
    badge: 'Usia 10–14',
    config: {
      ageGroup: 'Usia 10–14',
      topics: [
        { topic_name: 'Sains Data', sub_skill: 'Analisis & Visualisasi Data' },
        { topic_name: 'Perancangan Desain', sub_skill: 'Pemecahan Masalah Lingkungan' },
      ],
      subjectArea: 'Sains, Teknologi, Rekayasa, Matematika (STEM)',
      specificSubjects: 'IPA, Matematika',
      totalDurationMinutes: 90,
      rawText: `Draf Modul Proyek SMP — Analisis Kualitas Air Sungai Perkotaan
Siswa menganalisis tabel pengukuran pH air, kekeruhan (NTU), suhu, dan kadar oksigen terlarut (DO) dari 5 titik aliran sungai (hulu hingga hilir dekat kawasan permukiman).
Target pembelajaran:
1. Membaca dan membersihkan data pengamatan sensor dalam format CSV.
2. Membuat grafik perbandingan antar lokasi dan menemukan pola anomali pencemaran.
3. Menyusun diagram alur (flowchart) sistem peringatan dini kualitas air serta rekomendasi aksi pelestarian untuk warga sekitar.`,
    },
  },
  {
    id: 'preset-ai-hoax',
    label: 'Klasifikasi Hoaks & Etika AI (SMA/SMK)',
    badge: 'Usia 14–19',
    config: {
      ageGroup: 'Usia 14–19',
      topics: [
        { topic_name: 'AI & Pembelajaran Mesin', sub_skill: 'Klasifikasi Teks & Evaluasi Model' },
        { topic_name: 'Pemikiran Komputasional', sub_skill: 'Evaluasi Bias & Etika' },
      ],
      subjectArea: 'Seni Bahasa',
      specificSubjects: 'Bahasa Indonesia, Informatika',
      totalDurationMinutes: 120,
      rawText: `Silabus Proyek SMA/SMK — Deteksi Disinformasi & Analisis Bias Model AI
Materi mentah:
Peserta didik mengeksplorasi cara kerja model klasifikasi teks berbasis fitur kata (TF-IDF / Naive Bayes sederhana di Python) untuk membedakan judul berita faktual dan clickbait/hoaks berbahasa Indonesia.
Fokus lanjutan:
- Eksperimen perubahan ambang batas probabilitas (threshold) dan dampaknya terhadap False Positive vs False Negative.
- Menguji edge cases seperti judul satir atau parodi.
- Diskusi kritis mengenai etika AI, privasi data, sensor otomatis, dan tanggung jawab verifikasi manusia.`,
    },
  },
];
