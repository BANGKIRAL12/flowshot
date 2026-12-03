# PLAN - FlowShot
Versi: 1.0 | Tanggal: 1 Desember 2026 | Acuan: PRD.md v1.0

Estimasi: **R** = ringan, **S** = sedang, **T** = tinggi (satu sesi agent; T bisa memakan sesi penuh).

## Aturan umum setiap step
1. Kerjakan **hanya** lingkup step itu; jangan mengerjakan fitur step berikutnya.
2. Di akhir step: `npm run build` lulus, aplikasi berjalan (`npm run dev`), tidak ada regresi pada step sebelumnya.
3. Ikuti struktur folder, konvensi, dan batasan di PRD.md bagian 3 dan 7 (tanpa dependensi baru, tanpa `localStorage` untuk data proyek, tanpa request jaringan runtime).
4. Setelah selesai, centang step di bagian "Progres" di bawah dan catat satu baris catatan bila ada penyimpangan.

## Ringkasan urutan

| ID | Judul | Dependensi | Est. |
|----|-------|-----------|------|
| S01 | Scaffold, token desain, tema, router | - | S |
| S02 | Lapisan data (Dexie, repo, tipe model) | S01 | S |
| S03 | Beranda proyek | S02 | S |
| S04 | Shell editor canvas + toolbar + autosave | S03 | T |
| S05 | Block Tunggal + impor gambar + panel properti | S04 | T |
| S06 | Panah antar-block + label | S05 | S |
| S07 | Block Flow | S05 | T |
| S08 | Folder + panel folder | S05 | T |
| S09 | Operasi block, menu klik kanan, undo/redo | S06, S07, S08 | T |
| S10 | Snap/grid, pintasan, pengaturan, minimap | S09 | S |
| S11 | Impor video + frame kunci + pratinjau media | S05, S07 | T |
| S12 | Tag + pencarian | S09 | S |
| S13 | Performa, GC aset, kuota penyimpanan | S11 | S |
| S14 | Ekspor HTML tunggal (inti) | S13 | T |
| S15 | Opsi ekspor lengkap + estimasi + progres | S14 | S |
| S16 | Ekspor Markdown zip + simpan/muat proyek .zip | S15 | T |
| S17 | PWA offline | S16 | S |
| S18 | Polesan UI, state, aksesibilitas | S17 | S |
| S19 | Verifikasi akhir + deploy | S18 | S |

## Detail step

### S01 - Scaffold, token desain, tema, router
- **Tujuan:** fondasi proyek berjalan dengan gaya Kertas Hangat dan routing dasar.
- **Deliverable:** proyek Vite + React + TypeScript (strict) dengan semua dependensi bagian 6 PRD terpasang sesuai versi pin; alias `@/`; Tailwind v4 via `@tailwindcss/vite`; `styles/index.css` berisi token terang/gelap sebagai CSS variables; `fonts.css` + file woff2 di `public/fonts/`; `lib/strings.ts`; router hash (`#/`, `#/p/:id`) di `app/`; komponen Toast dan Dialog dasar; halaman placeholder Beranda dan Editor; tema Terang/Gelap/Ikuti sistem tersimpan di `localStorage` tanpa kilatan; skrip `dev`, `build` (`tsc --noEmit && vite build`), `preview`.
- **Dependensi:** -
- **Referensi PRD:** bagian 6, 7, 10; FR-13
- **Kriteria selesai:** `npm run dev` menampilkan Beranda placeholder; `#/p/abc` menampilkan Editor placeholder; mengganti tema mengubah warna sesuai token dan bertahan setelah muat ulang tanpa kilatan; `npm run build` lulus; font termuat dari `public/fonts` (tanpa request eksternal).

