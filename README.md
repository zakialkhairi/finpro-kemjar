# Final Project Keamanan Jaringan Kelompok 25 - Penetration Testing Lab

Aplikasi web portal akademik (_Security Lab_) yang dibangun secara mandiri untuk **Proyek Akhir Praktikum Keamanan Jaringan** Departemen Teknik Elektro FTUI. Aplikasi ini sengaja dirancang memiliki kerentanan **SQL Injection** dan **Insecure Direct Object Reference (IDOR)** sebagai target simulasi _penetration testing_.

---

## Anggota Kelompok

- **Muhammad Zaki Al Khairi** (2406432375)
- **Naziehan Labieb** (2406487102)

---

## Tech Stack

- **Framework:** Next.js `16.4.6` (App Router) & React `19.3.0`
- **Bahasa & Styling:** TypeScript, Tailwind CSS v4, Lucide React
- **Database:** SQLite via `better-sqlite3` (`database.db` di lokal, `/tmp/database.db` di lingkungan serverless)

---

## Struktur Proyek

```text
├── app/
│   ├── api/
│   │   ├── login/route.ts      # Autentikasi (rentan SQL Injection & cookie tanpa signature)
│   │   ├── logout/route.ts     # Menghapus cookie sesi
│   │   ├── profile/route.ts    # Detail profil pengguna (rentan IDOR)
│   │   ├── register/route.ts   # Pendaftaran akun mahasiswa baru (parameterized query)
│   │   └── search/route.ts     # Pencarian direktori mahasiswa (rentan UNION SQLi)
│   ├── dashboard/page.tsx      # Halaman profil akademik & panel pencarian admin
│   ├── register/page.tsx       # Halaman registrasi mahasiswa
│   └── page.tsx                # Halaman login & log kueri SQL
└── lib/
    └── db.ts                   # Inisialisasi SQLite & auto-seed 21 akun dummy
```

---

## Menjalankan Secara Lokal

1. **Install dependencies:**

   ```bash
   npm install
   ```

2. **Jalankan development server:**

   ```bash
   npm run dev
   ```

3. Buka [http://localhost:3000](http://localhost:3000) di browser. Database `database.db` akan dibuat otomatis saat endpoint diakses pertama kali dan diisi 21 akun dummy (`1` admin dan `20` mahasiswa).

4. **Command lainnya:**

   ```bash
   npm run lint    # Menjalankan ESLint
   npm run build   # Build produksi Next.js
   npm run start   # Menjalankan hasil build produksi
   ```

5. **Reset database lokal:**
   Jika mengubah data seed di `lib/db.ts`, hentikan server terlebih dahulu lalu hapus file database:

   ```powershell
   Remove-Item database.db*
   ```

---

## Daftar Endpoint

| Rute / Endpoint       | Metode | Fungsi                           | Catatan Keamanan                                      |
| :-------------------- | :----- | :------------------------------- | :---------------------------------------------------- |
| `/`                   | `GET`  | Halaman login                    | Menampilkan `executedQuery` dan raw error database    |
| `/register`           | `GET`  | Halaman registrasi mahasiswa     | Mengirim pendaftaran ke `/api/register`               |
| `/dashboard?id=...`   | `GET`  | Dashboard profil & panel admin   | Membaca parameter `id` langsung dari URL              |
| `/api/login`          | `POST` | Autentikasi pengguna             | Rentan SQL Injection; set cookie `httpOnly: false`    |
| `/api/register`       | `POST` | Simpan user baru ke SQLite       | Menggunakan parameterized query (`?`)                 |
| `/api/profile?id=...` | `GET`  | Ambil data profil berdasarkan ID | Rentan IDOR; mengembalikan seluruh kolom (`SELECT *`) |
| `/api/search?q=...`   | `GET`  | Pencarian direktori mahasiswa    | Rentan UNION-Based SQLi; tanpa validasi sesi admin    |
| `/api/logout`         | `POST` | Akhiri sesi pengguna             | Menghapus cookie `session_user_id` dan `session_role` |

---

## Ringkasan Skenario Pengujian

### Akun Uji Contoh

- **Admin (`id=1`):** `admin` / `SuperAdmin#2026`
- **Mahasiswa (`id=2`):** `zaki` / `zaki2026`

_(Daftar lengkap 21 akun uji tersedia di `lib/db.ts`.)_

### 1. SQL Injection

- **Error-Based SQLi (`POST /api/login`):** Masukkan karakter `'` pada kolom username untuk memicu pesan error mentah SQLite dan melihat kueri yang dieksekusi.
- **Authentication Bypass (`POST /api/login`):** Masukkan payload `' OR 1=1 --` dengan password sembarang untuk masuk sebagai baris pertama tabel (`admin`, `id=1`), atau `<username>' --` untuk masuk ke akun tertentu.
- **UNION-Based SQLi (`GET /api/search`):** Dari panel **Pencarian Direktori Mahasiswa** pada dashboard admin, uji enumerasi skema atau ekstraksi seluruh data pengguna dengan payload 3 kolom:

  ```sql
  zzz' UNION SELECT name, sql, type FROM sqlite_master WHERE type='table' --
  zzz' UNION SELECT username, password, secret_note FROM users --
  ```

### 2. Insecure Direct Object Reference (IDOR)

- Masuk menggunakan akun mahasiswa biasa (misalnya `zaki` pada `/dashboard?id=2`).
- **Horizontal IDOR:** Ubah parameter `id` pada URL menjadi `/dashboard?id=9` atau `/dashboard?id=20` untuk mengakses profil, IPK, dan `secret_note` mahasiswa lain.
- **Vertical IDOR:** Ubah parameter `id` menjadi `/dashboard?id=1` untuk mengakses profil administrator beserta panel pencarian direktori.
- **API Inspection:** Permintaan langsung ke `/api/profile?id=<target>` dengan cookie sesi mahasiswa mengembalikan seluruh kolom pengguna, termasuk `password` plaintext.
