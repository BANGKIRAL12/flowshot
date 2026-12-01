# PRD - FlowShot (nama sementara)
Versi: 1.0 | Tanggal: 1 Desember 2026 | Status: Disetujui (menunggu persetujuan akhir PRD)

## 1. Ringkasan
FlowShot adalah aplikasi web (SPA statis, tanpa backend) berupa canvas kosong tak terbatas untuk menyusun screenshot/video dari aplikasi yang ingin ditiru. Gambar/video diletakkan dalam block, dihubungkan panah menjadi diagram alur, dikelompokkan dalam folder, lalu diekspor sebagai **satu file HTML mandiri** yang berisi semua media dan struktur teks sehingga AI dapat memahami tampilan sekaligus alur untuk perencanaan, coding, dan cloning.

Tujuan terukur:
- Pengguna dapat menyusun flow 20 layar (block, panah, folder) dalam < 10 menit.
- Ekspor HTML tunggal terbuka offline dan memuat 100% media, ID, judul, deskripsi, dan relasi panah.
- AI dapat menyebut setiap layar lewat ID tetap (mis. `B03.2`) dan menelusuri alur dari teks saja.
- Seluruh data tetap di browser pengguna (tanpa upload ke server).

## 2. Pengguna & Kasus Penggunaan
**Persona:** vibe coder / developer yang meniru atau mempelajari aplikasi lain dan bekerja dengan AI agent coding.

Kasus penggunaan:
1. Menyusun semua layar aplikasi referensi menjadi peta alur, lalu memberikannya ke AI sebagai satu file.
2. Membuat flow kecil (mis. login: 4 layar) dalam satu Block Flow dengan satu judul dan deskripsi.
3. Mengelompokkan banyak flow ke dalam folder (Onboarding, Checkout, Pengaturan).
4. Merekam video layar fitur, menyimpannya di block; AI membaca frame kunci video.
5. Menyimpan proyek ke file .zip untuk backup atau pindah perangkat.

## 3. Ruang Lingkup
**Dalam lingkup (MVP):** canvas pan/zoom, control panel melayang, Block Tunggal, Block Flow, panah antar-block dengan label, folder, impor gambar/video, ekstraksi frame video, undo/redo, multi-select, snap/grid, pintasan keyboard, tema terang/gelap, autosave lokal, daftar proyek, simpan/muat proyek .zip, ekspor HTML tunggal, opsi ekspor (kualitas, video, cakupan folder), ekspor Markdown + gambar, tag block, pencarian block, virtualisasi + thumbnail, PWA offline, minimap, estimasi ukuran ekspor, pratinjau media.

**Di luar lingkup (agent DILARANG mengerjakan):**
- Backend, akun/login, sinkronisasi cloud, kolaborasi real-time.
- Analisis gambar oleh AI di dalam aplikasi (aplikasi hanya menyusun dan mengekspor).
- Penomoran urutan otomatis, anotasi pada gambar, auto-layout, menggabungkan Block Tunggal jadi Flow.
- Tes otomatis, ekspor PDF/PNG canvas, impor dari Figma, dukungan layar ponsel (< 768 px) untuk mengedit.
- Menambah dependensi di luar stack bagian 6 tanpa persetujuan pengguna.

**Rencana lanjutan:** tes otomatis (Vitest) untuk fungsi murni ekspor/urutan, anotasi gambar, auto-layout, gabung jadi Flow, navigasi keyboard antar block, alt text otomatis.

## 4. Persyaratan Fungsional

Konvensi umum: kode tampilan block `F1, F2…` (folder), `B01, B02…` (block), gambar dalam block `B01.1, B01.2…`, frame video `B03.f1…`. Kode ditetapkan otomatis saat dibuat, **tidak dipakai ulang** setelah dihapus, dan dapat dilihat di panel properti.

### FR-01 Canvas tak terbatas — Must
Canvas pan (drag latar / Space+drag / scroll) dan zoom (Ctrl+scroll, pinch, tombol) tanpa batas area praktis; zoom 5%–400%; latar titik-titik grid.
- Given canvas terbuka, When pengguna Ctrl+scroll, Then zoom berpusat pada kursor dan angka zoom di toolbar ikut berubah.
- Given zoom 100%, When menekan "Fit to content", Then seluruh block terlihat dengan margin 10%.
- Edge: canvas kosong → tampil petunjuk "Tarik gambar ke sini atau tekan +"; fit-to-content pada canvas kosong tidak melakukan apa pun.

### FR-02 Control panel melayang — Must
Toolbar pil di atas tengah: Tambah Block Tunggal, Tambah Block Flow, Tambah Folder, mode Pilih/Tangan, Undo, Redo, Zoom −/%/+, Fit-to-content, Cari, Ekspor, indikator "Tersimpan", Pengaturan.
- Given toolbar, When pengguna menekan "Tambah Block Tunggal", Then block kosong muncul di tengah viewport dan langsung terpilih dengan judul dalam mode edit.
- Edge: semua tombol punya `aria-label` + tooltip; Undo/Redo nonaktif saat riwayat kosong.

