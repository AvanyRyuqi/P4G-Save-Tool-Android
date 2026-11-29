# P4G Save Tool for Android

Port Android dari [P4G Save Tool](https://github.com/Fennec-kun/P4G-Save-Tool) (WPF/C#, oleh Jack P. Fenech / Fennec-kun, lisensi MIT).
Edit file save **Persona 4 Golden** (`.bin`, hasil dump dari PS Vita) langsung dari ponsel.

## Fitur (setara versi desktop)

Menu bawah dibagi menurut tujuan. Tiap menu punya tombol alatnya sendiri, dan alat dibuka sebagai halaman penuh.

| Menu | Isi |
|---|---|
| Beranda | Pencarian semua hal, ringkasan save, tim sekarang, alat untuk save ini, kemajuan, cek kesehatan |
| Tim | Protagonist (level, XP, Yen, equipment, social stats, nama), susunan party, kartu Persona tiap anggota |
| Persona | Kartu 12 slot protagonist dan Compendium (tambah/hapus, level, stat, XP, 8 skill), Ruang Fusion, alat fusion |
| Barang | Semua kategori item (Weapons, Armor, Accessories, Consumables, Materials, Skill Cards, Books, Veggies, Minerals, Social Link, Shelf, Costumes, Bugs, Fish) dengan jumlah per item |
| Dunia | Social link (tambah/hapus, level, progress maks. 23), Day, Phase, Next Day, Next Phase, jadwal, Shadow |

Ketuk kartu Persona untuk membuka halamannya; geser kartu atau tekan ‹ › untuk pindah ke Persona berikutnya.

Tambahan di versi Android: **pilihan bahasa Indonesia / English** (menu ⋮ ▸ Bahasa / Language, tersimpan di perangkat), pencarian di semua daftar pilihan, buka/simpan lewat file picker sistem, **cadangan otomatis** file asli sebelum ditimpa
(`Android/data/app.p4gsavetool/files/backups/`), dan konfirmasi saat keluar bila ada perubahan belum disimpan.

## Info skill

Di pemilih skill, setiap skill menampilkan elemen, biaya, target, dan efek. Tombol **ⓘ** (di pemilih dan di samping skill
yang sudah terpasang) membuka detail: sumber Skill Card dan daftar Persona yang mempelajarinya. Membuka info tidak mengubah skill.
Data tersimpan offline di `skill-info.js`, dibuat dari [aqiu384/megaten-fusion-tool](https://github.com/aqiu384/megaten-fusion-tool)
(Unlicense) dengan `python tools/gen_skill_info.py <folder-clone>`. Teks efek berbahasa Inggris seperti data game lainnya.
"Syarat khusus (kode)" adalah kode asli dari sumber untuk skill anggota party yang tidak didapat lewat level biasa.

## Tema

Tampilan bawaan **TV Kuning**: desain sendiri bergaya siaran TV tengah malam, tanpa aset dari game. Pilihan lain di
**⋮ ▸ Tampilan & pengaturan**: Tengah Malam, Klasik gelap, Klasik terang, atau ikuti sistem. Gaya tema ada di
`assets/www/theme.css`.

## Beranda, Ensiklopedia, dan grafik stat

* **Beranda** (terbuka setelah memuat save): nama, level, hari, Yen, lima social stat, kemajuan Compendium,
  social link, dan slot Persona, hasil cek kesehatan save, serta tim sekarang beserta kelemahannya (ketuk untuk membuka
  Persona-nya).
* **Ensiklopedia Persona** (menu **Persona** atau **⋮ ▸ Alat lanjutan**): cari nama, saring per Arcana, skill yang dipelajari,
  elemen yang ditahan, atau hanya yang dimiliki. Tiap Persona menampilkan stat dasar, elemen, skill per level, jenis
  skill yang tidak bisa diwarisi, serta tombol ke resep fusion dan perakit skill. Hanya membaca save. Persona party
  tahap 2 dan 3 hanya punya data arcana dan elemen.
* **Grafik stat** ST/MA/DE/AG/LU di editor Persona ikut berubah saat angka diubah. Skalanya mengikuti stat tertinggi.
* Social link tampil sebagai bar 10 tingkat; Compendium menampilkan Arcana dan jumlah terdaftar.

## Pemandu main

Ada di menu **Tim**, **Persona**, **Barang**, dan **⋮ ▸ Alat lanjutan**. Semuanya hanya membaca save, kecuali tombol **Pakai tim ini**.

* **Bisa difusi sekarang**: Persona yang belum dimiliki tetapi bisa dibuat dari slot dan Compendium, lengkap dengan
  bahannya. Fusion 3 Persona bisa dicek juga (lebih lama).
* **Gembok Persona**: 24 Persona bersyarat dicocokkan dengan rank Social Link di save. Peringatan yang sama muncul di
  fusion, perakit, dan ensiklopedia. Syarat tamat cerita tidak bisa dicek. Pasangan Social Link per Arcana disusun di
  `p4g-guide.js` dan belum dicocokkan dengan game.
* **Saran tim**: pilih dungeon, aplikasi memberi 3 susunan party. Skor = persentase Shadow yang kelemahannya bisa
  diserang, dikurangi anggota yang lemah terhadap serangan musuh, ditambah yang tahan. Hanya skill Persona yang
  dihitung. **Pakai tim ini** mengganti party di save setelah konfirmasi; pilih hanya anggota yang sudah bergabung.
* **Duel Persona**: 2 atau 3 Persona berdampingan (grafik stat, elemen, skill), dari save atau data dasar.
* **Buku Skill Card**: 252 kartu, mana yang ada di inventory, dan Persona sumbernya.
* **Galeri save** (Android): daftar slot hasil pindai folder tampil sebagai kartu berisi nama, level, hari, Yen, dan
  Compendium. Isi dibaca untuk 40 file terbaru.

## Jadwal Social Link

Di menu **Dunia** dan **⋮ ▸ Alat lanjutan**. Pilih hari dan siang/malam di game: daftar yang bisa ditemui, rank berikutnya,
jawaban beserta poinnya, syarat Persona untuk Margaret, dan tanda kalau protagonist membawa Persona dengan Arcana yang
sama. Hanya membaca save.

* Waktu diisi dari save. Hari dipilih sendiri, karena cara game menyimpan tanggal belum dipastikan.
* Libur, ujian, kejadian cerita, dan syarat rank tidak diperhitungkan. Jadwal belum dicocokkan dengan game.
* Link yang oleh sumber disebut "day and night on rainy days" tampil di kelompok **Kalau hujan** bila hari atau waktunya
  di luar jadwal biasa.
* Teks jadwal dan jawaban berbahasa Inggris, diadaptasi dari [Megami Tensei Wiki](https://megamitensei.fandom.com)
  lewat [imcrazytwkr/persona-guide](https://github.com/imcrazytwkr/persona-guide). File `slink-data.js` berlisensi
  **CC BY-SA 3.0**, terpisah dari lisensi MIT: lihat [LICENSE-slink-data.md](LICENSE-slink-data.md). Dibuat ulang dengan
  `python3 -I tools/gen_slink_data.py <folder-clone>`.

## Ruang Fusion dan Pohon Fusion

* **Ruang Fusion** (menu **Persona**): taruh dua kartu di meja, hasilnya terbuka sebagai kartu baru beserta skill
  bawaan, skill yang bisa diwarisi, dan jumlah slot warisan. Dengan satu kartu saja, aplikasi mendaftar pasangan dari
  slot dan Compendium. Persona yang belum dimiliki juga bisa dicoba. Hanya pratinjau: save tidak diubah. Fusion tiga
  Persona tetap di resep fusion. Aturan warisan sama dengan perakit Persona (jumlah slot belum diperiksa di Golden).
* **Pohon Fusion** (tombol di bawah rute **perakit Persona**): rute digambar sebagai pohon, tujuan di atas. Geser,
  cubit atau tombol untuk memperbesar, dan ketuk kotak untuk mencentang langkah beserta bahannya. Centang disimpan di
  perangkat untuk 12 rute yang terakhir diubah.

## Otak Tim

Di menu **Tim**. Pilih dungeon dan anggota yang boleh dipilih. Aplikasi menampilkan sampai tiga tingkat usaha, dan
tingkat yang lebih berat hanya muncul kalau skornya memang lebih tinggi:

1. **Tanpa persiapan**: Persona di slot (sama dengan saran teratas **Saran tim**).
2. **Panggil dari Compendium**.
3. **Fusion sekali dulu**: fusion dua Persona atau fusion khusus dari slot dan Compendium, lengkap dengan skill yang
   perlu diwariskan.

Tiap tingkat memuat party, risiko, dan Shadow yang kelemahannya belum terkena. Batasnya: hanya skill Persona yang
dihitung (tanpa serangan biasa, barang, dan angka stat), fusion tiga Persona tidak dicoba, biaya Compendium tidak
dihitung, dan skill warisan dipilih satu per satu yang paling menolong, jadi belum tentu kombinasi terbaik. Save hanya
berubah lewat **Pakai tim ini**.

## Mesin Waktu

Di **Beranda**. Cadangan otomatis file yang sedang dibuka tampil sebagai garis waktu (Android), atau pilih file save
lain (juga bisa di browser). Tiap salinan menunjukkan bagian yang berbeda: Yen, level, social stat, Social Link, Persona
protagonis, Persona anggota, Compendium, party, equipment, barang, hari, dan nama. Centang bagian yang mau diambil;
bagian lain tetap. Pengambilan jadi satu langkah **Urungkan**, dan file baru berubah setelah disimpan. Perubahan yang
belum disimpan juga bisa dikembalikan per bagian lewat salinan **Saat file dibuka**.

**Perbaikan:** dulu di Android, memilih file untuk **Bandingkan dengan save lain** (atau banding hex) menjadikan file
itu tujuan **Simpan**. Sekarang file pembanding hanya dibaca.

## Data Persona, elemen, dan fusion

* **Persona baru langsung lengkap**: memilih Persona di slot kosong mengisi level dasar, XP, stat, dan skill bawaan.
  Di slot yang sudah terisi, aplikasi bertanya dulu. Tombol **Isi bawaan** mengisi ulang pada level pilihanmu
  (skill = yang dipelajari sampai level itu, 8 terakhir; stat tetap stat dasar). Compendium **+ Tambah** dan **Isi semua**
  memakai data yang sama. Persona party tahap 2 dan 3 tidak punya data bawaan di sumber, jadi nilainya tidak diubah.
  **Isi semua** dan target Compendium hanya menghitung 205 Persona yang ada di tabel fusion (tanpa Persona party,
  ID kosong, dan Persona musuh).
* **Elemen**: editor Persona menampilkan lemah/tahan 8 elemen, termasuk efek skill Resist/Null/Repel/Absorb.
  **⋮ ▸ Alat lanjutan ▸ Tim & elemen** membandingkan protagonist dan 3 anggota party aktif. Accessory tidak dihitung.
* **Kalkulator fusion** (**⋮ ▸ Alat lanjutan**, atau tombol **Resep fusion** di editor): resep 2 Persona, 3 Persona, dan
  resep khusus untuk Persona target, diurutkan dari bahan yang paling banyak sudah kamu miliki (slot atau Compendium).
  Hanya membaca save. Aplikasi tidak memeriksa syarat buka (Social Link dll.), hanya menampilkannya.

Data tersimpan offline di `persona-data.js`, dibuat dari [aqiu384/megaten-fusion-tool](https://github.com/aqiu384/megaten-fusion-tool)
(Unlicense) dengan `python tools/gen_persona_data.py <folder-clone>`. Aturan fusion diport ke `p4g-persona.js` dari alat yang
sama, dengan dua koreksi: hasil fusion tidak pernah sama dengan salah satu bahannya, dan pasangan resep khusus hanya
menghasilkan Persona khusus itu. Satu salah ketik di tabel arcana sumber (Empress × Lovers) juga dibetulkan.
Hasil belum dicocokkan satu per satu dengan game aslinya.

## Buku Bayangan, perakit Persona, dan Kartu Siaran

Semuanya ada di **Beranda** dan **⋮ ▸ Alat lanjutan**, dan hanya membaca save.

* **Rakit Persona impian** (juga tombol **Rakit skill** di editor): pilih Persona dan sampai 6 skill. Aplikasi mencari
  urutan fusion dan naik level dari Persona di slot dan Compendium, boleh ditambah Persona yang belum dimiliki.
  Batas level protagonis bisa dimatikan. Pencarian bisa dibatalkan; kalau batas pencarian habis, aplikasi bilang belum
  ketemu (bukan berarti mustahil). Rute tidak dijamin terpendek.
* **Buku Bayangan**: 266 jenis Shadow (elemen, skill, lokasi, jatuhan), perbandingan tim dengan satu dungeon, dan cari
  barang jatuhan. Boss cerita tidak ada di data. Serangan biasa tidak dihitung.
* **Kartu Siaran**: gambar PNG berisi tim atau satu Persona (level, stat, skill, elemen) untuk dibagikan.

Aturan yang dipakai perakit, dan seberapa yakin:

* Elemen yang boleh diwariskan dan skill eksklusif mengikuti data megaten-fusion-tool.
  [Wiki Megaten](https://megatenwiki.com/wiki/Skill_Inheritance) mencatat larangan yang sedikit lebih longgar untuk
  beberapa tipe (misalnya Light dan Dark terhadap skill Phys); aplikasi mengikuti data, yang lebih ketat.
* Jumlah slot warisan (skill berbeda pada bahan: 1–5 → 1, 6–8 → 2, 9–11 → 3, 12–23 → 4, 24+ → 5) berasal dari
  [catatan permainan Persona 4 versi awal](https://lparchive.org/Persona-4/Lesson2/). **Belum diperiksa di Golden.**
* Rute dianggap mengisi semua slot warisan di setiap fusion.

Data Shadow ada di `shadow-data.js`, dibuat dengan `python tools/gen_shadow_data.py <folder-clone>`.

## Baca folder save langsung

Di layar awal tekan **Buka folder save**. Aplikasi mencari `data*.bin` (beserta `.binslot`) di folder
`/storage/emulated/0/persona 4 golden/user/save` (sampai 6 tingkat subfolder, huruf besar/kecil tidak dipermasalahkan) dan
menampilkan daftar slot dengan nama karakter, level, tanggal game, ukuran, dan waktu ubah. Ketuk slot untuk membukanya;
**Simpan** menulis langsung ke file itu.

* Pertama kali, Android meminta izin **Akses semua file** (layar pengaturan terbuka otomatis; aktifkan lalu kembali ke aplikasi).
* Lokasi folder bisa diubah lewat **Ubah folder** dan diingat. Kalau folder tidak ketemu, kamu bisa mengetik path lain
  atau memakai **Pilih file manual**.
* Cadangan file asli dibuat otomatis sebelum menimpa (`Android/data/app.p4gsavetool/files/backups/`).

## Update tanpa hapus aplikasi

Setiap push ke `main` menjalankan GitHub Actions yang membuat APK dan menerbitkannya di **Releases**
(`P4G-Save-Tool.apk`). Dari ponsel: buka halaman Releases repo ini, unduh APK terbaru, lalu pasang. Android memperlakukannya
sebagai **update** (data dan pengaturan bahasa tetap) karena:

* APK selalu ditandatangani dengan kunci tetap `app/p4g-sideload.keystore`, dan
* `versionCode` naik otomatis (100 + nomor run Actions).

Catatan keamanan: kunci tersebut publik (ada di repo) dan hanya untuk pemakaian pribadi. Untuk dipublikasikan di Play Store,
buat keystore privat sendiri dan simpan sebagai GitHub Secret.
APK yang dibuat *sebelum* kunci tetap ini ada memakai kunci acak, jadi pemasangan pertama dengan kunci tetap
masih perlu menghapus versi lama satu kali.

## Save Nintendo Switch dan PC (Steam)

Save Switch dan PC terdiri dari `data0001.bin` **dan** `data0001.binslot`. Di `.binslot` (offset 24) tersimpan MD5 dari `.bin`;
bila tidak cocok setelah diedit, game menolak save-nya. Bagian `.bin` yang diedit aplikasi sama letaknya dengan Vita
(menurut [zarroboogs/p4g-saveconv](https://github.com/zarroboogs/p4g-saveconv)).

* **Di aplikasi:** saat **Buka**, pilih `data0001.bin` dan `data0001.binslot` sekaligus. Saat **Simpan**, keduanya ditulis,
  MD5 dan teks `Lv:N` di judul slot diperbarui otomatis, dan cadangan keduanya dibuat.
* **Tanpa aplikasi:** `python tools/fix_binslot.py data0001.bin data0001.binslot`.
* 16 byte di offset 8-24 `.binslot` adalah MD5 isi slot itu sendiri dan ikut diperbarui.
* Save PC menyimpan salinan kedua nama protagonis. Bila salinan itu ditemukan dan masih sama, aplikasi ikut
  menggantinya saat nama diubah.
* **Belum diuji** di konsol Switch maupun di game PC. Save PC juga punya satu byte checksum di dalam `.bin` yang tidak
  diubah aplikasi; belum diketahui apakah game memeriksanya. Simpan cadangan, dan laporkan lewat Issues bila save
  ditolak.
* Aplikasi tidak mengonversi save antar platform.

## Arsitektur

```
app/src/main/
  assets/www/
    p4g-core.js   <- port logika baca/tulis save (offset persis dari MainWindow.xaml.cs)
    db.js         <- database nama item/skill/persona (diekstrak dari Database di C#)
    p4g-persona.js, persona-data.js <- data bawaan Persona, elemen, resep fusion
    p4g-planner.js, p4g-shadows.js, shadow-data.js, p4g-card.js <- perakit Persona, Buku Bayangan, Kartu Siaran
    p4g-dex.js    <- logika Ensiklopedia Persona dan grafik stat
    p4g-guide.js  <- logika Bisa difusi, Gembok, Saran tim, Skill Card
    p4g-schedule.js, slink-data.js <- Jadwal Social Link (data: CC BY-SA 3.0)
    p4g-room.js   <- logika Ruang Fusion dan Pohon Fusion
    p4g-brain.js  <- logika Otak Tim
    p4g-time.js, time.js <- Mesin Waktu
    app.js, home.js, pages.js, screens.js, guides.js, room.js, style.css, theme.css, index.html  <- UI mobile
    i18n.js       <- teks UI Indonesia & English (tambah bahasa baru di sini)
  java/app/p4gsavetool/MainActivity.kt  <- WebView + file picker (SAF) + backup
tests/core.test.js <- tes logika dengan Node (tanpa Android)
tools/fix_binslot.py <- perbaiki .binslot Switch dari command line
```

Logika save sengaja ditulis sebagai JavaScript murni agar bisa dites tanpa emulator (`npm test`).

## Build

**Android Studio**: File ▸ Open folder ini ▸ Run (butuh JDK 17 dan Android SDK 34).

**Command line**
```
./gradlew assembleDebug
# hasil: app/build/outputs/apk/debug/app-debug.apk
```

**GitHub Actions**: push folder ini ke GitHub; workflow `.github/workflows/build-apk.yml` menjalankan tes lalu membuat
APK debug yang bisa diunduh dari tab *Actions ▸ Artifacts*.

APK debug sudah ditandatangani dengan debug key dan bisa langsung dipasang (aktifkan "install dari sumber tidak dikenal").
Untuk rilis ke Play Store, buat keystore sendiri dan tambahkan `signingConfigs`.

## Perbedaan dari versi desktop (perbaikan bug)

Semua offset dan format data identik dengan aslinya. Beberapa perilaku yang berisiko merusak save diperbaiki:

* **Byte yang belum dikenal dipertahankan**: record social link dan compendium disalin utuh dari file asli, hanya field yang
  dikenal yang ditulis ulang (record yang dihapus dikosongkan). Nama hanya ditulis ulang bila diubah. Menyimpan tanpa
  mengedit menghasilkan file yang identik byte demi byte.

1. **Equipment Kanji/Naoto/Teddie**: versi asli menulis armor/accessory/costume memakai indeks daftar (bukan ID karakter)
   sehingga masuk ke slot yang salah. Di sini selalu memakai ID karakter yang benar.
2. **Skill di luar daftar** (ID yang tidak ada di dropdown) di versi asli diubah menjadi Blank saat dibuka lalu disimpan.
   Di sini ID aslinya dipertahankan dan ditampilkan sebagai `Unknown (id)`.
3. **Item inventory tanpa nama** (ID bernama "Blank") di versi asli terhapus saat simpan. Di sini nilainya dipertahankan.
4. **Social stats**: versi asli menimpa poin mentah dengan batas bawah level saat file dibuka. Di sini poin hanya berubah
   bila kamu mengganti level-nya.
5. Persona/party member dengan ID di luar daftar tidak lagi membuat pilihan dropdown "nyangkut" ke nilai sebelumnya.

## Catatan

* Selalu simpan salinan file save aslimu. Aplikasi ini mengubah byte save secara langsung.
* Level > 99 diberi tanda merah; game bisa crash atau berperilaku aneh dengan nilai di luar batas normal.
* File harus berukuran minimal 21.625 byte (ukuran area compendium). File lain ditolak.

## Kredit

P4G Save Tool asli: Fennec-kun dengan bantuan TGE, Shrinefox, dan Pan dari [Amicitia](http://s15.zetaboards.com/Amicitia/index/).
Dimungkinkan oleh [HENkaku](https://henkaku.xyz). Lisensi MIT, lihat `LICENSE.txt`.

Data Social Link: para kontributor [Megami Tensei Wiki](https://megamitensei.fandom.com), lewat
[imcrazytwkr/persona-guide](https://github.com/imcrazytwkr/persona-guide), CC BY-SA 3.0 (`LICENSE-slink-data.md`).

### Update: manual level entry
Level (protagonist and every Persona) and ST/MA/DE/AG/LU now have a numeric box next to the slider — type the number directly (values clamp to the valid range). Hero name fields only accept printable ASCII, as the game requires.

### Update: more tools
- **Review before saving** – lists every change (old → new) and warns about risky values (level > 99, items > 99, Yen > 9,999,999, duplicate party members…).
- **Undo / Redo / Discard changes** (⋮ menu).
- **Quick presets** – max Yen, protagonist Lv 99, max social stats, all social links Lv 10, all owned items ×99, add a whole item section ×99.
- **Backups** (⋮ menu) – browse the automatic backups of the open save and load one back into the editor.
- **Persona tools** – copy a Persona to another slot/party member, clear skills, text export/import of a build.
- **Compendium → Fill all** at a chosen level (new entries get the skills for that level and their base stats; only the 205 fusion Personas are registered).
- **Auto XP sync** (optional), **light/dark/system theme** and **text size** under ⋮ → Display & settings.
- The top bar shows whether a Switch `.binslot` is paired.

Not included: Steam/PC save support (format not verified).

### Update: safety & search
- **Draft autosave** – unsaved edits are kept and offered back on the start screen after the app was closed.
- **Verified saves** – `.binslot` checksums are checked before writing, and the written files are read back and compared (an error is shown instead of a false "saved").
- **Backup manager** – lock / delete backups; the newest 40 unlocked backups are kept automatically.
- **Search save** (⋮) – items, Personas, skills held by Personas, social links; tap a result to jump to it.
- **Compare with another save**, **Save summary**, **Share** (.bin/.binslot/Persona text) and **saved Persona builds**.

Not included (needs data/samples I do not have): story-flag editor, Steam/PC saves. Default skills per Persona and the fusion calculator were added later (see **Data Persona, elemen, dan fusion**).

### Update: advanced tools (⋮ → Advanced tools)
- **Save doctor** – scans for corrupt/inconsistent data (bad Persona flags, unknown IDs, duplicate links/party, unfit equipment…) with one-tap fixes.
- **Goals** – auto-filled progress bars (Compendium, social links, stats, Yen, level…) plus custom targets.
- **Timeline** – charts of Yen / level / Compendium / links over time, recorded on open & save.
- **Sandbox** – experiment freely; saving is blocked until you apply or discard, with an impact summary.
- **Transfer code** – whole save (+ .binslot) as a compressed text code for moving between devices (no QR).
- **Hex inspector** – browse raw bytes by region, highlights edited bytes, and diffs against another save to locate new offsets.
- **Explanations** – long-press labels such as Yen, Lv, ST, Day for a short explanation.
- **Watcher** – when the emulator rewrites the opened save (folder mode), the app backs up the new file and offers to reload.