### S02 - Lapisan data
- **Tujuan:** penyimpanan lokal dan tipe model siap dipakai fitur lain.
- **Deliverable:** `types/model.ts` (AppNode, AppEdge, data tiap tipe, aset); `db/db.ts` (Dexie `FlowShotDB` v1: `projects`, `docs`, `assets` beserta indeks); `db/repo.ts` (`createProject`, `listProjects`, `renameProject`, `duplicateProject`, `deleteProject` transaksional, `saveDoc`, `loadDoc`, `addAsset`, `getAsset`, `gcOrphanAssets`); `lib/ids.ts` (uuid + penghasil kode `F1`/`B01` dengan counter tak dipakai ulang); `lib/objectUrls.ts` (cache + revoke); `lib/escapeHtml.ts`.
- **Dependensi:** S01
- **Referensi PRD:** bagian 8.1-8.3, 9; FR-14, FR-15
- **Kriteria selesai:** dari konsol/halaman uji sementara: buat proyek, simpan dan muat doc, tambah aset blob, hapus proyek menghapus `docs` dan semua `assets` miliknya; kode `B01`, `B02` berurutan dan tidak terpakai ulang setelah penghapusan; build lulus.

### S03 - Beranda proyek
- **Tujuan:** pengguna dapat membuat dan mengelola proyek.
- **Deliverable:** Beranda: header (logo, "Proyek baru", tombol "Impor" nonaktif dengan tooltip "Segera"), grid kartu proyek (thumbnail placeholder, nama, tanggal ubah), dialog nama proyek, ganti nama, duplikat, hapus dengan konfirmasi, keadaan kosong, klik kartu membuka `#/p/<id>`.
- **Dependensi:** S02
- **Referensi PRD:** FR-15; bagian 10 (layar 1)
- **Kriteria selesai:** membuat proyek tanpa nama menghasilkan "Proyek tanpa nama"; daftar terurut menurut `updatedAt` terbaru; hapus proyek meminta konfirmasi dan menghilangkan kartu; data bertahan setelah muat ulang.

### S04 - Shell editor canvas + toolbar + autosave
- **Tujuan:** canvas tak terbatas yang hidup, dengan kontrol melayang dan penyimpanan otomatis.
- **Deliverable:** `CanvasView` dengan React Flow (pan: drag latar/Space+drag/scroll; zoom 5%-400%, Ctrl+scroll/pinch); latar titik-titik grid; `projectStore` (nodes, edges, viewport, aksi dasar); toolbar pil melayang (tombol Tambah Block Tunggal/Flow/Folder tampil tetapi hanya mengaktifkan petunjuk "segera" bila fiturnya belum ada, mode Pilih/Tangan, Zoom -/%/+, Fit-to-content, indikator Tersimpan/Menyimpan/Gagal); keadaan kosong dengan petunjuk; autosave debounce 800 ms + flush saat `visibilitychange`/`pagehide`; muat doc saat proyek dibuka (termasuk viewport); `navigator.storage.persist()`.
- **Dependensi:** S03
- **Referensi PRD:** FR-01, FR-02, FR-14; bagian 10 (layar 2)
- **Kriteria selesai:** pan dan zoom lancar; Ctrl+scroll berpusat di kursor dan angka zoom berubah; Fit-to-content pada canvas kosong tidak error; mengubah viewport lalu menutup tab dan membuka lagi memulihkan posisi dan zoom; indikator berganti Menyimpan → Tersimpan.

### S05 - Block Tunggal + impor gambar + panel properti
- **Tujuan:** pengguna dapat membuat block berisi screenshot lengkap dengan judul dan deskripsi.
- **Deliverable:** `SingleNode` (media di atas, judul dan deskripsi di bawah, handle 4 sisi, lebar 280 px, placeholder "Belum ada media"); `features/import/image.ts` + `thumbnails.ts` (validasi tipe dan ukuran 25 MB, simpan blob asli, thumbnail 480 px, lebar/tinggi); drag-drop ke canvas (N file → N block berderet, jarak 40 px), drop ke block kosong mengisinya, file picker, paste Ctrl+V; toolbar "Tambah Block Tunggal"; `PropertiesPanel` (kode, judul, deskripsi, ganti/hapus media, hapus block); penghasil kode `B01…`; toast galat impor.
- **Dependensi:** S04
- **Referensi PRD:** FR-03, FR-07; bagian 8.2-8.3; bagian 10
- **Kriteria selesai:** menjatuhkan 3 gambar membuat 3 block berderet; paste gambar membuat block; file non-gambar memunculkan toast "Format tidak didukung"; file > 25 MB memunculkan toast dengan nama file; judul dibatasi 80 karakter; semua tersimpan dan pulih setelah muat ulang; judul kosong tampil "Tanpa judul".