### FR-03 Block Tunggal — Must
Satu gambar **atau** satu video + judul + deskripsi (judul dan deskripsi opsional).
- Given block tunggal kosong, When file gambar dijatuhkan ke block, Then gambar tampil sebagai thumbnail dengan rasio asli (lebar block 280 px).
- Given block berisi media, When pengguna mengganti judul, Then perubahan tersimpan otomatis dan tampil di panel folder.
- Edge: block tanpa media tetap valid (placeholder "Belum ada media"); judul kosong tampil "Tanpa judul" (di ekspor: "(tanpa judul)").

### FR-04 Block Flow — Must
Beberapa gambar (langkah) berderet dengan panah otomatis antar gambar, **satu** judul dan **satu** deskripsi untuk seluruh block. Tiap langkah punya label opsional (maks 60 karakter). Urutan dapat diubah dengan drag (HTML5 drag & drop, kelas `nodrag`) atau tombol ◀ ▶ di panel properti. Hanya gambar (bukan video) di Block Flow.
- Given Block Flow, When 3 gambar dijatuhkan sekaligus, Then ketiganya menjadi langkah 1–3 berurutan sesuai urutan file, dengan panah di antaranya.
- Given langkah 2, When digeser ke posisi 1, Then kode gambar tetap (`B05.2` tetap milik gambar yang sama) tetapi urutan tampil dan urutan di ekspor berubah.
- Edge: tampil maksimal 4 gambar per baris (thumbnail 160 px), lalu pindah baris; hapus langkah terakhir menyisakan block kosong yang valid.

### FR-05 Panah antar-block + label — Must
Tarik dari handle (4 sisi block) ke block lain → panah lengkung warna secondary dengan ujung segitiga. Panah menempel dan mengikuti block saat digeser. Klik dua kali panah untuk mengisi label (maks 60 karakter). Panah dapat dipilih dan dihapus.
- Given dua block, When pengguna menarik dari handle block A ke block B, Then panah A→B terbentuk dan muncul di "Keluar" A dan "Masuk dari" B pada ekspor.
- Given panah berlabel, When block digeser, Then panah dan label ikut bergerak.
- Edge: tidak boleh panah ke block yang sama (self-loop); tidak boleh dua panah A→B yang identik; panah antar-folder diizinkan; menghapus block menghapus panah terkait; panah boleh menyambung ke Folder? **Tidak** (hanya antar block).

### FR-06 Folder — Must
Folder = kontainer berbingkai putus-putus di canvas (dapat di-resize) dengan judul dan deskripsi; berisi Block Tunggal dan Block Flow (tidak bersarang). Memindahkan folder memindahkan isinya. Menjatuhkan block ke area folder memasukkannya; menyeretnya keluar mengeluarkannya.
- Given block di luar folder, When digeser hingga pusat block berada di dalam folder lalu dilepas, Then block menjadi anak folder dan tampil di panel folder di bawah folder itu.
- Given folder berisi block, When folder dihapus, Then dialog menawarkan "Hapus folder saja" (anak keluar ke canvas) atau "Hapus beserta isi".
- Edge: folder kosong valid; ukuran folder tidak mengecil lebih kecil dari isinya saat di-resize.

### FR-07 Impor gambar — Must
Sumber: drag-drop file, file picker, paste (Ctrl+V). Format: PNG, JPEG, WebP, GIF (frame pertama), AVIF bila didukung browser. Maks 25 MB per file. Saat impor: simpan blob asli, buat thumbnail 480 px (sisi terpanjang), simpan lebar/tinggi.
- Given canvas, When 3 gambar dijatuhkan di area kosong, Then terbentuk 3 Block Tunggal berderet horizontal dengan jarak 40 px mulai dari titik jatuh.
- Given Block Flow, When gambar dijatuhkan ke block, Then ditambahkan sebagai langkah terakhir.
- Given Block Tunggal kosong, When gambar dijatuhkan, Then mengisi block itu; jika sudah berisi, Then membuat block baru di dekatnya.
- Edge: file bukan gambar/video → toast "Format tidak didukung"; file > batas → toast dengan nama file; paste tanpa gambar di clipboard diabaikan.

### FR-08 Impor video + frame kunci — Must
Format: MP4, WebM, MOV (sesuai dukungan browser). Maks 300 MB per file. Saat impor: simpan blob, ekstrak **8 frame** berjarak merata (via `<video>` + canvas), simpan sebagai aset `frame` dengan timestamp, thumbnail dari frame pertama. Video hanya untuk Block Tunggal. Klik thumbnail memutar video di pratinjau.
- Given video valid, When dijatuhkan ke canvas, Then Block Tunggal terbentuk dengan thumbnail dan ikon video, dan 8 frame tersimpan.
- Edge: video tidak bisa di-decode → toast "Video tidak dapat dibaca browser (coba MP4/H.264)" dan tidak ada block dibuat; video < 1 detik menghasilkan frame lebih sedikit sesuai durasi (min 1).

### FR-09 Seleksi & operasi block — Must
Klik = pilih; Shift+klik / kotak seleksi = multi-select; geser banyak sekaligus; Hapus; Duplikat (Ctrl+D, aset dibagi bukan digandakan); menu klik kanan: Duplikat, Hapus, Masukkan ke folder / Keluarkan dari folder.
- Given 3 block terpilih, When Delete ditekan, Then ketiganya dan panah terkait terhapus dalam satu langkah undo.
- Edge: duplikat mendapat kode baru; panah tidak ikut diduplikasi kecuali kedua ujungnya ikut terpilih.

