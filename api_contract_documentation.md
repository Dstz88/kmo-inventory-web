# API Contract Documentation
## Sistem Inventaris Penerbitan CV KMO Indonesia (BukuKu Inventory)

| Atribut | Keterangan |
| :--- | :--- |
| **Versi API** | `v1.0` |
| **Base URL** | `http://localhost:8000/api` (Development) / `https://api.bukuku-kmo.id/api` (Production) |
| **Autentikasi** | Bearer Token (**Laravel Sanctum**) |
| **Format Data** | `application/json` (kecuali unggah bukti foto retur menggunakan `multipart/form-data`) |
| **Arsitektur** | Decoupled RESTful API + Real-Time Broadcast (Laravel Echo / Pusher) |

---

## 1. Standar Global & Konvensi

### 1.1 Headers Wajib
Untuk setiap endpoint yang memerlukan autentikasi (*Protected Routes*), klien wajib menyertakan header berikut:
```http
Accept: application/json
Content-Type: application/json
Authorization: Bearer <sanctum_access_token>
```

### 1.2 Daftar Peran (*Roles*) pada Middleware RBAC
Sistem menerapkan *Role-Based Access Control* dengan 4 kode peran standar:
* `admin_isbn` — Admin ISBN (Kelola katalog buku, kategori, dan nomor ISBN)
* `admin_operasional` — Admin Operasional (Kelola akun pengguna, promo, revisi kuota, *hold/approve* pengiriman, arsip, retur)
* `staf_gudang` — Staf Gudang (Verifikasi surat jalan masuk, checklist & input resi pengiriman, stok opname)
* `manajemen` — Manajer Operasional / Manajemen (Akses *read-only* monitoring & ekspor laporan)

### 1.3 Format Respons Standar

#### A. Respons Sukses (`200 OK` / `201 Created`)
```json
{
  "success": true,
  "message": "Data berhasil diambil.",
  "data": {}
}
```

#### B. Respons Sukses dengan Pagination (`GET` Collection)
```json
{
  "success": true,
  "message": "Daftar buku berhasil diambil.",
  "data": [ ... ],
  "meta": {
    "current_page": 1,
    "last_page": 5,
    "per_page": 15,
    "total": 72
  }
}
```

#### C. Respons Error (`401`, `403`, `404`, `422`)
```json
{
  "success": false,
  "message": "Validasi gagal atau akses ditolak.",
  "errors": {
    "field_name": [
      "Pesan error spesifik pada field terkait."
    ]
  }
}
```

### 1.4 Kode Status HTTP
| Kode | Status | Keterangan Penggunaan |
| :--- | :--- | :--- |
| `200` | **OK** | Permintaan `GET`, `PUT`, atau `DELETE` berhasil diproses. |
| `201` | **Created** | Resource baru berhasil dibuat melalui `POST`. |
| `401` | **Unauthorized** | Token tidak disertakan, tidak valid, atau sudah kedaluwarsa. |
| `403` | **Forbidden** | Role pengguna tidak berhak mengakses endpoint, atau mencoba memproses pengiriman yang masih berstatus `hold`. |
| `404` | **Not Found** | Resource dengan `{id}` yang diminta tidak ditemukan. |
| `422` | **Unprocessable Content** | Validasi *Form Request* gagal (misal: stok tidak mencukupi, format ISBN salah, atau buku masih memiliki transaksi saat akan dihapus). |

---

## 2. Modul Autentikasi & Manajemen Pengguna

### 2.1 Login Pengguna
* **Endpoint:** `POST /api/login`
* **Akses:** Publik (Tanpa Token)
* **Request Body:**
```json
{
  "username": "admin_ops",
  "password": "password123"
}
```
* **Response `200 OK`:**
```json
{
  "success": true,
  "message": "Login berhasil.",
  "data": {
    "token": "1|xYzAbCdEfGhIjKlMnOpQrStUvWxYz123456",
    "token_type": "Bearer",
    "user": {
      "id": 2,
      "name": "Desta Admin",
      "username": "admin_ops",
      "role": "admin_operasional",
      "is_active": true
    }
  }
}
```