### S06 - Panah antar-block + label
- **Tujuan:** block dapat dihubungkan menjadi alur.
- **Deliverable:** `FlowEdge` (bezier 2 px warna secondary, ujung segitiga tertutup, label dalam pil mono); koneksi dari handle ke handle block lain; aturan validasi (tanpa self-loop, tanpa duplikat A→B, hanya antar block); klik dua kali panah untuk edit label (maks 60 karakter); pilih dan hapus panah; panah terhapus saat block dihapus.
- **Dependensi:** S05
- **Referensi PRD:** FR-05; bagian 8.2-8.3
- **Kriteria selesai:** menarik panah A→B terbentuk dan ikut bergerak saat block digeser; mencoba A→A atau A→B kedua kali ditolak; label tersimpan dan pulih setelah muat ulang; menghapus block menghapus panah terkait.

### S07 - Block Flow
- **Tujuan:** flow kecil utuh dalam satu block dengan satu judul dan deskripsi.
- **Deliverable:** `FlowNode` (gambar berderet maksimal 4 per baris, thumbnail 160 px, panah otomatis antar gambar, label langkah opsional ≤ 60 karakter, dropzone); toolbar "Tambah Block Flow"; drop banyak gambar menambah langkah berurutan; reorder lewat HTML5 drag & drop (`nodrag`) dan tombol ◀ ▶ di panel properti; hapus langkah; kode gambar `B05.1…` tetap melekat pada gambarnya saat urutan berubah; handle antar-block seperti Block Tunggal.
- **Dependensi:** S05
- **Referensi PRD:** FR-04; bagian 8.2
- **Kriteria selesai:** menjatuhkan 3 gambar sekaligus membuat langkah 1-3 sesuai urutan file; menggeser langkah 2 ke posisi 1 mengubah urutan tampil tanpa mengubah kode gambar; menghapus langkah terakhir menyisakan block kosong valid; satu judul dan satu deskripsi untuk seluruh block.

### S08 - Folder + panel folder
- **Tujuan:** pengelompokan flow dan navigasi cepat.
- **Deliverable:** `FolderNode` (bingkai putus-putus, tab nama, resize dengan batas minimum sesuai isi, judul dan deskripsi); toolbar "Tambah Folder"; memasukkan/mengeluarkan block lewat drag (deteksi pusat block di dalam folder, konversi posisi relatif ↔ absolut via `parentId`); memindahkan folder memindahkan isinya; dialog hapus folder (hapus folder saja / beserta isi); `FolderPanel` kiri (kartu mengambang, dapat dilipat, pohon Folder → Block, klik = canvas terbang ke lokasi, menghormati `prefers-reduced-motion`).
- **Dependensi:** S05
- **Referensi PRD:** FR-06; bagian 10
- **Kriteria selesai:** menyeret block ke folder membuatnya anak folder dan muncul di panel; menyeret keluar mengeluarkannya tanpa lompatan posisi; hapus folder dengan kedua opsi berperilaku sesuai; folder tidak bisa dikecilkan menutupi isinya; panah antar block beda folder tetap berfungsi.

### S09 - Operasi block, menu klik kanan, undo/redo
- **Tujuan:** kerja massal dan pemulihan kesalahan.
- **Deliverable:** multi-select (Shift+klik, kotak seleksi) dan geser banyak; Hapus; Duplikat (Ctrl+D; aset dibagi, kode baru; panah ikut hanya bila kedua ujung terpilih); menu klik kanan (Duplikat, Hapus, Masukkan ke folder / Keluarkan dari folder); `historyStore` (100 langkah, snapshot struktur tanpa blob, satu geseran = satu langkah, ketikan digabung per field per fokus); tombol Undo/Redo di toolbar + Ctrl+Z / Ctrl+Shift+Z / Ctrl+Y.
- **Dependensi:** S06, S07, S08
- **Referensi PRD:** FR-09, FR-10
- **Kriteria selesai:** menghapus 3 block terpilih lalu satu Undo mengembalikan ketiganya beserta panah; geser lalu hapus lalu dua Undo mengembalikan posisi awal; duplikat memberi kode baru; Undo/Redo nonaktif saat riwayat kosong.

