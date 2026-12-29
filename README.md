# Fitur Pencarian Transaksi Superstore Menggunakan Linear Search (Iteratif) dan Binary Search (Rekursif)

> **Tugas Besar Analisis Kompleksitas Algoritma (CAK2BAB2)**  
> Semester Ganjil 2026/2027 · Bank Soal No. **25** — _Fitur Pencarian Transaksi (Dashboard Retail)_  
> **Live Demo:** https://tubes-aka-one.vercel.app/

---

## Anggota Kelompok

| Peran          | Nama Lengkap                | NIM          | Kelas    | Kode Dosen |
| -------------- | --------------------------- | ------------ | -------- | ---------- |
| Ketua Kelompok | Fedo Fauzan Sya' Bani       | 103022500071 | SE-49-04 | OCH        |
| Anggota        | Raihan Ilyasa Anshori Lucky | 103022500089 | SE-49-04 | OCH        |

---

## 1. Deskripsi Studi Kasus Permasalahan

### Latar Belakang & User Story

Dalam operasional bisnis ritel dan tim keuangan (_finance_), staf sering kali perlu menelusuri detail transaksi secara cepat ketika pelanggan menanyakan rincian pesanan, jadwal pengiriman, kategori produk, diskon, maupun nilai penjualan. Berdasarkan **Soal No. 25** dari Bank Referensi Tugas Besar, kebutuhan pengguna dirumuskan sebagai berikut:

> _"Sebagai staf finance, saya ingin mencari transaksi berdasarkan `Order ID` dari ~9.994 transaksi, sehingga saya bisa cepat menemukan detail sebuah pesanan saat ada pertanyaan pelanggan."_

Seiring meningkatnya volume transaksi, pemilihan algoritma pencarian yang efisien menjadi sangat penting. Pencarian sekuensial sederhana tidak memerlukan pengurutan data, tetapi jumlah operasinya tumbuh linear terhadap jumlah pesanan ($O(n)$). Sebaliknya, pencarian biner berbasis _divide and conquer_ mampu memangkas ruang pencarian setengahnya di setiap langkah ($O(\log n)$), namun mensyaratkan data diurutkan terlebih dahulu dengan biaya $O(n \log n)$.

Proyek ini mengimplementasikan aplikasi web **Superstore Transaction Search Dashboard** untuk menjalankan pencarian transaksi berdasarkan `Order ID` sekaligus menganalisis dan membandingkan performa **Linear Search (Iteratif)** dan **Binary Search (Rekursif)** secara teoretis maupun empiris.

### Dataset & Struktur Data

Aplikasi memuat dataset asli **Superstore Dataset** (`public/superstore.json`) dari Kaggle yang terdiri atas **9.994 baris item produk** dengan **5.009 `Order ID` unik**. Sebanyak **2.471 pesanan** memiliki lebih dari satu baris produk. Baris dengan `Order ID` yang sama bukan duplikasi data yang harus dihapus, melainkan representasi beberapa item produk di dalam satu pesanan.

Pada tahap _preprocessing_ (`src/data/prepareDataset.ts`), aplikasi mengelompokkan seluruh baris berdasarkan `Order ID` dan mengambil kolom kunci `Order ID` beserta kolom pendukung yang relevan (`Category`, `Sub-Category`, `Discount`, `Sales`, `Quantity`, `Profit`, informasi pelanggan, dan pengiriman) menjadi struktur berikut:

```text
OrderRecord
├── orderId          (kunci pencarian utama)
├── customerId
├── customerName
├── orderDate
├── shipDate
├── shipMode
├── city, state, region, segment, country, postalCode
├── totalSales
├── totalQuantity
├── totalProfit
└── items[]
    ├── rowId
    ├── productId
    ├── productName
    ├── category
    ├── subCategory
    ├── quantity
    ├── discount
    ├── sales
    └── profit
```

Array hasil pengelompokan asli dipertahankan urutannya untuk **Linear Search**, sedangkan salinan terpisah diurutkan berdasarkan `orderId` menggunakan implementasi **Merge Sort** buatan sendiri untuk **Binary Search**.

---

## 2. Deskripsi Algoritma dan Relevansi dengan Studi Kasus

### Relevansi Kedua Algoritma terhadap Studi Kasus