### 2.2 Logout Pengguna
* **Endpoint:** `POST /api/logout`
* **Akses:** Semua role terautentikasi
* **Response `200 OK`:**
```json
{
  "success": true,
  "message": "Logout berhasil. Token akses telah dicabut.",
  "data": null
}
```

### 2.3 Daftarkan Pengguna Baru
* **Endpoint:** `POST /api/register`
* **Akses:** `admin_operasional`
* **Request Body:**
```json
{
  "name": "Budi Santoso",
  "username": "gudang_budi",
  "password": "password123",
  "password_confirmation": "password123",
  "role": "staf_gudang",
  "is_active": true
}
```
* **Response `201 Created`:**
```json
{
  "success": true,
  "message": "Akun pengguna berhasil didaftarkan.",
  "data": {
    "id": 4,
    "name": "Budi Santoso",
    "username": "gudang_budi",
    "role": "staf_gudang",
    "is_active": true,
    "created_at": "2026-12-13T10:15:00Z"
  }
}
```

### 2.4 Kelola Daftar Pengguna *(Sinkronisasi Wireframe)*
* **Endpoint:** `GET /api/users` | `PUT /api/users/{id}` | `DELETE /api/users/{id}`
* **Akses:** `admin_operasional`
* **Query Params (`GET`):** `?search=budi&role=staf_gudang&is_active=1`
* **Request Body (`PUT /api/users/{id}`):**
```json
{
  "name": "Budi Santoso",
  "role": "staf_gudang",
  "is_active": false
}
```

---

## 3. Modul Dashboard *(Sinkronisasi Wireframe)*

### 3.1 Ringkasan Statistik & Grafik Dashboard
* **Endpoint:** `GET /api/dashboard`
* **Akses:** Semua role terautentikasi
* **Response `200 OK`:**
```json
{
  "success": true,
  "message": "Data dashboard berhasil dimuat.",
  "data": {
    "alerts": {
      "pending_shipments_hold": 2,
      "pending_stock_receipts": 2,
      "pending_archives": 1
    },
    "stats": {
      "total_titles": 10,
      "total_stock_exemplars": 666,
      "inbound_this_month": 5,
      "outbound_this_month": 5
    },
    "monthly_trend": [
      { "month": "Jul", "inbound": 210, "outbound": 180 },
      { "month": "Agu", "inbound": 150, "outbound": 175 },
      { "month": "Sep", "inbound": 300, "outbound": 220 },
      { "month": "Okt", "inbound": 240, "outbound": 265 },
      { "month": "Nov", "inbound": 270, "outbound": 130 },
      { "month": "Des", "inbound": 190, "outbound": 110 }
    ],
    "low_stock_books": [
      {
        "id": 3,
        "code": "BK-0003",
        "title": "Manajemen Operasional Modern",
        "current_stock": 22,
        "min_stock": 25
      }
    ],
    "recent_activities": [
      {
        "id": 15,
        "reference_code": "TK-2611-005",
        "book_title": "Strategi Pemasaran Digital",
        "type": "out",
        "quantity": 30,
        "date": "2026-11-22"
      }
    ]
  }
}
```

---

## 4. Modul Master Kategori & Buku

### 4.1 CRUD Kategori Buku *(Sinkronisasi Wireframe)*
* **Endpoints:** `GET /api/categories`, `POST /api/categories`, `PUT /api/categories/{id}`, `DELETE /api/categories/{id}`
* **Akses:** `GET` (Semua role), `POST/PUT/DELETE` (`admin_isbn`)
* **Request Body (`POST` / `PUT`):**
```json
{
  "name": "Teknologi & Komputer",
  "description": "Buku referensi pemrograman, jaringan, dan sistem informasi."
}
```