### S10 - Snap/grid, pintasan, pengaturan, minimap
- **Tujuan:** kenyamanan kerja dan pengaturan pengguna.
- **Deliverable:** snap ke grid 16 px (bawaan mati) dan garis bantu penyelarasan; pintasan lengkap FR-12 (nonaktif saat fokus di input); `SettingsDialog` (tema, tampil grid, snap, tampil minimap) tersimpan di `localStorage`; minimap React Flow kanan bawah yang dapat disembunyikan.
- **Dependensi:** S09
- **Referensi PRD:** FR-11, FR-12, FR-13, FR-24
- **Kriteria selesai:** dengan snap nyala posisi akhir kelipatan 16 px; semua pintasan di FR-12 bekerja dan tidak aktif saat mengetik di judul; menyembunyikan minimap dan grid bertahan setelah muat ulang.

### S11 - Impor video + frame kunci + pratinjau media
- **Tujuan:** video dapat dimasukkan dan dilihat AI lewat frame kunci.
- **Deliverable:** `features/import/video.ts` (validasi MP4/WebM/MOV, batas 300 MB, 8 frame merata via `<video>` + canvas, simpan sebagai aset `frame` dengan `ts` dan `parentAssetId`, thumbnail dari frame pertama, lebih sedikit frame bila video sangat pendek, minimal 1); `SingleNode` mendukung video (ikon, durasi); `PreviewModal` (klik dua kali: media asli, ◀ ▶ antar-langkah Block Flow, video dengan kontrol bawaan dan daftar frame, Esc menutup); galat decode ditangani dengan toast.
- **Dependensi:** S05, S07
- **Referensi PRD:** FR-08, FR-25; bagian 8.1-8.2
- **Kriteria selesai:** video valid menghasilkan Block Tunggal bertanda video dengan 8 frame di IndexedDB; video tak terbaca memunculkan toast "Video tidak dapat dibaca browser (coba MP4/H.264)" tanpa membuat block; pratinjau memutar video dan menavigasi gambar Block Flow dengan ◀ ▶.

### S12 - Tag + pencarian
- **Tujuan:** menemukan block dengan cepat dan memberi konteks tambahan untuk AI.
- **Deliverable:** input tag chip di `PropertiesPanel` (Enter/koma, ≤ 10 tag, ≤ 24 karakter, duplikat diabaikan tanpa membedakan huruf besar/kecil), tampil di block; `SearchDialog` (Ctrl+K) dengan `match.ts` (substring tanpa beda huruf besar/kecil dan aksen pada kode, judul, deskripsi, tag, label langkah), maksimal 20 hasil, Enter/klik = canvas terbang (zoom ≥ 100%) dan memilih block; keadaan "Tidak ada block yang cocok".
- **Dependensi:** S09
- **Referensi PRD:** FR-20, FR-21
- **Kriteria selesai:** mengetik "login" menampilkan block yang judul atau tag-nya cocok kurang dari 100 ms pada 500 block uji; memilih hasil memusatkan dan memilih block; tag duplikat "Auth" dan "auth" hanya tersimpan satu.

### S13 - Performa, GC aset, kuota penyimpanan
- **Tujuan:** canvas tetap lancar dengan banyak media dan penyimpanan aman.
- **Deliverable:** `onlyRenderVisibleElements` aktif; audit bahwa canvas hanya memakai thumbnail dan media asli hanya di pratinjau/ekspor; object URL di-cache dan di-revoke; `gcOrphanAssets` dipanggil saat proyek dibuka (aset tak dirujuk node, `steps`, atau frame turunan dihapus); `navigator.storage.estimate()` untuk toast peringatan saat sisa kuota < 10% dan penanganan galat tulis penuh ("Penyimpanan penuh, ekspor proyek (.zip) lalu hapus proyek lama", indikator "Gagal menyimpan"); skrip pembangkit data uji (150 block) hanya untuk dev, tidak dibundel ke produksi.
- **Dependensi:** S11
- **Referensi PRD:** FR-22, FR-14 (edge), bagian 11
- **Kriteria selesai:** dengan data uji 150 block (±300 gambar) pan/zoom terasa lancar (≥ 50 fps pada pengukuran DevTools); aset yatim buatan hilang setelah proyek dibuka ulang; simulasi galat kuota menampilkan toast dan indikator gagal; build produksi tidak memuat skrip data uji.

