# Panduan mengubah kode Fina

Dokumen ini untuk siapa pun yang akan mengubah kode: di mana menaruh apa, cara memeriksa
perubahan, dan hal yang mudah terlewat. Gambaran aplikasi dan cara menjalankannya ada di
[README](README.md).

## Sebelum mulai

```bash
npm install
cd e2e && npm install && npx playwright install chromium && cd ..
```

Versi lokal (`npm run dev`) memakai database di `firebase-applet-config.json`. Kalau itu database
yang Anda pakai sehari-hari, transaksi yang dicatat saat mencoba adalah transaksi sungguhan. Untuk
mencoba tanpa menyentuh data asli, pakai uji browser (`npm run e2e`), yang berjalan di emulator.

## Di mana menaruh kode

| Jenis perubahan                        | Tempatnya                                                       |
| -------------------------------------- | --------------------------------------------------------------- |
| Rumus, ambang, aturan bisnis           | `src/utils/`, sebagai fungsi murni, dengan test unit            |
| Tampilan sebuah layar atau kartu       | `src/components/`; satu berkas per kartu atau pop up            |
| State dan aksi yang dipakai satu layar | `src/hooks/`                                                    |
| Baca atau tulis Firestore              | `src/services/firestore/`, diekspor lewat `firestoreService.ts` |
| Panggilan ke Gemini                    | `server/routes/`, lewat `server/gemini.ts`                      |
| Siapa boleh membaca atau menulis apa   | `firestore.rules`, dengan uji di `e2e/tests/rules.test.mjs`     |

Tiga aturan yang menjaga kode tetap mudah diubah:

1. **Komponen tidak menghitung.** Angka yang tampil dihitung di `src/utils` dan diuji di
   `test/`. Kalau sebuah angka salah, cukup membaca satu fungsi.
2. **Komponen tidak memanggil Firestore langsung.** Semua lewat `firestoreService.ts`, supaya
   pencatatan Log Aktivitas dan pemeriksaan koneksi tidak terlewat.
3. **Kunci Gemini hanya dibaca di `server/gemini.ts`.** Browser tidak pernah memegang kunci.

Berkas yang diimpor server (`server/` dan `src/utils` yang dipakainya) harus menulis ekstensi
`.ts` di baris impor, karena Node menjalankan `server.ts` langsung tanpa proses build.

## Gaya kode

- Teks yang dibaca pengguna berbahasa Indonesia. Nama variabel dan komentar berbahasa Inggris.
- Komentar menjelaskan alasan, bukan mengulang kode.
- Format diurus Prettier: jalankan `npm run format`, jangan dirapikan dengan tangan.
- Tipe `any` ditolak linter. Untuk data dari luar (jawaban AI, isi cadangan, `catch`), pakai
  `unknown` lalu periksa bentuknya. Pesan galat dibaca dengan `errorMessage()` dari
  `src/utils/errors.ts`.

## Memeriksa perubahan

Jalankan keempatnya sebelum membuat pull request. CI menjalankan hal yang sama.

```bash
npm run format:check   # format
npm run lint           # tipe (tsc) dan aturan kode (oxlint)
npm test               # test unit
npm run e2e            # uji browser dan rules di emulator
```

Tentang linter: proyek ini memakai TypeScript 7, yang belum didukung ESLint, jadi aturannya
dijalankan oxlint (`.oxlintrc.json`). Aturan terpentingnya adalah `react-hooks/exhaustive-deps`.
Kalau sebuah `useEffect` memang sengaja tidak mendaftarkan satu dependensi, matikan aturan di
baris itu dengan komentar yang menyebut alasannya; jangan dimatikan untuk seluruh berkas.

### Menulis uji browser

Tiap berkas di `e2e/tests/` adalah satu skenario yang dibaca dari atas ke bawah. Bagi
skenario dengan `step('...')`: namanya tercetak saat uji berjalan, dan kalau uji berhenti,
baris `Failed during step: ...` menunjukkan bagian mana yang rusak. Pembantu yang sering
dipakai ada di `e2e/helpers.mjs` (`open`, `seed`, `get`, `answerDialog`, `downloadFrom`).

Jam di browser uji dikunci ke `TODAY` (30 November 2026), supaya uji tidak mulai gagal saat
bulan berganti. Tanggal data uji ditulis relatif terhadap tanggal itu.

## Hal yang mudah terlewat

- **Menambah atau mengganti anggota** menyentuh dua tempat yang harus sama: daftar `MEMBERS`
  di `src/utils/members.ts` dan daftar email di `firestore.rules`. Setelah itu rules harus
  diterapkan ulang. Beberapa teks di layar juga menyebut nama: cari "Andi" dan "Sari" di
  `src/`.
- **`firestore.rules` tidak ikut saat Publish.** Setelah berkas itu berubah, terapkan lewat
  agen AI Studio (lihat README). Aturan isi transaksi di rules dicerminkan oleh
  `assertValidTransaction` di `src/utils/backup.ts`; ubah keduanya bersama.
- **Aplikasi hanya memuat tiga bulan terakhir** saat dibuka. Fitur yang butuh seluruh riwayat
  (ekspor, cadangan, ganti nama kategori, Hapus Semua) harus membaca lewat
  `fetchEveryTransaction`, bukan dari daftar yang sedang tampil.
- **Uji memakai AI tiruan** (`e2e/fakeAi.mjs`). Perubahan pada prompt atau skema jawaban di
  `server/routes/` perlu dicoba sekali dengan Gemini asli sebelum dianggap selesai.