### FR-10 Undo/redo — Must
Ctrl+Z / Ctrl+Shift+Z (dan Ctrl+Y). Riwayat 100 langkah, hanya struktur (node, edge, teks, posisi), disimpan di memori. Satu geseran = satu langkah; pengetikan teks digabung per field per fokus.
- Given block baru digeser lalu dihapus, When Undo dua kali, Then block kembali ke posisi sebelum digeser.
- Edge: riwayat hilang saat tab dimuat ulang (wajar); aset yatim dibersihkan hanya saat proyek dibuka.

### FR-11 Snap & grid — Must
Pengaturan: grid titik tampil/sembunyi, snap ke grid 16 px nyala/mati (bawaan: mati), garis bantu penyelarasan antar-block saat menggeser.
- Given snap nyala, When block digeser, Then posisi akhir kelipatan 16 px.

### FR-12 Pintasan keyboard — Must
Space+drag = geser canvas; V = pilih; H = tangan; Delete/Backspace = hapus; Ctrl+D = duplikat; Ctrl+Z/Shift+Z = undo/redo; Ctrl+K = cari; Ctrl+E = ekspor; Ctrl+0 = fit-to-content; Ctrl+= / Ctrl+- = zoom; Esc = batal/tutup. Pintasan tidak aktif saat fokus di input teks.

### FR-13 Tema — Must
Terang (bawaan), Gelap, Ikuti sistem; tersimpan di `localStorage` (hanya pengaturan kecil).
- Given tema Gelap dipilih, When aplikasi dimuat ulang, Then tema Gelap dipakai tanpa kilatan terang.

### FR-14 Autosave lokal — Must
Perubahan disimpan ke IndexedDB (Dexie) dengan debounce 800 ms, serta dipaksa saat `visibilitychange`/`pagehide`. Indikator "Menyimpan…/Tersimpan". Aplikasi meminta `navigator.storage.persist()`.
- Given pengguna menggeser block lalu menutup tab, When membuka proyek lagi, Then posisi terakhir pulih.
- Edge: kuota penuh / error tulis → toast merah "Penyimpanan penuh, ekspor proyek (.zip) lalu hapus proyek lama" dan indikator berubah ke "Gagal menyimpan"; peringatan dini saat sisa kuota < 10% (`navigator.storage.estimate`).

### FR-15 Daftar proyek — Must
Beranda: kartu proyek (thumbnail dari media pertama, nama, tanggal ubah), Proyek baru, Impor .zip, ganti nama, duplikat, hapus (dengan konfirmasi). Routing hash: `#/` dan `#/p/<id>`.
- Given beranda, When "Proyek baru" ditekan dan nama diisi, Then proyek dibuat dan editor terbuka dengan canvas kosong.
- Edge: nama kosong → "Proyek tanpa nama"; hapus proyek menghapus semua aset terkait.

### FR-16 Simpan/muat proyek (.zip) — Must
Ekspor: `project.json` (versi skema, meta, node, edge, manifes aset) + `media/<assetId>.<ext>` (blob asli, termasuk frame). Impor selalu membuat **proyek baru** (tidak menimpa).
- Given proyek dengan 10 gambar, When disimpan lalu diimpor di browser lain, Then proyek identik (posisi, teks, panah, kode) terbentuk.
- Edge: `schemaVersion` lebih baru dari yang dikenal → tolak dengan pesan jelas; zip rusak/tanpa `project.json` → toast galat.

### FR-17 Ekspor HTML tunggal — Must
Menghasilkan satu file `.html` mandiri (tanpa JavaScript wajib, tanpa permintaan jaringan) dengan struktur tetap (lihat bagian 8.4): kepala ringkasan, cara baca untuk AI, peta navigasi, daftar isi, isi per folder → block (judul, deskripsi, tag, gambar bertanam `data:` URI dengan ID dan caption, panah masuk/keluar), blok `<script type="application/json" id="flow-data">` berisi struktur tanpa gambar. Semua teks pengguna di-escape.
- Given proyek dengan 2 folder, 6 block, 5 panah, When mengekspor, Then file terbuka offline dan setiap block muncul tepat satu kali dengan ID, judul, deskripsi, dan gambar; setiap panah muncul di Peta Navigasi dan di "Keluar"/"Masuk dari" block terkait.
- Given judul berisi `<script>alert(1)</script>`, When diekspor, Then tampil sebagai teks biasa dan tidak mengeksekusi apa pun.
- Edge: block tanpa media tetap ditulis dengan catatan "(tanpa media)"; proyek kosong → tombol Ekspor nonaktif.

### FR-18 Opsi ekspor & estimasi ukuran — Must
Dialog Ekspor: format (HTML / Markdown+gambar), cakupan (Semua / satu folder / block terpilih), kualitas gambar (Rendah: sisi maks 800 px, JPEG 0,60 — Sedang [bawaan]: 1280 px, 0,75 — Tinggi: 1920 px, 0,85), sertakan video asli (bawaan mati; frame kunci **selalu** disertakan). Menampilkan perkiraan ukuran (piksel hasil resize × faktor 0,18/0,30/0,45 byte per piksel + ukuran video bila dicentang); kuning ≥ 20 MB, merah ≥ 50 MB dengan konfirmasi tambahan. Progres per aset; proses dipecah agar UI tetap responsif dan dapat dibatalkan.
- Given kualitas Rendah dipilih, When dibandingkan dengan Tinggi, Then estimasi ukuran Rendah lebih kecil dan gambar hasil ekspor tidak melebihi 800 px pada sisi terpanjang.
- Edge: gambar transparan diberi latar putih saat dikonversi JPEG; gambar lebih kecil dari batas tidak diperbesar.