Fitur pencarian transaksi pada dashboard ritel membutuhkan pencarian **exact-match** berdasarkan `Order ID` yang unik per pesanan dan memiliki pola string terstruktur (contoh: `CA-2016-131205`), sehingga dapat dibandingkan secara leksikografis (`<`, `=`, `>`):

1. **Linear Search (Iteratif)** relevan sebagai _baseline_ ketika data transaksi belum terurut, sering bertambah (_append-only_), atau pencarian dilakukan sangat jarang sehingga biaya pengurutan awal tidak sepadan.
2. **Binary Search (Rekursif)** relevan untuk dashboard operasional/finance dengan kumpulan transaksi besar yang dicari berulang kali. Setelah data diurutkan satu kali di awal, setiap pencarian hanya memerlukan jumlah langkah logaritmik terhadap ukuran data.

Membandingkan kedua algoritma ini pada dataset Superstore membantu memperlihatkan perbedaan nyata antara kompleksitas linear $O(n)$ dan logaritmik $O(\log n)$, sekaligus mengukur _trade-off_ biaya _sorting_ awal.

---

### A. Linear Search (Iteratif)

Diimplementasikan pada `LinearSearchStrategy` (`src/algorithms/searchStrategies.ts`). Algoritma memeriksa `orderId` satu per satu secara berurutan dari indeks `0` hingga `data.length - 1`, dan langsung berhenti ketika target ditemukan atau seluruh elemen telah diperiksa.

```text
LINEAR-SEARCH(data, target)
    comparisons = 0
    for i = 0 to data.length - 1
        comparisons = comparisons + 1
        if data[i].orderId == target
            return (data[i], comparisons, FOUND)
    return (NULL, comparisons, NOT_FOUND)
```

**Analisis Kompleksitas Waktu (Iteratif):**  
Operasi dasar (_basic operation_) adalah perbandingan `data[i].orderId == target`:

- **Best Case:** target berada di indeks pertama (`i = 0`), hanya butuh 1 perbandingan:
  $$T_{\text{best}}(n) = 1 \in O(1)$$
- **Average Case:** jika target tersebar seragam pada $n$ posisi, rata-rata jumlah perbandingan adalah:
  $$T_{\text{avg}}(n) = \frac{1 + 2 + \dots + n}{n} = \frac{n + 1}{2} \in O(n)$$
- **Worst Case:** target berada di indeks terakhir (`i = n - 1`) atau tidak ditemukan pada array, sehingga seluruh $n$ elemen diperiksa:
  $$T_{\text{worst}}(n) = n \in O(n)$$
- **Kompleksitas Ruang:** $O(1)$ (hanya menggunakan variabel iterasi lokal).

---

### B. Binary Search (Rekursif)

Diimplementasikan pada `RecursiveBinarySearchStrategy` (`src/algorithms/searchStrategies.ts`). Algoritma hanya dijalankan pada array yang **sudah terurut** berdasarkan `orderId`. Setiap pemanggilan rekursif memeriksa elemen tengah (`middle = floor((left + right) / 2)`), lalu membuang setengah rentang pencarian yang tidak relevan.

```text
BINARY-SEARCH(data, target, left, right)
    if left > right
        return NOT_FOUND

    middle = floor((left + right) / 2)
    comparisons = comparisons + 1
    cmp = COMPARE(target, data[middle].orderId)

    if cmp == 0
        return data[middle]
    else if cmp < 0
        return BINARY-SEARCH(data, target, left, middle - 1)
    else
        return BINARY-SEARCH(data, target, middle + 1, right)
```

**Analisis Kompleksitas Waktu (Rekursif):**  
Relasi rekurensi untuk ukuran masukan $n$ dengan biaya konstan $c$ pada tiap pemanggilan rekursif:
$$T(n) = T\left(\left\lfloor \frac{n}{2} \right\rfloor\right) + c, \quad T(1) = c$$

Dengan ekspansi substitusi berulang hingga ukuran sub-masalah menjadi 1 ($n / 2^k = 1 \implies k = \log_2 n$):
$$T(n) = T\left(\frac{n}{2^k}\right) + k \cdot c = c + c \log_2 n \in O(\log n)$$