### 4.2 Daftar Master Buku
* **Endpoint:** `GET /api/books`
* **Akses:** Semua role terautentikasi
* **Query Params:**
  * `search` (string): Cari berdasarkan `title`, `code`, atau `isbn`
  * `category_id` (int): Filter berdasarkan ID kategori
  * `print_type` (enum): `reguler` | `pod`
  * `stock_status` (enum): `safe` | `low`
* **Response `200 OK`:**
```json
{
  "success": true,
  "message": "Daftar buku berhasil diambil.",
  "data": [
    {
      "id": 1,
      "code": "BK-0001",
      "isbn": "978-602-1234-01-1",
      "title": "Analisis & Perancangan Sistem Informasi",
      "author": "Hartono, B.",
      "category": {
        "id": 1,
        "name": "Teknologi & Komputer"
      },
      "print_type": "reguler",
      "pages": 320,
      "price": 95000,
      "current_stock": 128,
      "min_stock": 30,
      "stock_condition": "safe",
      "synopsis": "Panduan praktis pemodelan UML dan arsitektur sistem modern."
    }
  ]
}
```

### 4.3 Tambah Buku & ISBN Baru
* **Endpoint:** `POST /api/books`
* **Akses:** `admin_isbn`
* **Request Body:**
```json
{
  "code": "BK-0009",
  "isbn": "978-602-1234-09-7",
  "title": "Arsitektur Microservices dengan Laravel",
  "author": "Pratama, R.",
  "category_id": 1,
  "print_type": "reguler",
  "pages": 280,
  "price": 115000,
  "min_stock": 25,
  "synopsis": "Implementasi REST API, Sanctum, dan WebSocket pada skala produksi."
}
```
* **Response `201 Created`:** Mengembalikan objek buku yang baru tersimpan dengan `current_stock: 0`.

### 4.4 Ubah Metadata Buku
* **Endpoint:** `PUT /api/books/{id}`
* **Akses:** `admin_isbn`
* **Request Body:** Sama dengan `POST /api/books`.
* **Response `200 OK`:** Mengembalikan objek buku yang telah diperbarui.

### 4.5 Hapus Master Buku
* **Endpoint:** `DELETE /api/books/{id}`
* **Akses:** `admin_isbn`
* **Aturan Bisnis:** Hanya berhasil jika buku belum memiliki riwayat transaksi masuk/keluar.
* **Response `200 OK`:**
```json
{
  "success": true,
  "message": "Data buku berhasil dihapus.",
  "data": null
}
```
* **Response `422 Unprocessable Content` (Jika sudah ada transaksi):**
```json
{
  "success": false,
  "message": "Buku tidak dapat dihapus karena sudah memiliki riwayat transaksi inventaris.",
  "errors": {
    "book": ["Buku memiliki 3 riwayat surat jalan masuk dan 2 pengiriman."]
  }
}
```

---

## 5. Modul Penerimaan Buku Masuk & Alokasi Arsip

### 5.1 Daftar Surat Terima / Transaksi Buku Masuk
* **Endpoint:** `GET /api/stock-receipts`
* **Akses:** `staf_gudang`, `admin_operasional`, `manajemen`
* **Query Params:** `?search=TM-2611&status=received&start_date=2026-11-01&end_date=2026-11-30`
* **Response `200 OK`:**
```json
{
  "success": true,
  "message": "Daftar transaksi buku masuk berhasil diambil.",
  "data": [
    {
      "id": 1,
      "receipt_code": "TM-2611-001",
      "delivery_note_number": "SJ-26-8841",
      "receipt_date": "2026-11-03",
      "source": "Percetakan KMO Print",
      "book": {
        "id": 1,
        "code": "BK-0001",
        "isbn": "978-602-1234-01-1",
        "title": "Analisis & Perancangan Sistem Informasi",
        "print_type": "reguler"
      },
      "expected_qty": 1004,
      "physical_qty": 1004,
      "discrepancy_qty": 0,
      "promo_bonus_qty": 10,
      "archive_deducted_qty": 4,
      "net_stock_added": 1000,
      "status": "received",
      "notes": "Kondisi cetakan baik, termasuk 10 eks bonus promo.",
      "verified_by": "Budi Santoso"
    }
  ]
}
```

