# Product Requirements Document (PRD)
## Sistem Inventaris Penerbitan CV KMO Indonesia (BukuKu Inventory)

| Atribut | Keterangan |
| :--- | :--- |
| **Nama Produk** | BukuKu Inventory — Sistem Inventaris Penerbitan CV KMO Indonesia |
| **Versi Dokumen** | 1.0 |
| **Tanggal** | 10 Desember 2026 |
| **Tim Penyusun** | Kelompok 5 — Sistem Informasi, Universitas Catur Insan Cendekia (Dhesta Irham Prasetya, Oswinaldis Agustiana Dawaiji Lolan, Vincentius Frederico) |
| **Mitra / Klien** | CV KMO Indonesia (Jl. Simaja Selatan 100, Kesambi, Kota Cirebon, Jawa Barat) |
| **Arsitektur** | Decoupled (Laravel REST API + SPA React.js/Vue.js + WebSockets) |

---

## 1. Latar Belakang & Tujuan Produk

### 1.1 Ringkasan Masalah (*Problem Statement*)
CV KMO Indonesia adalah perusahaan percetakan dan penerbitan buku yang mengelola dua jenis inventaris terpisah: inventaris percetakan (bahan baku) dan inventaris penerbitan (produk buku jadi siap kirim). Saat ini, pencatatan inventaris penerbitan masih bergantung pada *spreadsheet* dan verifikasi fisik manual, yang menimbulkan empat kendala operasional utama:
1. **Miskomunikasi Promo Cetak:** Informasi bonus eksemplar dari admin sering terlewat saat proses cetak dan pengemasan, sehingga bonus tidak ikut terkirim.
2. **Tambahan Pesanan Mendadak:** Penambahan kuota cetak dari penulis di tengah kloter produksi tidak tercatat secara *real-time* dan tidak langsung terlihat oleh staf gudang.
3. **Keterbatasan Spreadsheet:** Pencatatan manual rawan selisih hitung stok dan menyulitkan pelacakan riwayat keluar-masuk per judul buku.
4. **Penanganan Retur & Komplain Tidak Terstruktur:** Kasus salah cetak (misalnya punggung buku) atau kerusakan kurir dilacak secara manual tanpa pencatatan terpusat dan bukti foto.

### 1.2 Tujuan Produk (*Product Goals*)
1. Mendigitalisasi pencatatan surat jalan masuk dengan perhitungan selisih jumlah fisik vs surat jalan secara otomatis.
2. Menegakkan aturan bisnis penerbitan secara otomatis di sisi sistem: pemisahan **4 eksemplar arsip wajib** (1 arsip kantor + 3 serah simpan Perpusnas) dan penguncian pengiriman (**Hold**) sebelum pelunasan ongkos kirim disetujui (**Approve**).
3. Menyediakan visibilitas stok *real-time* untuk dua skema bisnis: **Print on Demand (POD)** dan **Cetak Reguler**, lengkap dengan peringatan batas stok minimum (*low stock alert*).
4. Menghadirkan notifikasi instan lintas divisi menggunakan WebSockets agar perubahan kuota, surat jalan baru, dan izin pengiriman langsung tersampaikan.

---

## 2. Target Pengguna & Hak Akses (RBAC)

Sistem digunakan sepenuhnya oleh **pengguna internal** CV KMO Indonesia (tidak ada aktor konsumen eksternal). Berdasarkan analisis bisnis dan rancangan sistem, terdapat pemetaan peran (*Role-Based Access Control*) sebagai berikut:

> **Catatan Penyelarasan Peran:** Pada Bab I (Tabel 4) didefinisikan 4 peran operasional (*Admin ISBN*, *Admin Operasional*, *Staf Gudang*, *Manajemen*), sedangkan pada Bab II (Use Case & Wireframe) peran admin dikonsolidasikan menjadi *Admin*, *Bagian Gudang*, dan *Manajer Operasional*. PRD ini mengakomodasi **4 peran granular** sesuai Tabel 4 dan Tabel 7 Endpoint (dengan opsi *super-role* `Admin` jika dibutuhkan saat demo).