### S14 - Ekspor HTML tunggal (inti)
- **Tujuan:** menghasilkan berkas HTML mandiri yang terbaca AI.
- **Deliverable:** `export/order.ts` (urutan topologis Kahn, tie-break posisi kiri-kanan lalu atas-bawah, siklus → sisa menurut posisi, folder menurut posisi, "Tanpa folder" di akhir); `export/compress.ts` (resize + JPEG, latar putih untuk transparan, tidak memperbesar gambar kecil; preset Sedang 1280 px / 0,75); `export/html.ts` sesuai struktur bagian 8.4 PRD (header, cara baca, peta navigasi teks + blok `mermaid`, daftar isi, folder → block dengan figure berkode, "Masuk dari/Keluar", frame video, JSON `flow-data` tanpa data gambar, semua teks di-escape, dirakit dari potongan `Blob`); `ExportDialog` minimal (format HTML, cakupan Semua, tombol Ekspor, unduh berkas); tombol Ekspor di toolbar dan Ctrl+E; nonaktif pada proyek kosong.
- **Dependensi:** S13
- **Referensi PRD:** FR-17; bagian 8.4, 9
- **Kriteria selesai:** proyek uji (2 folder, 6 block, 5 panah) menghasilkan HTML yang dibuka offline dengan setiap block tepat satu kali berikut ID, judul, deskripsi, gambar; setiap panah ada di peta navigasi dan di "Keluar/Masuk dari" yang sesuai; judul berisi `<script>alert(1)</script>` tampil sebagai teks tanpa eksekusi; JSON `flow-data` valid dan tidak memuat data gambar.

### S15 - Opsi ekspor lengkap + estimasi + progres
- **Tujuan:** kontrol ukuran dan cakupan ekspor.
- **Deliverable:** `ExportDialog` penuh: format (HTML/Markdown+gambar, Markdown aktif di S16), cakupan (Semua / satu folder / block terpilih), kualitas (Rendah 800 px/0,60, Sedang 1280 px/0,75, Tinggi 1920 px/0,85), sertakan video asli (bawaan mati; frame selalu ikut); `estimate.ts` (piksel hasil resize × 0,18/0,30/0,45 byte/piksel + ukuran video bila dicentang), indikator kuning ≥ 20 MB dan merah ≥ 50 MB dengan konfirmasi tambahan; progres per aset, dapat dibatalkan (`AbortSignal`), UI tetap responsif (pemrosesan dipecah).
- **Dependensi:** S14
- **Referensi PRD:** FR-18
- **Kriteria selesai:** kualitas Rendah memberi estimasi lebih kecil dari Tinggi dan gambar hasil ekspor ≤ 800 px sisi terpanjang; cakupan satu folder hanya memuat isi folder itu (panah keluar folder dicatat sebagai rujukan teks); membatalkan ekspor menghentikan proses tanpa berkas; ≥ 50 MB meminta konfirmasi ekstra.

### S16 - Ekspor Markdown zip + simpan/muat proyek .zip
- **Tujuan:** ekspor alternatif untuk agent berbasis berkas dan pencadangan proyek.
- **Deliverable:** `export/markdown.ts` + `zip.ts` menghasilkan `flow.md`, `flow.json`, `images/<kode>.jpg`, `frames/<kode>.jpg`, `videos/<kode>.<ext>` (opsional) dengan path relatif valid, memakai opsi kualitas/cakupan yang sama; `buildProjectZip` (`project.json` + `media/<assetId>.<ext>`, `schemaVersion: 1`); `importProjectZip` membuat proyek baru dengan `id` dan `assetId` dipetakan ulang, galat `BAD_ZIP`/`NO_MANIFEST`/`NEWER_SCHEMA` ditangani dengan toast; menu proyek "Simpan .zip" (editor dan kartu beranda) dan tombol "Impor" di Beranda diaktifkan.
- **Dependensi:** S15
- **Referensi PRD:** FR-19, FR-16; bagian 8.5, 9
- **Kriteria selesai:** semua gambar dirujuk di `flow.md` dengan path yang ada di zip; menyimpan proyek 10 gambar lalu mengimpornya (browser lain atau setelah hapus) menghasilkan proyek identik (posisi, teks, kode, panah, folder); zip tanpa `project.json` memunculkan toast galat.