### FR-19 Ekspor Markdown + gambar — Must
Menghasilkan `.zip`: `flow.md` (struktur sama dengan HTML dalam Markdown), `flow.json`, `images/<kode>.jpg`, `frames/<kode>.jpg`, dan `videos/<kode>.<ext>` bila dicentang. Memakai opsi kualitas dan cakupan yang sama.
- Given ekspor Markdown, When zip dibuka, Then setiap gambar dirujuk di `flow.md` dengan path relatif yang valid.

### FR-20 Tag block — Should
Tiap block punya 0–10 tag teks bebas (maks 24 karakter), diinput sebagai chip (Enter/koma). Tampil di block, panel properti, pencarian, dan ekspor (`data-tags`).
- Edge: tag duplikat (tanpa membedakan huruf besar/kecil) diabaikan.

### FR-21 Pencarian block — Should
Ctrl+K membuka dialog; pencarian substring tanpa membedakan huruf besar/kecil dan aksen pada kode, judul, deskripsi, tag, label langkah. Hasil maks 20, Enter/klik = canvas terbang ke block (zoom ≥ 100%) dan memilihnya.
- Given kata "login", When mengetik, Then block berjudul/ber-tag "Login" muncul dalam < 100 ms untuk 500 block.
- Edge: tanpa hasil → "Tidak ada block yang cocok".

### FR-22 Performa canvas — Must
Hanya elemen di viewport yang dirender (`onlyRenderVisibleElements`); canvas memakai thumbnail 480 px, media asli hanya di pratinjau dan ekspor; object URL di-cache dan di-revoke saat tidak dipakai.
- Given 150 block (±300 gambar), When pan/zoom, Then ≥ 50 fps pada laptop kelas menengah.

### FR-23 PWA offline — Should
Dapat dipasang dan seluruh app shell berjalan offline (precache oleh `vite-plugin-pwa`); pembaruan versi menampilkan toast "Versi baru tersedia — muat ulang".
- Given aplikasi sudah dibuka sekali online, When perangkat offline, Then aplikasi dan semua proyek tetap dapat dibuka dan diedit.

### FR-24 Minimap — Could
Minimap React Flow di kanan bawah (dapat disembunyikan di Pengaturan), warna block mengikuti tipe.

### FR-25 Pratinjau media — Should
Klik dua kali gambar/video membuka modal pratinjau ukuran penuh (media asli), navigasi ◀ ▶ antar-langkah pada Block Flow, Esc menutup; video diputar dengan kontrol bawaan dan daftar frame kunci.

## 5. Alur Pengguna
Alur utama:
1. Buka aplikasi → Beranda proyek → "Proyek baru" → isi nama.
2. Di editor, jatuhkan screenshot ke canvas → terbentuk Block Tunggal.
3. Beri judul dan deskripsi (klik teks pada block atau lewat panel properti).
4. Untuk flow kecil: "Tambah Block Flow" → jatuhkan beberapa gambar → atur urutan, label langkah, judul, dan deskripsi.
5. Buat Folder → seret block ke dalamnya.
6. Tarik panah dari handle block ke block lain; klik dua kali panah untuk label.
7. (Opsional) tambah tag, cari dengan Ctrl+K.
8. Ekspor → pilih format, cakupan, kualitas → lihat estimasi → Ekspor → file terunduh.
9. Berikan file HTML ke AI ("pelajari alur ini dan buat rencana/clone-nya").

Alur cadangan: menu proyek → Simpan .zip; di perangkat lain Beranda → Impor .zip.

## 6. Arsitektur & Stack

| Lapisan | Teknologi | Versi (pin) | Alasan |
|---|---|---|---|
| Runtime | Node.js | 22.12+ | Syarat minimum Vite 8 dan plugin React |
| UI | React + React DOM | ^19.3.1 | Pilihan pengguna |
| Build | Vite | ^8.4.0 | SPA statis, dev server cepat |
| Plugin React | @vitejs/plugin-react | ^6.3.0 | Pasangan resmi Vite 8 (Oxc, tanpa Babel) |
| Bahasa | TypeScript | ^7.0.2 | Stabil; cadangan ^6.0.3 bila ada masalah tooling |
| Canvas & panah | @xyflow/react | ^13.0.3 | Pan/zoom, drag, edge, minimap, node kustom, parent/child |
| State | Zustand | ^5.1.0 | Ringan; project store + history + UI |
| Penyimpanan | Dexie | ^4.4.7 | IndexedDB untuk proyek dan blob |
| Zip | JSZip | ^3.10.2 | Proyek .zip dan ekspor Markdown |
| Styling | tailwindcss + @tailwindcss/vite | ^4.3.5 | Token desain via CSS variables |
| Ikon | lucide-react | ^1.85.0 | Ikon toolbar |
| PWA | vite-plugin-pwa | ^2.0.0 | Offline dan instal |
| PWA (peer) | workbox-build, workbox-window | ^7.4.1 | Peer dependency vite-plugin-pwa |
| Tipe | @types/react, @types/react-dom | ^19 | Dibutuhkan React Flow |
| Tipe (dev) | @types/node | ^22 (sama dengan mayor Node) | Hanya untuk konfigurasi alias di `vite.config.ts` |

