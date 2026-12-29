# Fitur Pencarian Transaksi Superstore Menggunakan Linear Search (Iteratif) dan Binary Search (Rekursif)

> **Tugas Besar Analisis Kompleksitas Algoritma (CAK2BAB2)**  
> Semester Ganjil 2026/2027 · Bank Soal No. **25** — *Fitur Pencarian Transaksi (Dashboard Retail)*  
> **Live Demo:** https://tubes-aka-one.vercel.app/

---

## Anggota Kelompok

| Peran | Nama Lengkap | NIM | Kelas | Kode Dosen |
|---|---|---|---|---|
| Ketua Kelompok | Fedo Fauzan Sya' Bani | 103022500071 | SE-49-04 | OCH |
| Anggota | Raihan Ilyasa Anshori Lucky | 103022500089 | SE-49-04 | OCH |

---

## 1. Deskripsi Studi Kasus Permasalahan

### Latar Belakang & User Story
Dalam operasional bisnis ritel dan tim keuangan (*finance*), staf sering kali perlu menelusuri detail transaksi secara cepat ketika pelanggan menanyakan rincian pesanan, jadwal pengiriman, kategori produk, diskon, maupun nilai penjualan. Berdasarkan **Soal No. 25** dari Bank Referensi Tugas Besar, kebutuhan pengguna dirumuskan sebagai berikut:

> *"Sebagai staf finance, saya ingin mencari transaksi berdasarkan `Order ID` dari ~9.994 transaksi, sehingga saya bisa cepat menemukan detail sebuah pesanan saat ada pertanyaan pelanggan."*

Seiring meningkatnya volume transaksi, pemilihan algoritma pencarian yang efisien menjadi sangat penting. Pencarian sekuensial sederhana tidak memerlukan pengurutan data, tetapi jumlah operasinya tumbuh linear terhadap jumlah pesanan ($O(n)$). Sebaliknya, pencarian biner berbasis *divide and conquer* mampu memangkas ruang pencarian setengahnya di setiap langkah ($O(\log n)$), namun mensyaratkan data diurutkan terlebih dahulu dengan biaya $O(n \log n)$.

Proyek ini mengimplementasikan aplikasi web **Superstore Transaction Search Dashboard** yang mendukung pemilihan algoritma (iteratif vs rekursif), **penentuan ukuran input (`n`) secara manual** baik pada mode pencarian maupun mode benchmark, serta visualisasi tabel dan grafik *running time* untuk menganalisis efisiensi kedua algoritma secara teoretis dan empiris.

### Dataset & Struktur Data
Aplikasi memuat dataset asli **Superstore Dataset** (`public/superstore.json`) dari Kaggle yang terdiri atas **9.994 baris item produk** dengan **5.009 `Order ID` unik**. Sebanyak **2.471 pesanan** memiliki lebih dari satu baris produk. Baris dengan `Order ID` yang sama bukan duplikasi data yang harus dihapus, melainkan representasi beberapa item produk di dalam satu pesanan.

Pada tahap *preprocessing* (`src/data/prepareDataset.ts`), aplikasi mengelompokkan seluruh baris berdasarkan `Order ID` dan mengambil kolom kunci `Order ID` beserta kolom pendukung yang relevan (`Category`, `Sub-Category`, `Discount`, `Sales`, `Quantity`, `Profit`, informasi pelanggan, dan pengiriman) menjadi struktur berikut:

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

1. **Linear Search (Iteratif)** relevan sebagai *baseline* ketika data transaksi belum terurut, berukuran kecil, sering bertambah (*append-only*), atau pencarian dilakukan sangat jarang sehingga biaya pengurutan awal tidak sepadan.
2. **Binary Search (Rekursif)** relevan untuk dashboard operasional/finance dengan kumpulan transaksi menengah hingga besar yang dicari berulang kali. Setelah data diurutkan satu kali di awal, setiap pencarian hanya memerlukan jumlah langkah logaritmik terhadap ukuran data.