### S17 - PWA offline
- **Tujuan:** aplikasi dapat dipasang dan dipakai tanpa jaringan.
- **Deliverable:** konfigurasi `vite-plugin-pwa` (precache app shell dan font), manifest (nama, ikon, warna tema Kertas Hangat), ikon di `public/icons/`, toast "Versi baru tersedia - muat ulang", pastikan tidak ada request jaringan runtime selain berkas aplikasi.
- **Dependensi:** S16
- **Referensi PRD:** FR-23; bagian 11
- **Kriteria selesai:** setelah satu kali muat online, `npm run preview` + mode offline di DevTools tetap memuat aplikasi dan membuka, mengedit, serta mengekspor proyek; Lighthouse/DevTools mengenali aplikasi dapat dipasang.

### S18 - Polesan UI, state, aksesibilitas
- **Tujuan:** pengalaman rapi di semua keadaan.
- **Deliverable:** state loading (skeleton) / kosong / galat konsisten di Beranda dan Editor; editor < 768 px menampilkan "Gunakan layar lebih besar untuk mengedit"; 768-1023 px panel samping menjadi overlay; `aria-label` + tooltip semua tombol; dialog menjebak fokus dan menutup dengan Esc; fokus terlihat (cincin primer); `prefers-reduced-motion` mematikan animasi terbang; audit kontras kedua tema (≥ 4,5:1, `--on-primary` sesuai PRD); audit tampilan mode gelap.
- **Dependensi:** S17
- **Referensi PRD:** bagian 10, 11
- **Kriteria selesai:** semua kontrol dapat dijangkau dan dioperasikan dengan keyboard; pemeriksaan kontras tanpa pelanggaran pada teks utama dan tombol; pesan layar kecil tampil di < 768 px; tidak ada elemen yang bertabrakan di 1024 px dan 1440 px kedua tema.

### S19 - Verifikasi akhir + deploy
- **Tujuan:** rilis MVP yang lulus Definisi Selesai.
- **Deliverable:** menjalankan 11 skenario kritis (PRD bagian 12) di Chrome dan satu browser lain dan memperbaiki temuan; `README.md` singkat (menjalankan, build, deploy, batasan); perbarui `AGENTS.md`; konfigurasi deploy ke hosting statis (asumsi Cloudflare Pages; `dist`, perintah `npm run build`; `base` Vite disesuaikan bila memakai GitHub Pages); centang semua butir Definisi Selesai.
- **Dependensi:** S18
- **Referensi PRD:** bagian 12, 13, 15
- **Kriteria selesai:** semua butir Definisi Selesai (PRD bagian 15) tercentang; situs publik dapat diakses, memuat, dan berfungsi offline setelah kunjungan pertama; tidak ada dependensi di luar bagian 6 PRD.

## Progres
- [x] S01  - [x] S02  - [x] S03  - [x] S04  - [x] S05
- Catatan S01: `--dot-grid` mode gelap (#3A3431) ditambahkan karena PRD tidak mencantumkannya.
- [x] S06  - [x] S07  - [x] S08  - [x] S09  - [x] S10
- Catatan S07: `FlowStep` menambah field `code` agar kode gambar (`B05.1`) tetap melekat saat urutan berubah.
- Catatan S08: tombol Delete untuk folder dicegah agar penghapusan selalu lewat dialog (anak tidak menjadi yatim).
- [x] S11  - [x] S12  - [x] S13  - [x] S14  - [x] S15
- [x] S16  - [x] S17  - [x] S18  - [ ] S19
- Catatan S18: `--text-muted` mode terang digelapkan ke #6F6862 dan token `--warning` ditambahkan agar semua teks ≥ 4,5:1.