### 5.2 Catat Surat Jalan & Verifikasi Fisik Buku Masuk
* **Endpoint:** `POST /api/stock-receipts`
* **Akses:** `staf_gudang`
* **Aturan Bisnis Otomatis (Backend):**
  1. Menghitung `discrepancy_qty = physical_qty - expected_qty`.
  2. Jika `discrepancy_qty == 0` (Data sesuai):
     * Status menjadi `received`.
     * Otomatis membuat record pada `archive_allocations` sebanyak **4 eksemplar** (1 kantor, 3 Perpusnas).
     * Menambahkan `net_stock_added = physical_qty - 4` ke stok buku dan mencatat `stock_movements`.
     * Mengirim broadcast WebSocket ke `admin_operasional`.
  3. Jika `discrepancy_qty != 0` (Data tidak sesuai / selisih):
     * Status menjadi `discrepancy_hold` (stok gudang **tidak** bertambah sebelum diklarifikasi dengan percetakan).
* **Request Body:**
```json
{
  "delivery_note_number": "SJ-26-8845",
  "receipt_date": "2026-12-13",
  "source": "Percetakan KMO Print",
  "book_id": 1,
  "expected_qty": 1004,
  "physical_qty": 1004,
  "promo_bonus_qty": 10,
  "notes": "Sesuai surat jalan, label promo sudah ditempel."
}
```
* **Response `201 Created`:**
```json
{
  "success": true,
  "message": "Surat jalan sesuai. Stok bertambah 1000 eksemplar dan 4 eksemplar dialokasikan untuk arsip.",
  "data": {
    "id": 6,
    "receipt_code": "TM-2612-006",
    "status": "received",
    "expected_qty": 1004,
    "physical_qty": 1004,
    "discrepancy_qty": 0,
    "archive_deducted_qty": 4,
    "net_stock_added": 1000
  }
}
```

### 5.3 Daftar Alokasi Arsip 4 Eksemplar
* **Endpoint:** `GET /api/archive-allocations`
* **Akses:** `staf_gudang`, `admin_operasional`
* **Query Params:** `?status=pending` (`pending` | `handed_over`)
* **Response `200 OK`:**
```json
{
  "success": true,
  "message": "Daftar alokasi arsip wajib berhasil diambil.",
  "data": [
    {
      "id": 1,
      "stock_receipt_code": "TM-2611-001",
      "book": {
        "id": 1,
        "code": "BK-0001",
        "title": "Analisis & Perancangan Sistem Informasi",
        "isbn": "978-602-1234-01-1"
      },
      "total_archived": 4,
      "office_archive_qty": 1,
      "perpusnas_archive_qty": 3,
      "status": "pending",
      "handed_over_at": null
    }
  ]
}
```

### 5.4 Tandai Arsip Sudah Diserahkan
* **Endpoint:** `PUT /api/archive-allocations/{id}`
* **Akses:** `admin_operasional`
* **Request Body:**
```json
{
  "status": "handed_over",
  "notes": "1 eks disimpan di lemari arsip kantor, 3 eks dikirim via pos ke Perpusnas."
}
```
* **Response `200 OK`:** Mengembalikan data alokasi arsip dengan `status: "handed_over"` dan timestamp `handed_over_at`.

---

## 6. Modul Pengiriman Buku Keluar (*Hold & Approve*)