| Peran (*Role*) | Tanggung Jawab Utama | Hak Akses Modul |
| :--- | :--- | :--- |
| **Admin ISBN** | Mengelola katalog master buku, kategori, metadata, dan nomor ISBN. | **CRUD** Master Buku & Kategori; **Read** Buku Masuk & Riwayat Stok. |
| **Admin Operasional** | Mengatur kuota promo, pengajuan tambahan cetak, verifikasi pelunasan ongkir (*Hold/Approve*), arsip, retur, dan akun pengguna. | **CRUD** Akun Pengguna, Pengiriman (`create`, `approve/hold`), Tambahan Kuota Cetak, Retur & Komplain; **Update** Status Penyerahan Arsip; **Read** Master Buku, Surat Terima, Riwayat Stok. |
| **Staf Gudang** | Memverifikasi fisik buku masuk berdasarkan surat jalan, menginput resi pengiriman yang sudah di-approve, dan melakukan stok opname. | **CRUD** Buku Masuk (Surat Jalan); **Update** Resi Pengiriman (`tracking`); **Create** Stok Opname; **Read** Master Buku, Alokasi Arsip, Daftar Pengiriman, Riwayat Stok. |
| **Manajemen** *(Manajer Operasional)* | Memantau kinerja operasional, stok buku, progres produksi, dan mencetak laporan inventaris. | **Read-Only** seluruh transaksi, stok buku, stok opname, progres produksi, serta **Export** Laporan (PDF & Excel/CSV). |

---

## 3. Aturan Bisnis Utama (*Core Business Rules*)

Aturan bisnis berikut **wajib ditegakkan pada lapisan API (Backend)** agar tidak dapat dilewati melalui manipulasi antarmuka:

1. **Pemisahan Skema Stok (POD vs Reguler):**
   * **Print on Demand (POD):** Cetak skala kecil (100–300 eksemplar) sesuai kuota pesanan penulis; buku langsung dialokasikan untuk pengiriman tanpa mengendap lama di gudang.
   * **Cetak Reguler:** Produksi massal ($\ge 1.000$ eksemplar) untuk penulis utama; sisa kuota *pre-order* disimpan sebagai stok fisik gudang dengan batas minimum stok (*threshold*).
2. **Alokasi Otomatis 4 Eksemplar Arsip Wajib:**
   * Setiap judul buku yang selesai dicetak dan diterima di gudang wajib disisihkan sebanyak **4 eksemplar** secara otomatis oleh sistem:
     * **1 eksemplar** untuk arsip internal kantor.
     * **3 eksemplar** untuk serah simpan Perpustakaan Nasional (Perpusnas).
   * Stok siap kirim (*available stock*) adalah total fisik diterima dikurangi 4 eksemplar arsip.
3. **Mekanisme Penguncian Pengiriman (*Hold & Approve*):**
   * Setiap permintaan pengiriman baru berstatus awal `hold` (*Menunggu izin* / *Ditunda*).
   * Staf Gudang **dilarang** memproses packing akhir maupun menginput nomor resi selama status pengiriman belum `ready` (*Diizinkan*) oleh Admin Operasional setelah validasi pembayaran ongkos kirim.
   * Jika API pengiriman (`PUT /api/shipments/{id}/tracking`) dipanggil saat status masih `hold`, server wajib menolak dengan HTTP `403 Forbidden`.
4. **Penandaan Kuota Promo & Revisi Kuota:**
   * Buku dengan bonus eksemplar promo wajib menampilkan *badge*/label promo yang menonjol pada layar Staf Gudang saat proses verifikasi maupun pengemasan.