Membandingkan kedua algoritma ini pada berbagai ukuran masukan (dari `n = 50` hingga `n = 5.000` pesanan unik) memperlihatkan secara nyata perbedaan pertumbuhan $O(n)$ dan $O(\log n)$, titik *crossover* pada ukuran kecil, serta *trade-off* biaya *sorting* awal.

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
Operasi dasar (*basic operation*) adalah perbandingan `data[i].orderId == target`:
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
- **Kompleksitas Ruang:** $O(\log n)$ untuk *call stack* rekursi.

---

### C. Implementasi Sorting Manual (Custom Merge Sort)
Sesuai ketentuan teknis (dilarang menggunakan fungsi pencarian/pengurutan bawaan bahasa pemrograman seperti `Array.sort()`, `Array.find()`, atau `indexOf()`), seluruh algoritma inti diimplementasikan sendiri:
- **Merge Sort Rekursif (`src/algorithms/mergeSort.ts`):** digunakan untuk mengurutkan salinan data berdasarkan `orderId` dengan fungsi pembanding leksikografis `compareOrderIds` yang juga dipakai oleh Binary Search. Kompleksitas waktu $O(n \log n)$ pada semua kasus dan ruang $O(n)$.
- **Insertion Sort Manual (`median` di `src/algorithms/benchmark.ts`):** digunakan untuk mencari nilai median 3 sampel waktu tanpa memakai `Array.sort()`.
- Waktu pengurutan awal diukur terpisah (`sortingTimeMs` untuk ukuran aktif di Search Console dan `binarySortMs` untuk tiap ukuran di Benchmark) dan tidak pernah dicampur ke dalam pengukuran waktu pencarian.

---

### D. Arsitektur Strategy Pattern
Kedua algoritma diakses melalui satu kontrak antarmuka yang sama (`src/algorithms/searchStrategies.ts`) sesuai spesifikasi Soal No. 25 agar dapat saling ditukar tanpa mengubah kode pemanggil:
- **`SearchStrategy` (Interface):** kontrak bersama dengan properti `mode`, `name`, dan method `search(data, targetOrderId)`.
- **`LinearSearchStrategy` & `RecursiveBinarySearchStrategy`:** implementasi konkret masing-masing algoritma.
- **`SearchContext`:** menerima *strategy* melalui *constructor* atau `setStrategy()`, lalu mengeksekusi pencarian melalui `context.execute(data, targetOrderId)` dan mengembalikan struktur hasil seragam (`record`, `comparisons`, `found`, `executionTimeMs`).

---

## 3. Teknologi & Fitur Utama Aplikasi