- **Best Case:** target tepat berada di indeks tengah awal (`floor((n - 1) / 2)`), selesai dalam 1 perbandingan $\rightarrow O(1)$.
- **Average Case:** pencarian menyempit secara logaritmik hingga menemukan target $\rightarrow O(\log n)$.
- **Worst Case:** pencarian menelusuri jalur terdalam hingga rentang kosong (`left > right`), memerlukan $\lfloor \log_2 n \rfloor + 1$ perbandingan $\rightarrow O(\log n)$.
- **Kompleksitas Ruang:** $O(\log n)$ untuk _call stack_ rekursi.

---

### C. Implementasi Sorting Manual (Custom Merge Sort)

Sesuai ketentuan teknis (dilarang menggunakan fungsi pencarian/pengurutan bawaan bahasa pemrograman seperti `Array.sort()`, `Array.find()`, atau `indexOf()`), seluruh algoritma inti diimplementasikan sendiri:

- **Merge Sort Rekursif (`src/algorithms/mergeSort.ts`):** digunakan untuk mengurutkan salinan data berdasarkan `orderId` dengan fungsi pembanding leksikografis `compareOrderIds` yang juga dipakai oleh Binary Search. Kompleksitas waktu $O(n \log n)$ pada semua kasus dan ruang $O(n)$.
- **Insertion Sort Manual (`median` di `src/algorithms/benchmark.ts`):** digunakan untuk mencari nilai median 3 sampel waktu tanpa memakai `Array.sort()`.
- Waktu pengurutan awal diukur terpisah (`sortingTimeMs` pada dataset penuh — tercatat `7.200 ms` pada sesi pengujian Chrome — dan `binarySortMs` per ukuran benchmark) dan tidak pernah dicampur ke dalam pengukuran waktu pencarian.

---

### D. Arsitektur Strategy Pattern

Kedua algoritma diakses melalui satu kontrak antarmuka yang sama (`src/algorithms/searchStrategies.ts`) sesuai spesifikasi Soal No. 25 agar dapat saling ditukar tanpa mengubah kode pemanggil:

- **`SearchStrategy` (Interface):** kontrak bersama dengan properti `mode`, `name`, dan method `search(data, targetOrderId)`.
- **`LinearSearchStrategy` & `RecursiveBinarySearchStrategy`:** implementasi konkret masing-masing algoritma.
- **`SearchContext`:** menerima _strategy_ melalui _constructor_ atau `setStrategy()`, lalu mengeksekusi pencarian melalui `context.execute(data, targetOrderId)` dan mengembalikan struktur hasil seragam (`record`, `comparisons`, `found`, `executionTimeMs`).

---

## 3. Teknologi yang Digunakan