5. **Proteksi Penghapusan Master Data:**
   * Data master buku tidak dapat dihapus (`DELETE /api/books/{id}`) apabila sudah memiliki riwayat transaksi masuk, keluar, atau alokasi stok.

---

## 4. Kebutuhan Fungsional (*Functional Requirements*)

### FR-01: Autentikasi & Manajemen Pengguna
* **FR-01.1 Login & Token:** Pengguna masuk menggunakan `username` dan `password` untuk mendapatkan token akses *Laravel Sanctum*.
* **FR-01.2 Manajemen Akun:** Admin Operasional dapat menambah, mengubah data/peran, menonaktifkan (`Aktif`/`Nonaktif`), dan menghapus akun pengguna.
* **FR-01.3 Logout:** Pengguna dapat mencabut token sesi aktif saat keluar dari sistem.

### FR-02: Dashboard & Peringatan Dini
* **FR-02.1 Kartu Statistik & Grafik:** Menampilkan ringkasan total judul buku, total stok eksemplar, transaksi masuk bulan ini, transaksi keluar bulan ini, serta grafik batang tren masuk vs keluar 6 bulan terakhir.
* **FR-02.2 Banner Kontekstual Peran:**
  * *Admin Operasional:* Notifikasi jumlah pengiriman yang menunggu izin (`hold`).
  * *Staf Gudang:* Notifikasi surat jalan menunggu pemeriksaan dan pengiriman siap kirim (`ready`).
  * *Manajemen:* Indikator mode monitoring *read-only*.
* **FR-02.3 Panel Peringatan Stok (*Low Stock Alert*):** Menampilkan daftar buku (khususnya Reguler) yang jumlah stoknya berada di bawah atau sama dengan batas minimum (`min_stock`).

### FR-03: Pengelolaan Master Data Buku & Kategori
* **FR-03.1 Manajemen Kategori:** CRUD kategori buku beserta tampilan kartu ringkasan jumlah judul per kategori.
* **FR-03.2 Manajemen Master Buku & ISBN:** CRUD katalog buku meliputi Kode Buku (misal: `BK-0001`), Judul, Penulis, ISBN, Kategori, Tipe Cetak (`Reguler` / `POD`), Jumlah Halaman, Sinopsis, Harga, dan Batas Stok Minimum.
* **FR-03.3 Pencarian & Filter:** Pencarian cepat berdasarkan Judul, Kode Buku, atau ISBN serta filter berdasarkan Kategori dan Tipe Cetak.

### FR-04: Transaksi Buku Masuk, Surat Jalan & Alokasi Arsip
* **FR-04.1 Pencatatan Surat Jalan Masuk:** Input nomor surat jalan, tanggal, sumber/percetakan, judul buku, jumlah sesuai surat jalan, dan informasi kuota promo.
* **FR-04.2 Verifikasi Fisik & Selisih Otomatis:** Staf Gudang memeriksa fisik buku yang datang:
  * Jika **Sesuai**: Status berubah menjadi `Diterima`, sistem otomatis memotong **4 eksemplar** ke modul Alokasi Arsip, menambah sisa eksemplar ke stok buku, dan mencatat riwayat pergerakan stok (`stock_movements`).
  * Jika **Tidak Sesuai**: Sistem mencatat selisih buku, menahan pencatatan masuk ke stok, dan memberi tanda agar pengirim/percetakan segera dihubungi.
* **FR-04.3 Pelacakan Arsip Wajib:** Daftar alokasi 4 eksemplar per judul dengan status penyerahan (`Belum Diserahkan` / `Sudah Diserahkan`) yang diperbarui oleh Admin Operasional.

### FR-05: Transaksi Buku Keluar (*Hold, Approve*, & Resi)
* **FR-05.1 Pembuatan Permintaan Pengiriman:** Admin Operasional membuat transaksi buku keluar (tujuan kirim, judul buku, jumlah, status pembayaran `Sudah dibayar` / `Belum dibayar`). Status pengiriman otomatis diset ke `Menunggu izin` (`hold`).
* **FR-05.2 Otorisasi Pengiriman (*Approve / Hold*):**
  * Admin Operasional dapat menekan tombol **Izinkan** (`ready`) atau **Tunda** (`hold`).
  * Jika status pembayaran masih `Belum dibayar` namun Admin menekan **Izinkan**, sistem menampilkan modal peringatan konfirmasi.