Tanpa library tambahan: kompresi gambar, ekstraksi frame, dan perakit HTML memakai Canvas API, `<video>`, dan kode sendiri. Font DM Sans dan IBM Plex Mono di-self-host sebagai file woff2 di `public/fonts/` (lisensi OFL), bukan dari CDN, agar offline. Routing memakai hash sederhana buatan sendiri (tanpa react-router).

Diagram komponen:
```mermaid
graph TD
  UI[React UI: Home / Editor / Dialog] --> Store[Zustand: project, history, ui]
  UI --> RF[React Flow: nodes, edges, minimap]
  Store --> Repo[db/repo.ts]
  Repo --> DB[(IndexedDB via Dexie)]
  UI --> Import[features/import: gambar, video, frame]
  Import --> Repo
  Store --> Export[features/export: order, compress, html, markdown, zip]
  Repo --> Export
  Export --> File[(file .html / .zip)]
```

Catatan kompatibilitas: Node ≥ 22.12 wajib; `@xyflow/react` memerlukan `@types/react` dan `@types/react-dom`; plugin React 6 memakai Oxc sehingga tidak perlu Babel; ikuti urutan instal peer PWA.

## 7. Struktur Proyek & Konvensi

```
flowshot/
├─ AGENTS.md            # konteks agent (dibuat di Step 0)
├─ PRD.md  PLAN.md
├─ index.html
├─ vite.config.ts  tsconfig.json  package.json
├─ public/
│  ├─ fonts/            # woff2 DM Sans, IBM Plex Mono
│  └─ icons/            # ikon PWA
└─ src/
   ├─ main.tsx  App.tsx
   ├─ app/              # router hash, layout, toast
   ├─ db/               # db.ts (skema Dexie), repo.ts (CRUD, GC aset)
   ├─ store/            # projectStore.ts, historyStore.ts, uiStore.ts
   ├─ features/
   │  ├─ home/          # daftar proyek
   │  ├─ canvas/        # CanvasView, Toolbar, FolderPanel, PropertiesPanel,
   │  │                 # nodes/{SingleNode,FlowNode,FolderNode}.tsx, edges/FlowEdge.tsx
   │  ├─ import/        # image.ts, video.ts, thumbnails.ts
   │  ├─ export/        # order.ts, compress.ts, estimate.ts, html.ts, markdown.ts, zip.ts, ExportDialog.tsx
   │  ├─ search/        # SearchDialog.tsx, match.ts
   │  ├─ preview/       # PreviewModal.tsx
   │  └─ settings/      # SettingsDialog.tsx
   ├─ lib/              # ids.ts, escapeHtml.ts, hotkeys.ts, objectUrls.ts, format.ts
   ├─ styles/           # index.css (token), fonts.css
   └─ types/            # model.ts
```

Konvensi:
- TypeScript `strict: true`; tanpa `any`; komponen fungsional; ekspor bernama (named export) kecuali `App`.
- Alias impor `@/` → `src/`. Fitur hanya mengimpor dari `lib`, `store`, `db`, `types`, dan antar-fitur lewat file publik (`index.ts`) masing-masing.
- Penamaan: komponen `PascalCase.tsx`, modul `camelCase.ts`, kode model `kebab`/ID seperti di bagian 8.
- State: struktur canvas (node, edge, viewport) hidup di `projectStore`; React Flow dikontrol (`nodes`, `edges`, `onNodesChange`, `onEdgesChange`, `onConnect`); riwayat undo berupa snapshot struktur (tanpa blob).
- Blob/aset **tidak** disimpan di Zustand; hanya `assetId`. Gambar dimuat lewat object URL ber-cache (`lib/objectUrls.ts`).
- Penanganan error: operasi I/O dibungkus try/catch dan melapor lewat toast; tidak ada `console.error` tanpa pesan ke pengguna untuk kegagalan yang terlihat.
- Elemen interaktif di dalam node memakai kelas `nodrag` (dan `nowheel` bila perlu).
- Semua string UI Bahasa Indonesia. Aturan wajib agent: jangan menambah dependensi tanpa izin; jangan menyimpan data proyek di `localStorage`; jangan memuat sumber daya dari jaringan saat runtime; jangan menambah fitur di luar bagian 3.
- Environment variable: tidak ada.
- Skrip `package.json`: `dev`, `build` (`tsc --noEmit && vite build`), `preview`.

## 8. Model Data