### 6.1 Daftar Pengiriman Buku Keluar
* **Endpoint:** `GET /api/shipments`
* **Akses:** `admin_operasional`, `staf_gudang`, `manajemen`
* **Query Params:** `?search=TK-2611&shipping_status=hold&payment_status=unpaid`
* **Response `200 OK`:**
```json
{
  "success": true,
  "message": "Daftar pengiriman berhasil diambil.",
  "data": [
    {
      "id": 3,
      "shipment_code": "TK-2611-003",
      "shipment_date": "2026-11-15",
      "destination": "Toko Buku Pelangi",
      "recipient_address": "Jl. Merdeka No. 45, Bandung",
      "book": {
        "id": 5,
        "code": "BK-0005",
        "title": "Laut Bercerita",
        "print_type": "reguler"
      },
      "quantity": 15,
      "promo_bonus_included": 0,
      "payment_status": "unpaid",
      "shipping_status": "hold",
      "tracking_number": null,
      "courier": "JNE Cargo",
      "approved_by": null
    }
  ]
}
```

### 6.2 Buat Permintaan Pengiriman Baru (Default: `hold`)
* **Endpoint:** `POST /api/shipments`
* **Akses:** `admin_operasional`
* **Aturan Bisnis:** Setiap pengiriman baru wajib dimulai dengan status `hold` (*Menunggu izin*) dan memvalidasi ketersediaan stok buku.
* **Request Body:**
```json
{
  "shipment_date": "2026-12-13",
  "destination": "Penulis Utama - Andi Wijaya",
  "recipient_address": "Jl. Sudirman No. 12, Jakarta Selatan",
  "book_id": 1,
  "quantity": 50,
  "promo_bonus_included": 5,
  "payment_status": "unpaid",
  "courier": "J&T Cargo"
}
```
* **Response `201 Created`:** Mengembalikan objek pengiriman dengan `shipping_status: "hold"`.

### 6.3 Otorisasi Pengiriman (`Approve` / `Hold`)
* **Endpoint:** `PUT /api/shipments/{id}/approve`
* **Akses:** `admin_operasional`
* **Aturan Bisnis:** Mengubah status pengiriman menjadi `ready` (*Diizinkan*) atau kembali ke `hold` (*Ditunda*), sekaligus memperbarui status pelunasan ongkos kirim. Memicu notifikasi WebSocket ke Staf Gudang.
* **Request Body:**
```json
{
  "payment_status": "paid",
  "shipping_status": "ready",
  "notes": "Bukti transfer ongkir Rp 120.000 telah diverifikasi."
}
```
* **Response `200 OK`:**
```json
{
  "success": true,
  "message": "Pengiriman diizinkan (ready). Notifikasi telah dikirim ke bagian gudang.",
  "data": {
    "id": 3,
    "shipment_code": "TK-2611-003",
    "payment_status": "paid",
    "shipping_status": "ready",
    "approved_by": "Desta Admin"
  }
}
```

### 6.4 Verifikasi Checklist & Input Resi Pengiriman
* **Endpoint:** `PUT /api/shipments/{id}/tracking`
* **Akses:** `staf_gudang`
* **Aturan Bisnis:**
  * Jika `shipping_status` masih `hold`, backend **wajib menolak** dengan HTTP `403 Forbidden`.
  * Wajib menyertakan konfirmasi 3 checklist kelengkapan fisik (`check_title`, `check_qty`, `check_condition`).
  * Mengubah status menjadi `shipped`, mengurangi `current_stock` buku secara atomik (`DB::transaction`), dan mencatat `stock_movements`.
* **Request Body:**
```json
{
  "check_title": true,
  "check_qty": true,
  "check_condition": true,
  "courier": "JNE Cargo",
  "tracking_number": "JNE-0192837465"
}
```
* **Response `200 OK`:**
```json
{
  "success": true,
  "message": "Nomor resi berhasil disimpan. Status pengiriman berubah menjadi Dikirim dan stok buku telah diperbarui.",
  "data": {
    "id": 3,
    "shipment_code": "TK-2611-003",
    "shipping_status": "shipped",
    "tracking_number": "JNE-0192837465",
    "shipped_at": "2026-12-13T14:30:00Z"
  }
}
```
* **Response `403 Forbidden` (Jika masih `hold`):**
```json
{
  "success": false,
  "message": "Pengiriman ditahan (HOLD). Menunggu persetujuan pelunasan ongkos kirim dari Admin Operasional.",
  "errors": {
    "shipping_status": ["Status pengiriman saat ini masih hold."]
  }
}
```