* **FR-05.3 Verifikasi Kelengkapan & Input Resi (Staf Gudang):**
  * Staf Gudang memeriksa status izin pengiriman. Jika belum `Diizinkan`, tombol proses terkunci.
  * Jika `Diizinkan`, Staf Gudang wajib mencentang *checklist* 3 butir (Judul sesuai, Jumlah sesuai, Kondisi fisik baik) sebelum menginput nomor resi.
  * Setelah resi disimpan, status berubah menjadi `Dikirim`, stok buku otomatis berkurang, dan riwayat pergerakan stok tercatat.

### FR-06: Revisi Kuota Cetak & Retur/Komplain
* **FR-06.1 Tambahan Kuota Cetak:** Admin Operasional dapat mengajukan revisi/penambahan kuota cetak pada judul yang sedang berjalan dan memicu notifikasi instan ke layar gudang.
* **FR-06.2 Pencatatan Retur & Komplain:** Admin Operasional mencatat laporan retur (salah cetak punggung, kerusakan ekspedisi, dll.) beserta unggahan **bukti foto** dan pembaruan status penggantian barang.

### FR-07: Data Stok Buku, Riwayat & Stok Opname
* **FR-07.1 Pemantauan Stok Terpisah:** Tampilan tab terpisah antara **Stok Buku Reguler** dan **Stok Buku Print on Demand (POD)** dengan bilah progres visual (`Aman` vs `Stok menipis`).
* **FR-07.2 Kartu Riwayat Pergerakan Stok:** Detail setiap judul menampilkan log kronologis seluruh transaksi masuk, keluar, alokasi arsip, dan penyesuaian opname beserta kode transaksinya.
* **FR-07.3 Stok Opname:** Tabel perbandingan `Stok Sistem` vs `Stok Fisik`. Saat Staf Gudang menginput angka fisik, kolom `Selisih` dan status (`Stok sesuai` / `Selisih`) terhitung seketika (*real-time*) sebelum disimpan.

### FR-08: Laporan Inventaris & Notifikasi Real-Time
* **FR-08.1 Empat Jenis Laporan:** Laporan Transaksi Buku Masuk, Laporan Transaksi Buku Keluar, Laporan Stok Buku, dan Laporan Stok Opname.
* **FR-08.2 Filter & Ekspor:** Mendukung pencarian, filter rentang tanggal (`dari` - `sampai`), serta ekspor ke format **PDF** dan **Excel (CSV)**.
* **FR-08.3 Notifikasi Real-Time:** Pengiriman *broadcast event* via WebSockets (Laravel Echo + Pusher) saat surat jalan baru masuk, izin pengiriman dibuka (*approved*), atau ada tambahan kuota cetak.

---

## 5. Kebutuhan Non-Fungsional (*Non-Functional Requirements*)

| Kategori | Spesifikasi Kebutuhan |
| :--- | :--- |
| **Arsitektur & Performa** | Pemisahan *Backend* (Laravel REST API) dan *Frontend* (SPA React/Vue + Vite). Menggunakan **Redis** untuk caching respons API pada data master/laporan agar waktu muat cepat. |
| **Keamanan & Otorisasi** | Autentikasi berbasis token menggunakan **Laravel Sanctum**. Setiap endpoint dilindungi middleware **RBAC** dan validasi masukan menggunakan Laravel **Form Request**. |
| **Integritas Data** | Operasi yang mengubah stok (penerimaan surat jalan, pengiriman resi, stok opname) wajib menggunakan *Database Transaction* (`DB::transaction`) di MySQL agar tidak terjadi *race condition* atau inkonsistensi stok. |
| **Real-Time Communication** | Integrasi **Laravel Echo** dan **Pusher** untuk notifikasi dua arah tanpa perlu muat ulang halaman (*page refresh*). |
| **Usability & Responsivitas** | Antarmuka SPA modular dengan menu samping dinamis sesuai peran pengguna (*Protected Routes*) dan indikator status visual berbasis warna yang jelas. |