### 8.1 Basis data (Dexie, `FlowShotDB` versi 1)
| Tabel | Kunci & indeks | Field |
|---|---|---|
| `projects` | `id` (uuid), `updatedAt` | `name`, `createdAt`, `updatedAt`, `coverAssetId?`, `schemaVersion` |
| `docs` | `projectId` (PK) | `nodes: AppNode[]`, `edges: AppEdge[]`, `viewport {x,y,zoom}`, `counters {folder, block}` |
| `assets` | `id`, `projectId`, `[projectId+kind]`, `parentAssetId` | `kind: 'image'\|'video'\|'frame'`, `mime`, `name`, `size`, `width`, `height`, `duration?`, `ts?` (detik, untuk frame), `parentAssetId?` (frame → video), `blob`, `thumb?` (Blob 480 px) |

Aturan: hapus proyek → hapus `docs` dan semua `assets` dengan `projectId` tersebut dalam satu transaksi. Saat proyek dibuka: aset yang tidak dirujuk node mana pun (termasuk `steps` dan frame turunan video) dihapus (GC aset yatim).

### 8.2 Tipe node dan edge
```ts
type Tag = string;
type BaseData = { code: string; title: string; description: string; tags: Tag[] };

// node.type = 'folder' | 'single' | 'flow'
type FolderData = BaseData;                                  // + width/height di node.style
type SingleData = BaseData & { mediaKind: 'image' | 'video' | null; assetId: string | null; frameAssetIds: string[] };
type FlowData   = BaseData & { steps: { id: string; assetId: string; label: string }[] };

// node: { id: uuid, type, position, parentId?: folder id, data }
// edge: { id: uuid, source: blockId, target: blockId, sourceHandle, targetHandle, data: { label: string } }
```
Relasi: `parentId` menunjuk folder; `steps[].assetId` dan `assetId` menunjuk `assets.id`; frame video dirujuk lewat `frameAssetIds` (diurutkan menurut `ts`). `counters` menjamin kode tidak dipakai ulang.

### 8.3 Validasi
- Judul ≤ 80 karakter; deskripsi ≤ 2000; label panah/langkah ≤ 60; tag ≤ 10 per block, ≤ 24 karakter.
- Edge: `source ≠ target`; tidak ada duplikat `(source, target)`; hanya antar `single`/`flow`.
- Folder tidak bersarang; block hanya punya satu `parentId`.
- Gambar ≤ 25 MB; video ≤ 300 MB.

### 8.4 Spesifikasi berkas ekspor HTML (inti produk)
Urutan block dalam ekspor: urutan topologis (algoritma Kahn) atas panah, tie-break posisi kiri ke kanan lalu atas ke bawah; bila ada siklus, sisa block diurutkan menurut posisi. Folder diurutkan menurut posisi; block tanpa folder masuk bagian "Tanpa folder" di akhir.

```
<!doctype html><html lang="id"><head> meta charset, <title>FlowShot — {nama proyek}</title>, <meta name="generator">, <style> CSS ringan inline (font sistem), ramah cetak </head>
<body>
 <header>  <h1>{nama}</h1> + ringkasan: tanggal ekspor, jumlah folder / block / gambar / panah, kualitas gambar, cakupan </header>
 <section id="cara-baca"> 5 baris petunjuk untuk AI: arti ID (F, B, B01.1, B03.f1), arti "Keluar/Masuk dari", urutan baca, bahwa gambar adalah screenshot aplikasi referensi </section>
 <section id="peta-navigasi">
    daftar teks: "B01 Login → B02 Beranda [label]"  +  <pre class="mermaid"> graph LR ... </pre> (teks biasa bila Mermaid tidak dimuat) </section>
 <nav id="daftar-isi"> daftar bertingkat Folder → Block dengan tautan #id </nav>
 <section id="F1" data-type="folder"><h2>F1 · {judul}</h2><p>{deskripsi}</p>
   <article id="B01" data-type="single|flow" data-tags="a,b">
      <h3>B01 · {judul}</h3><p>{deskripsi}</p>
      <figure id="B01.1"><img alt="B01.1 {judul}" src="data:image/jpeg;base64,..."><figcaption>B01.1 — {label langkah}</figcaption></figure>   (Flow: <ol> berisi figure berurutan, "lalu →")
      video: figure frame B03.f1…f8 dengan "(00:02.4)"  +  <video controls src="data:..."> hanya bila dicentang
      <p class="masuk">Masuk dari: B00 "label"</p><p class="keluar">Keluar: → B02 "label"</p>
   </article> ... </section>
 <script type="application/json" id="flow-data"> {proyek, folders[], blocks[{code,type,title,description,tags,folder,order,steps[{code,label}],frames[{code,ts}]}], edges[{from,to,label}]} — tanpa data gambar </script>
</body></html>
```
Aturan: semua teks pengguna di-escape (`& < > " '`); tanpa `<script>` eksekusi; tanpa URL eksternal; berkas dirakit sebagai `Blob` dari potongan string (bukan satu string raksasa) untuk menghemat memori.

### 8.5 Berkas proyek .zip
`project.json` = `{ schemaVersion: 1, project, doc, assets: [{id, kind, mime, name, width, height, duration?, ts?, parentAssetId?, file}] }` + `media/<assetId>.<ext>`. Impor membuat `id` proyek baru dan memetakan ulang `assetId`.