### Teknologi
- **React 19 + TypeScript 5.8** — antarmuka web interaktif dengan pengetikan statis
- **Vite 7** — *development server* lokal dan *build tool*
- **CSS Responsif** — tata letak dashboard tanpa framework UI eksternal
- **SVG Native** — visualisasi grafik perbandingan *running time*
- **Dataset JSON Lokal (`public/superstore.json`)** — berjalan 100% lokal tanpa API eksternal atau database
- **Vercel** — hosting demo publik (https://tubes-aka-one.vercel.app/)

### Fitur Penentuan Ukuran Input Manual (`Input Size`)
Aplikasi mendukung pengaturan ukuran input secara dinamis pada **kedua halaman**:
1. **Halaman `Transaction Search` — Kontrol `Input size (n)`:**
   - Pengguna dapat menentukan jumlah pesanan aktif dalam rentang `1–5.009` pesanan unik lalu menekan **Apply** (atau kembali ke dataset penuh lewat **Use full dataset**).
   - Saat mode sampel aktif, ruang pencarian (`SEARCH SPACE`) dan biaya pengurutan awal (`BINARY SORT SETUP`) langsung dihitung ulang secara dinamis untuk ukuran `n` tersebut, disertai validasi input bilangan bulat `1–5.009`.
2. **Halaman `Algorithm Benchmark` — Panel `BENCHMARK CONFIGURATION (Input sizes)`:**
   - Menyediakan 6 ukuran default (`100, 250, 400, 600, 800, 1.000`) dalam bentuk *chip* yang dapat dihapus satu per satu.
   - Pengguna dapat menambahkan ukuran kustom (`1–5.009`, maksimal **10 ukuran** per pengujian) lewat input `Custom input size` + tombol **`+ Add size`**, atau mengembalikan ke konfigurasi awal lewat **`Reset defaults`**.
   - Ukuran yang dimasukkan otomatis diurutkan menaik (*ascending*), dilengkapi validasi rentang (`1–5.009`), pencegahan duplikat, dan penonaktifan tombol **Run benchmark** apabila belum ada ukuran yang dipilih.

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

Untuk memeriksa *build* produksi secara lokal:

```bash
npm run build
npm run preview
```

### Langkah Penggunaan Aplikasi
1. **Tab `Transaction Search`:**
   - Atur `Input size (n)` jika ingin menguji ukuran sampel tertentu (default `5.009` pesanan penuh), lalu klik **Apply**.
   - Masukkan `Order ID` (contoh: `CA-2016-131205`), pilih **Linear Search** atau **Binary Search**, lalu klik **Run search** untuk melihat detail transaksi (`Category`, `Discount`, `Qty`, `Sales`, `Profit`), jumlah perbandingan, dan rata-rata waktu pencarian.
2. **Tab `Algorithm Benchmark`:**
   - Gunakan 6 ukuran default (`100, 250, 400, 600, 800, 1.000`) atau sesuaikan daftar ukuran pada panel **Input sizes (n)** (misal: `50, 200, 500, 1.000, 2.500, 5.000`).
   - Klik **Run benchmark** untuk melihat grafik perbandingan dan tabel pengukuran *Best*, *Average*, serta *Worst Case*.

---

## 5. Screenshot Aplikasi dan Penjelasannya

### A. Halaman Transaction Search — Linear Search (Iteratif) dengan Input Size Manual
![Tampilan Transaction Search dengan Linear Search](screenshots/01-search-linear.png)

**Penjelasan:**  
Menampilkan antarmuka pencarian transaksi `CA-2016-131205` (pelanggan *Anna Andreadi*, 4 baris produk dari kategori *Furniture* dan *Office Supplies* dengan total sales `USD 291.74` dan net profit `USD 79.04`) lengkap dengan kontrol **`Input size (n)`** (`5009` pesanan unik, tombol **Apply** dan **Use full dataset**) menggunakan **Linear Search (Iterative)**. Karena pesanan berada pada urutan ke-3.009, Linear Search membutuhkan **`3.009` perbandingan** dengan rata-rata waktu **`0.1166 ms/search`** (`116.6 µs/search`, $O(n)$).

### B. Halaman Transaction Search — Binary Search (Rekursif) dengan Input Size Manual
![Tampilan Transaction Search dengan Binary Search](screenshots/02-search-binary.png)

**Penjelasan:**  
Menampilkan pencarian pada `Order ID` dan ukuran input yang sama (`CA-2016-131205`, `Input size (n) = 5009`) menggunakan **Binary Search (Recursive)** pada salinan array yang telah diurutkan dengan *Custom Merge Sort*. Detail transaksi yang ditemukan identik, namun jumlah perbandingannya turun drastis menjadi hanya **`12` perbandingan** (~**250,8×** lebih sedikit) dengan waktu rata-rata **`0.902 µs/search`** (~**129,3×** lebih cepat). Catatan di bawah pemilih algoritma menampilkan biaya *sorting* awal sebesar **`10.500 ms`** yang diukur terpisah dari waktu pencarian.

### C. Halaman Transaction Search — Order ID Tidak Ditemukan (Linear vs Binary)
![Tampilan Order ID Tidak Ditemukan dengan Linear Search](screenshots/03a-search-not-found-linear.png)
![Tampilan Order ID Tidak Ditemukan dengan Binary Search](screenshots/03b-search-not-found-binary.png)

**Penjelasan:**  
Menunjukkan perbandingan langsung status `NOT FOUND` pada `Input size (n) = 5009` saat pengguna mencari `Order ID` yang tidak terdaftar (`XX-9999-000000`):
- **Linear Search (Iteratif):** memeriksa seluruh **`5.009` elemen** dengan rata-rata waktu **`0.1682 ms/search`** (`168.2 µs/search`).
- **Binary Search (Rekursif):** berhenti hanya dalam **`13` perbandingan** ($\lfloor \log_2 5009 \rfloor + 1$, ~**385,3×** lebih sedikit) dengan rata-rata waktu **`0.676 µs/search`** (~**248,8×** lebih cepat).

### D. Halaman Transaction Search — Mode Sampel Ukuran Input Kustom (`n = 500`)
![Tampilan Mode Sampel Ukuran Input Manual n=500](screenshots/03c-search-custom-input-sample.png)

**Penjelasan:**  
Memperlihatkan fitur penentuan ukuran input manual saat pengguna mengubah **`Input size (n)`** menjadi **`500`** lalu menekan **Apply**. Ruang pencarian (`SEARCH SPACE`) langsung berubah menjadi **`500 unique Order IDs`**, biaya *sorting* awal turun dari `10.500 ms` menjadi **`0.200 ms`**, muncul pemberitahuan *"Mode sampel aktif. Pesanan di luar sampel tidak akan ditemukan."*, dan pencarian `CA-2016-131205` (yang berada di urutan ke-3.009) berhenti dalam tepat **`9` perbandingan** ($\lfloor \log_2 500 \rfloor + 1$) dengan waktu **`0.272 µs/search`**.

### E. Halaman Algorithm Benchmark & Konfigurasi Ukuran Input Manual
![Tampilan Halaman Algorithm Benchmark](screenshots/04-benchmark-page.png)
![Konfigurasi Ukuran Input Manual Benchmark](screenshots/08-benchmark-custom-input-config.png)

**Penjelasan:**  
Menampilkan halaman *Performance Lab* beserta panel **`BENCHMARK CONFIGURATION — Input sizes (n)`** yang memungkinkan pengguna menambah, menghapus, dan mereset ukuran masukan secara manual hingga maksimal 10 ukuran dalam rentang `1–5.009` pesanan unik sebelum menekan **Run benchmark**.

---

## 6. Tahapan Analisis, Metodologi Pengujian & Grafik Running Time

### Tahapan Analisis yang Dilakukan
1. **Tahap 1 — Persiapan & Preprocessing Data:** memuat 9.994 baris asli `superstore.json`, mengelompokkan menjadi 5.009 `OrderRecord` unik, dan menyiapkan salinan terurut menggunakan *Custom Merge Sort*.
2. **Tahap 2 — Penentuan Ukuran Input & Skenario Uji:** melakukan pengujian pada **2 set ukuran input**:
   - **Set Default (sesuai spesifikasi Soal No. 25):** `n = 100, 250, 400, 600, 800, 1.000`.
   - **Set Kustom Rentang Lebar (memanfaatkan fitur input manual):** `n = 50, 200, 500, 1.000, 2.500, 5.000` untuk mengamati perilaku di ukuran sangat kecil (`n = 50`) hingga hampir seluruh dataset (`n = 5.000`).
3. **Tahap 3 — Pengukuran Presisi Tinggi & Isolasi Timer:** menggunakan `performance.now()` khusus pada blok pemanggilan `strategy.search(...)` dengan *warm-up* (`25` putaran search, `10` putaran sort), kalibrasi adaptif agar tiap batch minimal `15 ms`, dan pengambilan **median dari 3 batch**. Penghitungan `comparisons` dilakukan di luar timer karena nilainya deterministik.
4. **Tahap 4 — Visualisasi & Verifikasi Asimtotik:** memetakan hasil ke tabel (`µs/search`) dan grafik SVG (`ms/search`) untuk menguji kesesuaian tren empiris terhadap teori $O(1)$, $O(n)$, dan $O(\log n)$.
5. **Tahap 5 — Evaluasi Trade-Off & Mini ADR:** menghitung titik impas (*break-even*) antara biaya *sorting* awal Merge Sort ($O(n \log n)$) dan penghematan waktu per query Binary Search.

### Alasan Pemilihan Skenario Uji

| Skenario | Target Linear Search | Target Binary Search | Alasan Pemilihan Skenario |
|---|---|---|---|
| **Best Case** | Elemen indeks pertama (`index = 0`) pada sampel asli | Elemen tepat di indeks tengah awal (`floor((n - 1) / 2)`) pada sampel terurut | Merepresentasikan kondisi paling optimal di mana kedua algoritma langsung menemukan target pada perbandingan ke-1 ($O(1)$). |
| **Average Case** | Hingga 24 target tersebar merata pada sampel (`selectDistributed`) | Target yang sama pada sampel terurut | Merepresentasikan pola query sehari-hari staf finance di mana pesanan yang dicari tersebar di awal, tengah, dan akhir dataset. |
| **Worst Case** | `Order ID` yang tidak ditemukan (target yang sama dengan Binary Search) | `Order ID` tidak ditemukan pada celah penyisipan (*gap*) dengan kedalaman rekursi maksimum dari $n + 1$ celah (`findWorstMissingTarget`) | Memaksa Linear Search memeriksa seluruh $n$ elemen dan memaksa Binary Search menelusuri jalur terdalam hingga gagal ($\lfloor \log_2 n \rfloor + 1$ perbandingan). |

---

### Grafik Perbandingan Running Time (Set Default: `n = 100` s.d. `1.000`)

*(Catatan: grafik pada aplikasi ditampilkan dalam satuan `ms / search`, sedangkan tabel pengukuran di bawahnya ditampilkan dalam satuan `µs / search` di mana `1 ms = 1.000 µs`.)*

#### 1. Grafik Best Case
![Grafik Running Time Best Case](screenshots/05-chart-best-case.png)

#### 2. Grafik Average Case
![Grafik Running Time Average Case](screenshots/06-chart-average-case.png)

#### 3. Grafik Worst Case
![Grafik Running Time Worst Case](screenshots/07-chart-worst-case.png)

---

### Tabel Hasil Pengukuran Empiris — Set Default (`n = 100` s.d. `1.000`)

#### A. Best Case

| Ukuran Data (`n`) | Linear Time (µs/search) | Binary Time (µs/search) | Linear Comparisons | Binary Comparisons | Binary Sort Setup (ms) |
|---:|---:|---:|---:|---:|---:|
| 100 | 0.005 | 0.008 | 1 | 1 | 0.013 |
| 250 | 0.005 | 0.008 | 1 | 1 | 0.043 |
| 400 | 0.005 | 0.008 | 1 | 1 | 0.093 |
| 600 | 0.005 | 0.010 | 1 | 1 | 0.169 |
| 800 | 0.005 | 0.008 | 1 | 1 | 0.231 |
| 1000 | 0.005 | 0.008 | 1 | 1 | 0.295 |

#### B. Average Case

| Ukuran Data (`n`) | Linear Time (µs/search) | Binary Time (µs/search) | Linear Comparisons | Binary Comparisons | Binary Sort Setup (ms) |
|---:|---:|---:|---:|---:|---:|
| 100 | 0.248 | 0.103 | 50,04 | 6,17 | 0.013 |
| 250 | 0.675 | 0.101 | 125,04 | 7,38 | 0.043 |
| 400 | 1.143 | 0.122 | 200,04 | 7,79 | 0.093 |
| 600 | 1.709 | 0.134 | 300,04 | 8,46 | 0.169 |
| 800 | 2.832 | 0.130 | 400,04 | 8,21 | 0.231 |
| 1000 | 3.109 | 0.160 | 500,04 | 8,83 | 0.295 |

#### C. Worst Case

| Ukuran Data (`n`) | Linear Time (µs/search) | Binary Time (µs/search) | Linear Comparisons | Binary Comparisons | Binary Sort Setup (ms) |
|---:|---:|---:|---:|---:|---:|
| 100 | 0.253 | 0.179 | 100 | 7 | 0.013 |
| 250 | 0.549 | 0.201 | 250 | 8 | 0.043 |
| 400 | 0.977 | 0.214 | 400 | 9 | 0.093 |
| 600 | 1.758 | 0.285 | 600 | 10 | 0.169 |
| 800 | 2.393 | 0.275 | 800 | 10 | 0.231 |
| 1000 | 2.856 | 0.258 | 1.000 | 10 | 0.295 |

---

### Pengujian Ekstensi Ukuran Input Kustom (`n = 50, 200, 500, 1.000, 2.500, 5.000`)

Dengan fitur penentuan ukuran input manual pada tab **Algorithm Benchmark**, dilakukan pengujian tambahan dari ukuran sangat kecil (`n = 50`) hingga mendekati keseluruhan dataset (`n = 5.000`):

![Grafik Benchmark Ukuran Input Kustom 50 hingga 5000](screenshots/09-benchmark-custom-input-chart.png)

*(Catatan visualisasi: sumbu X pada grafik menempatkan keenam kategori ukuran dengan jarak horizontal seragam, sehingga lompatan interval `1.000 → 2.500 → 5.000` membuat garis Linear Search tampak menanjak lebih curam di sisi kanan meskipun pertumbuhan sebenarnya terhadap `n` tetap linear $O(n)$.)*

| Ukuran (`n`) | Avg Linear (µs) | Avg Binary (µs) | Avg Cmp (Lin / Bin) | Worst Linear (µs) | Worst Binary (µs) | Worst Cmp (Lin / Bin) | Sort Setup (ms) |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 50 | 0.077 | 0.057 | 25,04 / 5,00 | **0.105** | **0.128** | 50 / 6 | 0.005 |
| 200 | 0.319 | 0.085 | 100,04 / 6,83 | 0.401 | 0.180 | 200 / 8 | 0.024 |
| 500 | 0.875 | 0.103 | 250,04 / 8,21 | 1.105 | 0.251 | 500 / 9 | 0.096 |
| 1.000 | 1.758 | 0.130 | 500,04 / 8,83 | 2.234 | 0.235 | 1.000 / 10 | 0.234 |
| 2.500 | 4.297 | 0.149 | 1.250,04 / 10,67 | 5.688 | 0.273 | 2.500 / 12 | 0.747 |
| 5.000 | **10.319** | **0.176** | 2.500,04 / 11,42 | **14.648** | **0.308** | 5.000 / 13 | 1.731 |

**Lingkungan Pengujian:**
- **Operating System:** Windows 11 Home Single Language 64-bit (10.0, Build 26300)
- **Processor:** Intel(R) Core(TM) 5 210H (12 CPUs), ~2.2 GHz
- **RAM:** 32.768 MB (32 GB)
- **Browser:** Google Chrome / Chromium
- **Deployment:** Vercel (https://tubes-aka-one.vercel.app/)

---

## 7. Rangkuman Kelas Kompleksitas Algoritma

| Aspek | Linear Search (Iteratif) | Binary Search (Rekursif) |
|---|---|---|
| **Paradigma** | Brute Force / Iteratif | Divide and Conquer / Rekursif |
| **Prasyarat Data** | Tidak perlu terurut | Wajib terurut berdasarkan `Order ID` |
| **Biaya Preprocessing (Sorting)** | Tidak ada ($O(1)$) | Custom Merge Sort $O(n \log n)$ |
| **Kompleksitas Waktu — Best Case** | $O(1)$ | $O(1)$ |
| **Kompleksitas Waktu — Average Case** | $O(n)$ | $O(\log n)$ |
| **Kompleksitas Waktu — Worst Case** | $O(n)$ | $O(\log n)$ |
| **Kompleksitas Ruang** | $O(1)$ | $O(\log n)$ (*recursion call stack*) |
| **Total Biaya $R$ Pencarian (Worst)** | $O(R \cdot n)$ | $O(n \log n + R \log n)$ |

---

## 8. Analisis Perbandingan (Empiris vs Teori) & Mini ADR

### A. Analisis Kesesuaian Hasil Empiris dengan Teori

1. **Best Case ($O(1)$ vs $O(1)$):**  
   Sesuai teori, kedua algoritma tepat memerlukan **`1` perbandingan** untuk seluruh ukuran data (`n = 50` hingga `5.000`). *Running time* keduanya konstan terhadap kenaikan `n`: Linear Search stabil di **`0.005 µs/search`** dan Binary Search stabil di **`0.008–0.010 µs/search`**. Linear Search sedikit lebih cepat secara konstanta karena hanya melakukan satu perbandingan `===` di indeks `0`, sedangkan Binary Search memiliki *overhead* pemanggilan fungsi rekursif, penghitungan `Math.floor((left + right) / 2)`, dan `compareOrderIds`.

2. **Average Case ($O(n)$ vs $O(\log n)$):**  
   Pada set default (`n = 100 → 1.000`), perbandingan Linear Search tepat mengikuti $\approx \frac{n}{2}$ (`50,04 → 500,04`) dengan kenaikan waktu **12,5×** (`0.248 → 3.109 µs/search`), sedangkan Binary Search hanya naik **1,55×** (`0.103 → 0.160 µs/search`; `6,17 → 8,83` perbandingan — sangat dekat dengan rasio teoretis $\log_2 1000 / \log_2 100 = 1,50\times$). Pada `n = 1.000`, Binary Search **19,4× lebih cepat** daripada Linear Search. Saat diperluas ke **`n = 5.000`**, kesenjangannya makin melebar drastis: Linear mencapai **`10.319 µs/search`** (`2.500,04` perbandingan), sementara Binary hanya **`0.176 µs/search`** (`11,42` perbandingan) — **58,6× lebih cepat**.

3. **Worst Case ($O(n)$ vs $O(\log n)$):**  
   Pada set default (`n = 100 → 1.000`), Linear Search naik **11,3×** (`0.253 → 2.856 µs/search`; `100 → 1.000` perbandingan) sementara Binary Search hanya naik **1,44×** (`0.179 → 0.258 µs/search`; `7 → 10` perbandingan — hampir persis dengan rasio perbandingan $10 / 7 = 1,43\times$). Pada `n = 1.000`, Binary Search **11,1× lebih cepat** daripada Linear Search. Pada pengujian kustom hingga **`n = 5.000`**, Linear Search melonjak menjadi **`14.648 µs/search`** (`5.000` perbandingan), sedangkan Binary Search hanya **`0.308 µs/search`** (`13` perbandingan, tepat $\lfloor \log_2 5000 \rfloor + 1$) — **47,6× lebih cepat**.

4. **Bukti Empiris Titik Crossover pada Input Sangat Kecil (`n = 50`):**  
   Temuan menarik dari pengujian kustom terlihat pada **`n = 50` (Worst Case)**: **Linear Search (`0.105 µs/search`) justru lebih cepat daripada Binary Search (`0.128 µs/search`)** meskipun Linear melakukan `50` perbandingan dan Binary hanya `6` perbandingan. Hal ini membuktikan secara nyata bahwa pada `n` sangat kecil, *overhead* fungsi rekursif dan perbandingan string `compareOrderIds` dapat melampaui biaya loop iteratif sederhana — namun begitu `n >= 200`, keunggulan asimtotik $O(\log n)$ langsung mendominasi.

5. **Pengaruh Lingkungan Eksekusi JavaScript:**  
   Fluktuasi kecil (*jitter*) pada skala sub-mikrodetik (misal `0.285 µs` di `n = 600` lalu `0.258 µs` di `n = 1.000` pada *worst case*, yang keduanya melakukan `10` perbandingan) wajar terjadi akibat optimasi *Just-In-Time (JIT)* engine V8, *CPU cache*, dan *garbage collection*. Secara keseluruhan, tren kurva dan jumlah perbandingan 100% mengonfirmasi analisis asimtotik $O(n)$ vs $O(\log n)$.

---

### B. Mini ADR (Architecture Decision Record)

- **Judul:** Pemilihan Strategi Pencarian Transaksi Berdasarkan `Order ID` pada Dashboard Retail Superstore
- **Status:** Diterima (*Accepted*)
- **Konteks:**  
  Staf finance perlu mencari detail pesanan berdasarkan `Order ID` pada dataset Superstore (5.009 pesanan unik dari 9.994 baris produk). Aplikasi menyediakan **Linear Search (Iteratif)** tanpa pengurutan dan **Binary Search (Rekursif)** yang memerlukan *sorting* awal menggunakan *Custom Merge Sort* ($O(n \log n)$), keduanya dibungkus dalam *Strategy Pattern* (`SearchStrategy`).
- **Keputusan:**
  1. **Gunakan Linear Search** apabila:
     - Ukuran data sangat kecil (terbukti empiris pada `n = 50`, Linear Search lebih cepat bahkan tanpa menghitung biaya sorting),
     - Data belum terurut dan sangat sering berubah (*write-heavy*) sehingga biaya *re-sorting* terlalu tinggi, atau
     - Frekuensi pencarian ($R$) sangat rendah (hanya satu atau beberapa kali pencarian).
  2. **Gunakan Binary Search** apabila:
     - Ukuran data menengah hingga besar (ratusan hingga ribuan pesanan transaksi),
     - Data relatif statis (*read-heavy*) sehingga cukup diurutkan sekali di awal atau dijaga tetap terurut, dan
     - Pencarian dilakukan berulang kali dalam operasional dashboard.
- **Analisis Trade-Off Biaya Sorting di Depan:**  
  Untuk $n$ pesanan unik dan $R$ kali pencarian pada skenario terburuk:
  - Total biaya **Linear Search**: $O(R \cdot n)$
  - Total biaya **Binary Search** (termasuk 1× Merge Sort awal): $O(n \log n + R \log n)$

  Berdasarkan hasil empiris:
  - **Pada `n = 1.000`** (biaya sorting `0.295 ms = 295 µs`):
    - *Worst Case* (hemat `2.856 − 0.258 = 2.598 µs/search`) $\rightarrow$ **break-even di ~114 pencarian**.
    - *Average Case* (hemat `3.109 − 0.160 = 2.949 µs/search`) $\rightarrow$ **break-even di ~100 pencarian**.
  - **Pada `n = 5.000`** (biaya sorting `1.731 ms = 1.731 µs`):
    - *Worst Case* (hemat `14.648 − 0.308 = 14.340 µs/search`) $\rightarrow$ **break-even di ~121 pencarian**.
    - *Average Case* (hemat `10.319 − 0.176 = 10.143 µs/search`) $\rightarrow$ **break-even di ~171 pencarian**.
  - Artinya, untuk 1 kali pencarian saja pada data yang harus selalu diurutkan ulang, Linear Search lebih hemat; namun untuk dashboard finance yang melayani ratusan hingga ribuan query pada data transaksi historis, Binary Search jauh lebih unggul dan skalabel.
- **Konsekuensi:**  
  Penerapan *Strategy Pattern* memungkinkan sistem mengganti strategi pencarian secara dinamis tanpa mengubah kode UI atau alur pemanggil, sehingga keputusan arsitektur dapat disesuaikan dengan pertumbuhan dataset dan frekuensi query.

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
│   ├── 03c-search-custom-input-sample.png
│   ├── 04-benchmark-page.png
│   ├── 05-chart-best-case.png
│   ├── 06-chart-average-case.png
│   ├── 07-chart-worst-case.png
│   ├── 08-benchmark-custom-input-config.png
│   └── 09-benchmark-custom-input-chart.png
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
2. Cormen, T. H., Leiserson, C. E., Rivest, R. L., & Stein, C. (2022). *Introduction to Algorithms* (4th ed.). MIT Press.
3. Levitin, A. (2012). *Introduction to the Design and Analysis of Algorithms* (3rd ed.). Pearson.
4. Refactoring.Guru — Strategy Design Pattern: https://refactoring.guru/design-patterns/strategy
5. MDN Web Docs — `Performance.now()`: https://developer.mozilla.org/en-US/docs/Web/API/Performance/now
6. Dokumentasi Resmi React: https://react.dev/
7. Dokumentasi Resmi TypeScript: https://www.typescriptlang.org/docs/
8. Dokumentasi Resmi Vite: https://vite.dev/
