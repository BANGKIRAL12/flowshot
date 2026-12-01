# AGENTS.md - FlowShot
Aplikasi web SPA statis (tanpa backend): canvas tak terbatas untuk menyusun screenshot/video menjadi diagram alur, diekspor sebagai HTML tunggal yang terbaca AI. UI berbahasa Indonesia.

## Sumber kebenaran
- Spesifikasi: PRD.md. Urutan kerja: PLAN.md (S01-S19). Kerjakan satu step per sesi sesuai prompt yang diberikan.
- Jika PRD dan permintaan bertentangan, tanyakan dulu sebelum lanjut.

## Perintah
- npm run dev | npm run build (tsc --noEmit && vite build) | npm run preview
- Build harus lulus sebelum step dianggap selesai.

## Stack (versi pin: PRD bagian 6)
Node 22.12+, React 19, Vite 8, TypeScript 7 (strict), @xyflow/react 13, Zustand 5, Dexie 4, JSZip 3, Tailwind 4, lucide-react, vite-plugin-pwa.

## Konvensi
- Struktur folder dan penamaan: PRD bagian 7. Alias impor `@/` = `src/`.
- Komponen fungsional, named export (kecuali App), tanpa `any`.
- Blob/aset tidak disimpan di Zustand, hanya assetId; gambar dimuat lewat object URL ber-cache.
- Elemen interaktif di dalam node React Flow memakai kelas `nodrag`.
- Warna dan font hanya lewat token CSS di src/styles/index.css (gaya Kertas Hangat). Teks di atas tombol primer memakai --on-primary.
- Semua string UI lewat src/lib/strings.ts (Bahasa Indonesia).
- Kegagalan I/O dilaporkan ke pengguna lewat toast.

## Larangan
- Jangan menambah dependensi di luar PRD bagian 6 tanpa izin pengguna.
- Jangan menyimpan data proyek di localStorage (hanya pengaturan kecil). Jangan memuat sumber daya dari jaringan saat runtime (font di-self-host).
- Jangan membuat backend, login, atau telemetri.
- Jangan mengerjakan fitur di luar step yang diminta atau di luar PRD bagian 3.
- Jangan menulis ulang file besar untuk perubahan kecil; ubah seperlunya.

## Alur tiap step
Baca bagian PRD dan step PLAN yang dirujuk → kerjakan → jalankan build → ringkas perubahan (maks 5 baris) → centang step di PLAN.md → commit dengan pesan yang diminta → berhenti.