## 9. API / Antarmuka
Tidak ada API jaringan. Antarmuka internal utama (fungsi layanan, semua `async`):
- `repo.createProject(name)`, `repo.listProjects()`, `repo.saveDoc(projectId, doc)`, `repo.loadDoc(projectId)`, `repo.deleteProject(id)`, `repo.addAsset(projectId, asset)`, `repo.gcOrphanAssets(projectId)`.
- `importImage(file)`, `importVideo(file)` → `{ assetId, frameAssetIds? }`; melempar `ImportError` (kode: `UNSUPPORTED`, `TOO_LARGE`, `DECODE_FAILED`).
- `buildHtmlExport(projectId, options, onProgress, signal)` → `Blob`; `buildMarkdownZip(...)` → `Blob`; `buildProjectZip(projectId)` → `Blob`; `importProjectZip(file)` → `projectId` (kode galat: `BAD_ZIP`, `NO_MANIFEST`, `NEWER_SCHEMA`).
- `estimateExportSize(projectId, options)` → `{ bytes, level: 'ok'|'warn'|'danger' }`.

## 10. Desain UI/UX

**Gaya:** Kertas Hangat — terang krem, hangat, ramah.

**Token (mode terang):** `--bg #FAF7F2`, `--surface #FFFFFF`, `--surface-2 #F3EEE6`, `--border #E7DFD3`, `--text #292524`, `--text-muted #78716C`, `--primary #D97706`, `--on-primary #292524` (teks di atas tombol primer memakai gelap, bukan putih, demi kontras 4,5:1), `--secondary #0F766E`, `--accent #BE123C`, `--dot-grid #E0D8CB`.
**Mode gelap:** `--bg #1C1917`, `--surface #292524`, `--surface-2 #332E2B`, `--border #44403C`, `--text #F5F0E8`, `--text-muted #A8A29E`, `--primary #F59E0B` (`--on-primary #1C1917`), `--secondary #2DD4BF`, `--accent #FB7185`.
**Tipografi:** UI DM Sans 400/500/700; kode, ID, label panah IBM Plex Mono; skala 12/14/16/20/28 px; judul block 16 px medium, deskripsi 14 px muted.
**Bentuk & jarak:** radius block 16 px, toolbar 24 px (pil), tombol 10 px, thumbnail 8 px; spasi kelipatan 4 px; bayangan `0 2px 8px rgba(120,80,20,.08)`; terpilih = cincin `--primary` 2 px. Panah: kurva bezier 2 px `--secondary`, ujung segitiga tertutup, label dalam pil mono kecil.

**Layar & layout:**
1. **Beranda proyek** — header (logo, "Proyek baru", "Impor"), grid kartu proyek; keadaan kosong: ilustrasi sederhana + ajakan membuat proyek.
2. **Editor canvas** — seluruh layar = canvas berlatar titik; kontrol melayang: toolbar pil (atas tengah), panel folder kiri (kartu mengambang, dapat dilipat, pohon Folder → Block, klik = terbang ke lokasi), panel properti kanan (muncul saat ada pilihan: judul, deskripsi, tag, kode, urutan langkah, tombol hapus), minimap kanan bawah.
3. **Dialog ekspor** — modal tengah: format, cakupan, kualitas, sertakan video, estimasi ukuran berwarna, progres, tombol Ekspor (primer) dan Batal.
4. **Dialog pencarian** (Ctrl+K) — input besar + daftar hasil dengan kode, judul, cuplikan.
5. **Pengaturan** — tema, tampil grid, snap, tampil minimap.
6. **Pratinjau media** — modal gelap layar penuh.

**Komponen utama:** SingleNode (media di atas, judul dan deskripsi di bawah, handle 4 sisi), FlowNode (baris gambar kecil berpanah, judul dan deskripsi di bawah, dropzone), FolderNode (bingkai putus-putus + tab nama + resize), FlowEdge (bezier berlabel), Toolbar, FolderPanel, PropertiesPanel, Toast, Dialog.

**State UI:** loading proyek (skeleton kartu/canvas), kosong (petunjuk di canvas dan beranda), error (toast merah dengan tindakan), proses ekspor (progres + batal), sedang menyimpan/tersimpan/gagal.
**Responsif:** desktop-first ≥ 1024 px; 768–1023 px panel samping menjadi overlay; < 768 px editor menampilkan pesan "Gunakan layar lebih besar untuk mengedit" (beranda tetap dapat dipakai).
**Aksesibilitas:** kontras teks ≥ 4,5:1; fokus terlihat (cincin primer); semua kontrol dapat dijangkau keyboard dengan `aria-label`; dialog menjebak fokus dan menutup dengan Esc; `prefers-reduced-motion` mematikan animasi terbang canvas.

## 11. Persyaratan Non-Fungsional
- **Performa:** pan/zoom ≥ 50 fps dengan 150 block; buka proyek 100 aset < 2 dtk; JS awal ≤ 350 KB gzip; autosave tidak memblokir UI (> 50 ms per tugas dihindari); ekspor 100 gambar kualitas Sedang < 15 dtk dengan UI tetap responsif.
- **Keamanan & privasi:** semua pemrosesan lokal; tanpa telemetri, tanpa request jaringan saat runtime selain berkas aplikasi sendiri; teks pengguna selalu di-escape pada ekspor; berkas ekspor tidak memuat skrip yang dapat dieksekusi.
- **Aksesibilitas:** lihat bagian 10.
- **Kompatibilitas:** Chrome/Edge 2 versi terakhir, Firefox 2 versi terakhir, Safari 17+; desktop utama, tablet didukung terbatas.
- **Offline:** penuh setelah muat pertama (FR-23).
- **i18n:** hanya Bahasa Indonesia; string dikumpulkan di satu modul `lib/strings.ts` agar mudah diterjemahkan kelak.