---

## 6. Batasan Ruang Lingkup (*Out of Scope*)

Sesuai dengan batasan proyek pada laporan, fitur-fitur berikut **tidak termasuk** dalam versi 1.0 ini:
1. Pengelolaan inventaris bahan baku percetakan (kertas, tinta, pelat cetak) serta perlengkapan pengemasan.
2. Integrasi *Payment Gateway* otomatis (pelunasan ongkos kirim diverifikasi secara manual oleh Admin Operasional melalui perubahan status).
3. Integrasi API pelacakan kurir/ekspedisi pihak ketiga secara otomatis (nomor resi diinput manual oleh Staf Gudang).
4. Aplikasi *mobile native* (Android/iOS).

---

## 7. Ringkasan Pemetaan Endpoint API (Referensi Awal)

Berikut adalah daftar 22 endpoint inti dari rancangan sistem yang akan didetailkan pada dokumen **`API_CONTRACT.md`**:

* **Auth & Users:** `POST /api/login`, `POST /api/logout`, `POST /api/register`
* **Master Books:** `GET /api/books`, `POST /api/books`, `PUT /api/books/{id}`, `DELETE /api/books/{id}`
* **Stock Receipts & Archives:** `GET /api/stock-receipts`, `POST /api/stock-receipts`, `GET /api/archive-allocations`, `PUT /api/archive-allocations/{id}`
* **Shipments (Hold & Approve):** `GET /api/shipments`, `POST /api/shipments`, `PUT /api/shipments/{id}/approve`, `PUT /api/shipments/{id}/tracking`
* **Quota Revisions & Returns:** `POST /api/print-quota-revisions`, `POST /api/returns`, `PUT /api/returns/{id}`
* **Stock Movements & Opname:** `GET /api/stock-movements`, `POST /api/stock-movements/opname`
* **Reports:** `GET /api/reports/monthly`, `GET /api/reports/production-progress`
```

---

### Beberapa Catatan Penting untuk Kelompokmu:
Saat membaca laporan PDF-mu tadi, aku menemukan **2 ketidakkonsistenan kecil** antara Bab I dan Bab II yang sebaiknya kalian sinkronkan sebelum masuk ke tahap coding / sidang:
1. **Jumlah Role (3 vs 4 Role):** Di Bab I (Tabel 4) & Tabel Endpoint API (Tabel 7) tertulis **4 role** (`Admin ISBN`, `Admin Operasional`, `Staf Gudang`, `Manajemen`), sedangkan di Use Case Diagram & Wireframe (Gambar 19–24) tertulis **3 role** (`Admin`, `Manajer Operasional`, `Bagian Gudang`). Di `PRD.md` di atas sudah aku beri catatan jembatan untuk keduanya.
2. **Endpoint Kategori Buku:** Di Use Case Diagram & Wireframe (Gambar 23) ada fitur **Kelola Kategori Buku** (`CRUD`), tapi di Tabel 7 (Rangkuman Endpoint RESTful API halaman 35) endpoint `/api/categories` belum tercantum. Nanti saat kita bikin **`API_CONTRACT.md`**, kita tambahkan sekalian endpoint `/api/categories` dan `/api/dashboard` supaya 100% sinkron dengan wireframe-nya!

Kalau `PRD.md` ini sudah sesuai, mau lanjut langsung kita buatkan **`API_CONTRACT.md`** lengkap dengan struktur JSON Request, Response, dan Validation Rules-nya?