---

## 7. Modul Revisi Kuota Cetak & Retur Komplain

### 7.1 Ajukan Tambahan Kuota Cetak
* **Endpoint:** `POST /api/print-quota-revisions`
* **Akses:** `admin_operasional`
* **Aturan Bisnis:** Mencatat permintaan penambahan kuota cetak saat produksi berjalan dan mengirim notifikasi WebSocket seketika ke layar gudang.
* **Request Body:**
```json
{
  "book_id": 6,
  "additional_qty": 50,
  "reason": "Permintaan tambahan dari penulis sebelum kloter cetak POD ditutup."
}
```
* **Response `201 Created`:**
```json
{
  "success": true,
  "message": "Revisi tambahan kuota cetak berhasil dicatat dan diteruskan ke gudang.",
  "data": {
    "id": 1,
    "book_id": 6,
    "additional_qty": 50,
    "status": "submitted",
    "created_at": "2026-12-13T11:00:00Z"
  }
}
```

### 7.2 Catat Retur & Komplain (Dengan Bukti Foto)
* **Endpoint:** `POST /api/returns`
* **Akses:** `admin_operasional`
* **Content-Type:** `multipart/form-data`
* **Form-Data Fields:**
  * `shipment_id` (int, required): ID transaksi pengiriman terkait
  * `book_id` (int, required): ID buku yang diretur
  * `quantity` (int, required): Jumlah eksemplar rusak/salah cetak
  * `issue_type` (enum, required): `printing_defect` (salah cetak) | `courier_damage` (kerusakan kurir)
  * `description` (string, required): Keterangan detail kerusakan
  * `evidence_photo` (file `jpg/png/webp`, max `2MB`, required): Bukti foto kerusakan
* **Response `201 Created`:**
```json
{
  "success": true,
  "message": "Laporan retur dan bukti foto berhasil dicatat.",
  "data": {
    "id": 1,
    "return_code": "RTR-2612-001",
    "shipment_id": 3,
    "book_id": 5,
    "quantity": 2,
    "issue_type": "printing_defect",
    "evidence_url": "https://api.bukuku-kmo.id/storage/returns/rtr_2612_001.jpg",
    "replacement_status": "pending"
  }
}
```

### 7.3 Perbarui Status Penggantian Retur
* **Endpoint:** `PUT /api/returns/{id}`
* **Akses:** `admin_operasional`
* **Request Body:**
```json
{
  "replacement_status": "replaced",
  "resolution_notes": "2 eksemplar pengganti sudah dicetak ulang dan dikirim bersama kloter berikutnya."
}
```
* **Response `200 OK`:** Mengembalikan objek retur dengan `replacement_status: "replaced"`.

---

## 8. Modul Riwayat Stok & Stok Opname

### 8.1 Riwayat Pergerakan Stok per Judul
* **Endpoint:** `GET /api/stock-movements`
* **Akses:** Semua role terautentikasi
* **Query Params:** `?book_id=1&type=in` (`in` | `out` | `archive` | `opname`)
* **Response `200 OK`:**
```json
{
  "success": true,
  "message": "Riwayat pergerakan stok berhasil diambil.",
  "data": [
    {
      "id": 41,
      "date": "2026-11-03T09:00:00Z",
      "reference_code": "TM-2611-001",
      "book": {
        "id": 1,
        "code": "BK-0001",
        "title": "Analisis & Perancangan Sistem Informasi"
      },
      "movement_type": "in",
      "quantity_change": 1000,
      "stock_before": 0,
      "stock_after": 1000,
      "notes": "Penerimaan surat jalan SJ-26-8841 (setelah potong 4 eks arsip)"
    }
  ]
}
```