## 12. Pengujian
Tes otomatis tidak termasuk MVP (lihat Rencana lanjutan). Strategi: `tsc --noEmit` dan `vite build` harus lulus di setiap step; verifikasi manual dengan skenario kritis di bawah, dijalankan di Chrome dan satu browser lain (Firefox/Safari).

Skenario kritis:
1. Buat proyek → jatuhkan 5 gambar → tutup tab → buka lagi: semuanya pulih.
2. Block Flow: 4 gambar, ubah urutan, label langkah, ekspor: urutan di HTML sesuai.
3. Tarik panah A→B, ubah label, geser block, hapus block B: panah ikut bergerak lalu hilang.
4. Folder: masukkan/keluarkan block, hapus folder (kedua opsi).
5. Video 30 detik: 8 frame terbentuk; ekspor tanpa dan dengan video asli.
6. Ekspor HTML → buka offline di tab baru: semua media tampil; judul berisi HTML ter-escape.
7. Ekspor Markdown zip: path gambar valid.
8. Simpan .zip → impor: proyek identik (kode, panah, folder).
9. Undo/redo setelah hapus banyak block.
10. Mode offline (PWA terpasang): buka dan edit tanpa jaringan.
11. Peringatan kuota/ukuran ekspor muncul sesuai ambang.

## 13. Deploy & Operasional
- **Hosting:** situs statis gratis (asumsi: Cloudflare Pages; Netlify atau GitHub Pages setara — untuk GitHub Pages atur `base` di Vite).
- **CI/CD:** deploy otomatis dari git push; perintah build `npm run build`, direktori keluaran `dist`.
- **Environment:** satu (produksi); tidak ada variabel lingkungan.
- **Monitoring:** tidak ada (tanpa telemetri).
- **Backup:** tanggung jawab pengguna lewat Simpan proyek (.zip); aplikasi mengingatkan saat kuota hampir penuh.

## 14. Risiko, Asumsi, Pertanyaan Terbuka

| Risiko | Dampak | Mitigasi |
|---|---|---|
| Berkas ekspor terlalu besar untuk AI/unggahan | Tidak bisa dipakai | Preset kualitas, estimasi ukuran berwarna, cakupan per folder, video default tidak ikut |
| Browser menghapus penyimpanan (terutama Safari tanpa instal) | Kehilangan proyek | `storage.persist()`, indikator, ajakan backup .zip, PWA |
| Memori besar saat merakit HTML base64 | Tab crash | Rakit dari potongan `Blob`, proses per aset, bisa dibatalkan |
| Codec video (MOV/HEVC) tidak didukung browser | Impor gagal | Pesan jelas menyarankan MP4/H.264 |
| Perilaku folder (parentId/resize) React Flow | Bug posisi | Konversi posisi relatif saat masuk/keluar folder; skenario uji #4 |
| TypeScript 7 baru | Masalah tooling | Cadangan ^6.0.3 |
| Konvensi file konteks agent Antigravity | Konteks tidak terbaca | Diverifikasi di Tahap 7 sebelum menulis Step 0 |

Asumsi yang diambil:
- Nama aplikasi sementara "FlowShot".
- Minimap (FR-24), daftar banyak proyek (FR-15), estimasi ukuran ekspor (FR-18), dan pratinjau media (FR-25) dimasukkan karena sudah ada dalam desain yang disetujui dan murah dibangun, meskipun beberapa awalnya berstatus "Nanti".
- Folder tidak bersarang; video hanya di Block Tunggal; Block Flow hanya gambar.
- Frame video: 8 buah, merata. Batas file: gambar 25 MB, video 300 MB. Ambang ukuran ekspor: 20 MB (kuning), 50 MB (merah).
- Format gambar ekspor: JPEG (kompatibel luas); gambar transparan diberi latar putih.
- Impor .zip selalu membuat proyek baru. Mobile (< 768 px) tidak untuk mengedit.
- File konteks agent: `AGENTS.md` (dikonfirmasi di Tahap 7).

Pertanyaan terbuka: tidak ada.

## 15. Definisi Selesai
- [ ] Semua FR Must lulus kriteria penerimaannya; FR Should/Could berfungsi tanpa regresi.
- [ ] `npm run build` lulus tanpa galat TypeScript.
- [ ] Sebelas skenario kritis (bagian 12) lulus di Chrome dan satu browser lain.
- [ ] Ekspor HTML terbuka offline, memuat semua media, ID, relasi, dan teks ter-escape.
- [ ] Proyek bertahan setelah tab ditutup; simpan/impor .zip menghasilkan proyek identik.
- [ ] Aplikasi dapat dipasang dan berjalan offline.
- [ ] Tema terang/gelap berfungsi; kontras dan fokus keyboard terpenuhi.
- [ ] Tidak ada dependensi di luar bagian 6; tidak ada request jaringan runtime.
- [ ] Ter-deploy di hosting statis dan dapat diakses publik.