- **React 19 + TypeScript 5.8** — antarmuka web interaktif dengan pengetikan statis
- **Vite 7** — _development server_ lokal dan _build tool_
- **CSS Responsif** — tata letak dashboard tanpa framework UI eksternal
- **SVG Native** — grafik perbandingan _running time_
- **Dataset JSON Lokal (`public/superstore.json`)** — berjalan 100% lokal tanpa API eksternal atau database
- **Vercel** — hosting demo aplikasi (https://tubes-aka-one.vercel.app/)

---

## 4. Cara Menjalankan Aplikasi Secara Lokal

### Prasyarat

- **Node.js** versi `20.19+` atau `22.12+`
- **npm** (terpasang bersama Node.js)

### Langkah Instalasi & Menjalankan

```bash
git clone https://github.com/indukfedo-lab/AKA---Final-Assignment.git
cd AKA---Final-Assignment

# Install dependensi
npm install

# Jalankan aplikasi secara lokal
npm run dev
```

Buka URL lokal yang ditampilkan Vite pada browser (umumnya `http://localhost:5173`), atau akses versi demo online di https://tubes-aka-one.vercel.app/.

Untuk memeriksa _build_ produksi secara lokal:

```bash
npm run build
npm run preview
```

### Alur Penggunaan Singkat

1. **Tab `Transaction Search`:** masukkan `Order ID` (contoh: `CA-2016-131205`), pilih mode **Linear Search** atau **Binary Search**, lalu klik **Run search**. Aplikasi menampilkan detail pelanggan, jadwal pengiriman, ringkasan nilai pesanan, tabel seluruh item produk (`Category`, `Discount`, `Qty`, `Sales`), serta metrik `Comparisons` dan `Avg. Search Time`.
2. **Tab `Algorithm Benchmark`:** klik **Run benchmark** untuk menjalankan pengujian otomatis pada 6 ukuran data asli (`n = 100, 250, 400, 600, 800, 1000`) di 3 skenario (_Best_, _Average_, _Worst Case_), lalu menampilkan grafik dan tabel hasil pengukuran.

---

## 5. Screenshot Aplikasi dan Penjelasannya

### A. Halaman Transaction Search — Linear Search (Iteratif)

![Tampilan Transaction Search dengan Linear Search](screenshots/01-search-linear.png)

**Penjelasan:**  
Menampilkan hasil pencarian transaksi `CA-2016-131205` (pelanggan _Anna Andreadi_, 4 baris produk dari kategori _Furniture_ dan _Office Supplies_ dengan total sales `USD 291.74` dan net profit `USD 79.04`) pada ruang pencarian 5.009 pesanan unik menggunakan **Linear Search (Iterative)**. Karena pesanan tersebut berada pada urutan ke-3.009, Linear Search membutuhkan **`3.009` perbandingan** dengan rata-rata waktu pencarian **`0.0448 ms/search`** (`44.8 µs/search`, $O(n)$).

### B. Halaman Transaction Search — Binary Search (Rekursif)

![Tampilan Transaction Search dengan Binary Search](screenshots/02-search-binary.png)

**Penjelasan:**  
Menampilkan pencarian pada `Order ID` yang sama (`CA-2016-131205`) menggunakan **Binary Search (Recursive)** pada salinan array yang telah diurutkan dengan _Custom Merge Sort_. Detail transaksi yang ditemukan identik, namun jumlah perbandingannya turun drastis menjadi hanya **`12` perbandingan** (~**250,8×** lebih sedikit) dengan waktu rata-rata **`0.365 µs/search`** (~**122,7×** lebih cepat). Catatan di bawah pemilih algoritma menampilkan biaya _sorting_ awal sebesar **`7.200 ms`** yang diukur terpisah dari waktu pencarian.

### C. Halaman Transaction Search — Order ID Tidak Ditemukan (Linear vs Binary)

![Tampilan Order ID Tidak Ditemukan dengan Linear Search](screenshots/03a-search-not-found-linear.png)
![Tampilan Order ID Tidak Ditemukan dengan Binary Search](screenshots/03b-search-not-found-binary.png)

**Penjelasan:**  
Menunjukkan perbandingan langsung status `NOT FOUND` saat pengguna mencari `Order ID` yang tidak terdaftar (`XX-9999-000000`) pada seluruh 5.009 pesanan unik:

- **Linear Search (Iteratif):** memeriksa seluruh **`5.009` elemen** dengan rata-rata waktu **`0.0304 ms/search`** (`30.4 µs/search`).
- **Binary Search (Rekursif):** berhenti hanya dalam **`13` perbandingan** ($\lfloor \log_2 5009 \rfloor + 1$, ~**385,3×** lebih sedikit) dengan rata-rata waktu **`0.260 µs/search`** (~**116,9×** lebih cepat).

### D. Halaman Algorithm Benchmark

![Tampilan Halaman Algorithm Benchmark](screenshots/04-benchmark-page.png)

**Penjelasan:**  
Menampilkan halaman _Performance Lab_ setelah tombol **Run benchmark** selesai dieksekusi (`BENCHMARK COMPLETED · 18 data points per algorithm`). Halaman merangkum konfigurasi pengujian (6 ukuran data asli `100 · 250 · 400 · 600 · 800 · 1000`, timer `performance.now()`, dan persiapan _Custom Merge Sort_), dilanjutkan grafik perbandingan dan tabel pengukuran detail untuk seluruh skenario.

---

## 6. Pengujian Benchmark dan Grafik Running Time

### Metodologi Pengukuran & Persiapan Data Uji

- **Data uji:** diambil langsung dari dataset asli Superstore (`OrderRecord` unik hasil pengelompokan) menggunakan _distributed sampling_ (`selectDistributed` pada `src/algorithms/benchmark.ts`) dari 5.009 pesanan unik untuk **6 ukuran data: `n = 100, 250, 400, 600, 800, 1000`**. Karena jumlah pesanan unik mencukupi, tidak digunakan data acak sintetis maupun duplikasi.
- **Timer presisi tinggi:** menggunakan `performance.now()`. Hanya eksekusi fungsi pencarian yang masuk ke dalam pengukuran waktu; proses `fetch`, _grouping_, _sorting_ awal, penghitungan _comparisons_, dan render UI dipisahkan sepenuhnya.
- **Pengukuran pada halaman Benchmark (`src/algorithms/benchmark.ts`):**
  - Dilakukan _warm-up_ (`25` putaran untuk pencarian dan `10` putaran untuk Merge Sort, tidak masuk pengukuran) agar JIT compiler JavaScript stabil.
  - Jumlah pengulangan (_rounds_) dikalibrasi otomatis agar setiap batch berjalan minimal `15 ms` sehingga tidak terdistorsi oleh batas resolusi timer browser.
  - Dijalankan `3` batch pengukuran dan diambil nilai **median**, lalu dinormalisasi per satu pencarian.
  - Waktu Merge Sort awal diukur satu kali per ukuran `n` dan dipakai bersama oleh skenario _Best_, _Average_, dan _Worst Case_.
  - Penghitungan `comparisons` dilakukan di luar timer karena nilainya deterministik untuk pasangan dataset, algoritma, dan target yang sama.
- **Pengukuran pada panel Search (`src/algorithms/searchStrategies.ts`):** menjalankan `100` _warm-up_, lalu `3` batch dengan jumlah pengulangan adaptif (`500`–`25.000` kali berdasarkan jumlah perbandingan) dan mengambil nilai median, sedangkan `comparisons` diambil dari 1 kali eksekusi aktual di luar timer.

### Alasan Pemilihan Skenario Uji

| Skenario         | Target Linear Search                                                     | Target Binary Search                                                                                                                     | Alasan Pemilihan Skenario                                                                                                                                          |
| ---------------- | ------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Best Case**    | Elemen indeks pertama (`index = 0`) pada sampel asli                     | Elemen tepat di indeks tengah awal (`floor((n - 1) / 2)`) pada sampel terurut                                                            | Merepresentasikan kondisi paling optimal di mana kedua algoritma langsung menemukan target pada perbandingan ke-1 ($O(1)$).                                        |
| **Average Case** | 24 target yang diambil tersebar merata pada sampel (`selectDistributed`) | 24 target yang sama pada sampel terurut                                                                                                  | Merepresentasikan pola query sehari-hari staf finance di mana pesanan yang dicari tersebar di awal, tengah, dan akhir dataset.                                     |
| **Worst Case**   | `Order ID` yang tidak ditemukan (target yang sama dengan Binary Search)  | `Order ID` tidak ditemukan pada celah penyisipan (_gap_) dengan kedalaman rekursi maksimum dari $n + 1$ celah (`findWorstMissingTarget`) | Memaksa Linear Search memeriksa seluruh $n$ elemen dan memaksa Binary Search menelusuri jalur terdalam hingga gagal ($\lfloor \log_2 n \rfloor + 1$ perbandingan). |

---

### Grafik Perbandingan Running Time

_(Catatan: grafik pada aplikasi ditampilkan dalam satuan `ms / search`, sedangkan tabel pengukuran di bawahnya ditampilkan dalam satuan `µs / search` di mana `1 ms = 1.000 µs`.)_

#### 1. Grafik Best Case

![Grafik Running Time Best Case](screenshots/05-chart-best-case.png)

#### 2. Grafik Average Case

![Grafik Running Time Average Case](screenshots/06-chart-average-case.png)

#### 3. Grafik Worst Case

![Grafik Running Time Worst Case](screenshots/07-chart-worst-case.png)

---

### Tabel Hasil Pengukuran Empiris

#### A. Best Case

| Ukuran Data (`n`) | Linear Time (µs/search) | Binary Time (µs/search) | Linear Comparisons | Binary Comparisons | Binary Sort Setup (ms) |
| ----------------: | ----------------------: | ----------------------: | -----------------: | -----------------: | ---------------------: |
|               100 |                   0.006 |                   0.009 |                  1 |                  1 |                  0.009 |
|               250 |                   0.006 |                   0.009 |                  1 |                  1 |                  0.028 |
|               400 |                   0.006 |                   0.010 |                  1 |                  1 |                  0.063 |
|               600 |                   0.006 |                   0.009 |                  1 |                  1 |                  0.112 |
|               800 |                   0.006 |                   0.010 |                  1 |                  1 |                  0.161 |
|              1000 |                   0.007 |                   0.011 |                  1 |                  1 |                  0.214 |

#### B. Average Case

| Ukuran Data (`n`) | Linear Time (µs/search) | Binary Time (µs/search) | Linear Comparisons | Binary Comparisons | Binary Sort Setup (ms) |
| ----------------: | ----------------------: | ----------------------: | -----------------: | -----------------: | ---------------------: |
|               100 |                   0.150 |                   0.068 |              50,04 |               6,17 |                  0.009 |
|               250 |                   0.350 |                   0.104 |             125,04 |               7,38 |                  0.028 |
|               400 |                   0.765 |                   0.087 |             200,04 |               7,79 |                  0.063 |
|               600 |                   1.009 |                   0.101 |             300,04 |               8,46 |                  0.112 |
|               800 |                   1.457 |                   0.122 |             400,04 |               8,21 |                  0.161 |
|              1000 |                   2.165 |                   0.125 |             500,04 |               8,83 |                  0.214 |

#### C. Worst Case

| Ukuran Data (`n`) | Linear Time (µs/search) | Binary Time (µs/search) | Linear Comparisons | Binary Comparisons | Binary Sort Setup (ms) |
| ----------------: | ----------------------: | ----------------------: | -----------------: | -----------------: | ---------------------: |
|               100 |                   0.258 |                   0.214 |                100 |                  7 |                  0.009 |
|               250 |                   0.531 |                   0.172 |                250 |                  8 |                  0.028 |
|               400 |                   0.888 |                   0.185 |                400 |                  9 |                  0.063 |
|               600 |                   1.410 |                   0.249 |                600 |                 10 |                  0.112 |
|               800 |                   2.014 |                   0.235 |                800 |                 10 |                  0.161 |
|              1000 |                   2.478 |                   0.259 |              1.000 |                 10 |                  0.214 |

**Lingkungan Pengujian:**

- **Operating System:** Windows 11 Home Single Language 64-bit (10.0, Build 26300)
- **Processor:** Intel(R) Core(TM) 5 210H (12 CPUs), ~2.2 GHz
- **RAM:** 32.768 MB (32 GB)
- **Browser:** Google Chrome
- **Deployment:** Vercel (https://tubes-aka-one.vercel.app/)

---

## 7. Rangkuman Kelas Kompleksitas Algoritma

| Aspek                                 | Linear Search (Iteratif) | Binary Search (Rekursif)             |
| ------------------------------------- | ------------------------ | ------------------------------------ |
| **Paradigma**                         | Brute Force / Iteratif   | Divide and Conquer / Rekursif        |
| **Prasyarat Data**                    | Tidak perlu terurut      | Wajib terurut berdasarkan `Order ID` |
| **Biaya Preprocessing (Sorting)**     | Tidak ada ($O(1)$)       | Custom Merge Sort $O(n \log n)$      |
| **Kompleksitas Waktu — Best Case**    | $O(1)$                   | $O(1)$                               |
| **Kompleksitas Waktu — Average Case** | $O(n)$                   | $O(\log n)$                          |
| **Kompleksitas Waktu — Worst Case**   | $O(n)$                   | $O(\log n)$                          |
| **Kompleksitas Ruang**                | $O(1)$                   | $O(\log n)$ (_recursion call stack_) |
| **Total Biaya $R$ Pencarian (Worst)** | $O(R \cdot n)$           | $O(n \log n + R \log n)$             |

---

## 8. Analisis Perbandingan (Empiris vs Teori) & Mini ADR

### A. Analisis Kesesuaian Hasil Empiris dengan Teori

1. **Best Case ($O(1)$ vs $O(1)$):**  
   Sesuai teori, kedua algoritma tepat memerlukan **`1` perbandingan** untuk seluruh ukuran data (`n = 100` hingga `1000`). Hasil empiris menunjukkan _running time_ yang konstan dan tidak meningkat terhadap `n`: Linear Search stabil di **`0.006–0.007 µs/search`** dan Binary Search stabil di **`0.009–0.011 µs/search`**. Kedua garis tampak mendatar di dasar grafik karena nilainya jauh lebih kecil dibanding batas skala sumbu Y (`0.0012 ms = 1.2 µs`). Linear Search sedikit lebih cepat secara konstanta (~`0.006 µs` vs `0.009–0.011 µs`) karena hanya melakukan satu perbandingan `===` pada indeks `0`, sedangkan Binary Search memiliki _overhead_ pemanggilan fungsi rekursif, penghitungan `Math.floor((left + right) / 2)`, dan fungsi pembanding `compareOrderIds`.

2. **Average Case ($O(n)$ vs $O(\log n)$):**  
   Pada 24 target yang tersebar merata, rata-rata perbandingan Linear Search sangat akurat mengikuti rumus teoretis $\approx \frac{n}{2}$ (`50,04` pada `n = 100` hingga `500,04` pada `n = 1000`). Dampaknya terlihat jelas pada grafik Average Case: _running time_ Linear Search naik tajam mengikuti pertumbuhan linear dari **`0.150 µs/search`** (`n = 100`) menjadi **`2.165 µs/search`** (`n = 1000`) — meningkat **14,4×** saat ukuran data naik 10×. Sebaliknya, Binary Search hanya naik dari **`6,17`** menjadi **`8,83` perbandingan**, dengan waktu eksekusi yang tetap sangat landai dari **`0.068 µs/search`** ke **`0.125 µs/search`** (hanya naik **1,84×**). Pada `n = 1000`, Binary Search tercatat **17,3× lebih cepat** daripada Linear Search.

3. **Worst Case ($O(n)$ vs $O(\log n)$):**  
   Ketika `Order ID` tidak ditemukan, Linear Search memeriksa tepat seluruh `n` elemen (`100` hingga `1.000` perbandingan), membuat waktu eksekusinya meningkat **9,6×** dari **`0.258 µs/search`** (`n = 100`) menjadi **`2.478 µs/search`** (`n = 1000`) — sangat dekat dengan kenaikan teoretis 10× untuk $O(n)$. Sebaliknya, Binary Search tepat mengikuti batas teoretis $\lfloor \log_2 n \rfloor + 1$ perbandingan (`7, 8, 9, 10, 10, 10`), sehingga waktu eksekusinya hanya naik **1,21×** dari **`0.214 µs/search`** ke **`0.259 µs/search`**. Pada `n = 1000`, Binary Search **9,6× lebih cepat** per pencarian dibandingkan Linear Search.

4. **Pengaruh Lingkungan Eksekusi JavaScript:**  
   Sedikit fluktuasi lokal pada nilai Binary Search (misalnya `0.214 µs` pada `n = 100` lalu `0.172 µs` pada `n = 250`, atau `0.249 µs` pada `n = 600` lalu `0.235 µs` pada `n = 800` pada _worst case_) merupakan fenomena wajar pada skala sub-mikrodetik akibat optimasi _Just-In-Time (JIT)_ engine V8 Chrome, _CPU cache_, dan _garbage collection_. Secara keseluruhan, tren kurva dan pertumbuhan jumlah perbandingan sepenuhnya mengonfirmasi analisis asimtotik $O(n)$ vs $O(\log n)$.

---

### B. Mini ADR (Architecture Decision Record)

- **Judul:** Pemilihan Strategi Pencarian Transaksi Berdasarkan `Order ID` pada Dashboard Retail Superstore
- **Status:** Diterima (_Accepted_)
- **Konteks:**  
  Staf finance perlu mencari detail pesanan berdasarkan `Order ID` pada dataset Superstore (5.009 pesanan unik dari 9.994 baris produk). Aplikasi menyediakan **Linear Search (Iteratif)** tanpa pengurutan dan **Binary Search (Rekursif)** yang memerlukan _sorting_ awal menggunakan _Custom Merge Sort_ ($O(n \log n)$), keduanya dibungkus dalam _Strategy Pattern_ (`SearchStrategy`).
- **Keputusan:**
  1. **Gunakan Linear Search** apabila:
     - Ukuran data kecil,
     - Data belum terurut dan sangat sering berubah (_write-heavy_) sehingga biaya _re-sorting_ terlalu tinggi, atau
     - Frekuensi pencarian ($R$) sangat rendah (hanya satu atau beberapa kali pencarian).
  2. **Gunakan Binary Search** apabila:
     - Ukuran data menengah hingga besar (seperti ribuan pesanan transaksi historis Superstore),
     - Data relatif statis (_read-heavy_) sehingga cukup diurutkan sekali di awal atau dijaga tetap terurut, dan
     - Pencarian dilakukan berulang kali dalam operasional dashboard.
- **Analisis Trade-Off Biaya Sorting di Depan:**  
  Untuk $n$ pesanan unik dan $R$ kali pencarian pada skenario terburuk:
  - Total biaya **Linear Search**: $O(R \cdot n)$
  - Total biaya **Binary Search** (termasuk 1× Merge Sort awal): $O(n \log n + R \log n)$

  Berdasarkan hasil empiris pada **`n = 1000`**:
  - Biaya _sorting_ awal (`Custom Merge Sort`): **`0.214 ms`** (`214 µs`).
  - Penghematan waktu per pencarian pada **Worst Case**: `2.478 − 0.259 = 2.219 µs/search` $\rightarrow$ titik impas (_break-even_) tercapai setelah sekitar **`97` pencarian** ($\frac{214}{2.219}$).
  - Penghematan waktu per pencarian pada **Average Case**: `2.165 − 0.125 = 2.040 µs/search` $\rightarrow$ titik impas tercapai setelah sekitar **`105` pencarian** ($\frac{214}{2.040}$).
  - Jika staf hanya melakukan `1`–`50` pencarian pada data yang selalu berubah dan harus diurutkan ulang setiap kali, **Linear Search** lebih hemat secara total. Namun untuk dashboard finance dengan ratusan hingga ribuan pencarian berulang pada data terurut, **Binary Search** jauh lebih unggul dan skalabel.

- **Konsekuensi:**  
  Penerapan _Strategy Pattern_ memungkinkan sistem mengganti strategi pencarian secara dinamis tanpa mengubah kode UI atau alur pemanggil, sehingga keputusan arsitektur dapat disesuaikan dengan pertumbuhan dataset dan frekuensi query.

---

## 9. Struktur Folder Repositori

```text
AKA---Final-Assignment/
├── public/
│   ├── aka-logo.png
│   └── superstore.json
├── screenshots/
│   ├── 01-search-linear.png
│   ├── 02-search-binary.png
│   ├── 03a-search-not-found-linear.png
│   ├── 03b-search-not-found-binary.png
│   ├── 04-benchmark-page.png
│   ├── 05-chart-best-case.png
│   ├── 06-chart-average-case.png
│   └── 07-chart-worst-case.png
├── src/
│   ├── algorithms/
│   │   ├── benchmark.ts
│   │   ├── mergeSort.ts
│   │   └── searchStrategies.ts
│   ├── components/
│   │   ├── BenchmarkChart.tsx
│   │   └── MetricCard.tsx
│   ├── data/
│   │   └── prepareDataset.ts
│   ├── App.tsx
│   ├── main.tsx
│   ├── styles.css
│   └── types.ts
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
└── README.md
```

---

## 10. Referensi

1. Superstore Dataset Final — Kaggle: https://www.kaggle.com/datasets/vivek468/superstore-dataset-final
2. Cormen, T. H., Leiserson, C. E., Rivest, R. L., & Stein, C. (2022). _Introduction to Algorithms_ (4th ed.). MIT Press.
3. Levitin, A. (2012). _Introduction to the Design and Analysis of Algorithms_ (3rd ed.). Pearson.
4. Refactoring.Guru — Strategy Design Pattern: https://refactoring.guru/design-patterns/strategy
5. MDN Web Docs — `Performance.now()`: https://developer.mozilla.org/en-US/docs/Web/API/Performance/now
6. Dokumentasi Resmi React: https://react.dev/
7. Dokumentasi Resmi TypeScript: https://www.typescriptlang.org/docs/
8. Dokumentasi Resmi Vite: https://vite.dev/