### 8.2 Simpan Hasil Stok Opname
* **Endpoint:** `POST /api/stock-movements/opname`
* **Akses:** `staf_gudang`
* **Aturan Bisnis:** Membandingkan `system_stock` dan `physical_stock`. Sistem menghitung selisih (`discrepancy = physical_stock - system_stock`), menyimpan berita acara opname, dan menyelaraskan stok sistem jika diperlukan.
* **Request Body:**
```json
{
  "opname_date": "2026-12-13",
  "items": [
    {
      "book_id": 1,
      "system_stock": 128,
      "physical_stock": 128,
      "notes": "Stok sesuai"
    },
    {
      "book_id": 3,
      "system_stock": 22,
      "physical_stock": 20,
      "notes": "Selisih -2 eksemplar, sedang dicek di rak display"
    }
  ]
}
```
* **Response `201 Created`:**
```json
{
  "success": true,
  "message": "Hasil stok opname berhasil disimpan. Ditemukan 1 judul buku berselisih.",
  "data": {
    "opname_code": "OPN-2612-001",
    "opname_date": "2026-12-13",
    "total_items_checked": 2,
    "discrepancy_count": 1
  }
}
```

---

## 9. Modul Laporan Inventaris

### 9.1 Rekap Laporan Bulanan & Ekspor (PDF / Excel)
* **Endpoint:** `GET /api/reports/monthly`
* **Akses:** `manajemen` *(serta `admin_operasional` / `staf_gudang` untuk cetak laporan gudang)*
* **Query Params:**
  * `type` (enum, required): `inbound` | `outbound` | `stock` | `opname`
  * `start_date` (date `YYYY-MM-DD`, optional)
  * `end_date` (date `YYYY-MM-DD`, optional)
  * `export` (enum, optional): `json` (default) | `pdf` | `excel`
* **Response `200 OK` (Jika `export=json`):**
```json
{
  "success": true,
  "message": "Data laporan berhasil diambil.",
  "data": {
    "report_type": "inbound",
    "period": "2026-11-01 s/d 2026-11-30",
    "summary": {
      "total_transactions": 5,
      "total_exemplars": 270
    },
    "rows": [ ... ]
  }
}
```
*(Jika `export=pdf` atau `export=excel`, server mengembalikan binary file stream dengan header `Content-Disposition: attachment`).*

### 9.2 Persentase Progres Produksi
* **Endpoint:** `GET /api/reports/production-progress`
* **Akses:** `manajemen`
* **Response `200 OK`:**
```json
{
  "success": true,
  "message": "Data progres produksi berhasil diambil.",
  "data": [
    {
      "book_id": 6,
      "code": "BK-0006",
      "title": "Prinsip Desain Grafis Kontemporer",
      "print_type": "pod",
      "target_quota": 200,
      "received_in_warehouse": 150,
      "shipped_to_author": 138,
      "completion_percentage": 75.0,
      "status": "in_progress"
    }
  ]
}
```

---

## 10. Spesifikasi Event WebSocket (Real-Time)

Komunikasi *real-time* menggunakan **Laravel Echo + Pusher** pada *Private Channel* berbasis peran:

| Channel Name | Event Name | Trigger (Pemicu) | Payload Ringkas |
| :--- | :--- | :--- | :--- |
| `private-role.staf_gudang` | `ShipmentApproved` | `PUT /api/shipments/{id}/approve` (`ready`) | `{ "shipment_code": "TK-2611-003", "title": "Laut Bercerita", "qty": 15 }` |
| `private-role.staf_gudang` | `PrintQuotaRevised` | `POST /api/print-quota-revisions` | `{ "book_code": "BK-0006", "additional_qty": 50 }` |
| `private-role.admin_operasional` | `StockReceiptVerified` | `POST /api/stock-receipts` | `{ "receipt_code": "TM-2612-006", "status": "received", "discrepancy_qty": 0 }` |