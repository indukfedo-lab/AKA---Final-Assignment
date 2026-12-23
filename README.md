# Superstore Transaction Search Dashboard

Dashboard web untuk mencari transaksi berdasarkan **Order ID** dari Superstore Dataset dan membandingkan **Linear Search (iteratif)** dengan **Binary Search (rekursif)** menggunakan Strategy Pattern.

## 1. Fitur

- Memuat file `public/superstore.json` yang berisi 9.994 baris item transaksi.
- Mengelompokkan baris berdasarkan `Order ID`, sehingga satu pesanan yang berisi beberapa produk ditampilkan sebagai satu transaksi dengan beberapa item.
- Pencarian transaksi menggunakan Linear Search atau Recursive Binary Search melalui satu kontrak `SearchStrategy`.
- Menampilkan detail pelanggan, tanggal, pengiriman, seluruh produk, kategori, kuantitas, diskon, sales, profit, jumlah perbandingan, dan waktu pencarian.
- Binary Search menggunakan array terpisah yang telah diurutkan menggunakan implementasi Merge Sort sendiri.
- Mengukur biaya grouping dan sorting awal secara terpisah dari waktu pencarian.
- Benchmark enam ukuran data (`n = 100, 250, 400, 600, 800, 1000`) pada skenario best, average, dan worst case.
- Grafik waktu pencarian per satu query serta tabel jumlah perbandingan dan waktu sorting.

## 2. Dataset dan struktur data

Dataset memiliki 9.994 baris produk dan 5.009 `Order ID` unik. Sebanyak 2.471 pesanan memiliki lebih dari satu baris produk. Ini bukan duplikasi transaksi yang harus dihapus: setiap baris merepresentasikan item produk di dalam suatu pesanan.

Aplikasi melakukan preprocessing menjadi struktur berikut:

```text
OrderRecord
├── orderId
├── customerName
├── orderDate
├── shipDate
├── shipMode
├── ...metadata pelanggan/pengiriman
├── totalSales
├── totalQuantity
├── totalProfit
└── items[]
    ├── productId
    ├── productName
    ├── category
    ├── subCategory
    ├── quantity
    ├── discount
    ├── sales
    └── profit
```

Satu `OrderRecord` mewakili satu Order ID unik. Array asli hasil grouping dipertahankan untuk Linear Search. Salinan lain diurutkan berdasarkan `orderId` untuk Binary Search.

## 3. Teknologi

- React + TypeScript
- Vite
- CSS responsif
- SVG untuk grafik benchmark
- Dataset JSON lokal, tidak membutuhkan API eksternal atau database

## 4. Cara menjalankan

Persyaratan: Node.js 20.19+ atau 22.12+ dan npm.

```bash
npm install
npm run dev
```

Buka alamat lokal yang ditampilkan Vite, biasanya `http://localhost:5173`.

Untuk memeriksa build produksi:

```bash
npm run build
npm run preview
```

## 5. Deskripsi algoritma

### Linear Search — iterative

Linear Search memeriksa `orderId` dari elemen pertama secara berurutan. Pencarian berhenti ketika key ditemukan atau seluruh elemen telah diperiksa.

```text
LINEAR-SEARCH(data, target)
    comparisons = 0
    for i = 0 sampai data.length - 1
        comparisons = comparisons + 1
        if data[i].orderId == target
            return data[i], comparisons
    return NOT_FOUND, comparisons
```

Kompleksitas waktu:

| Kasus | Kompleksitas | Kondisi |
|---|---|---|
| Best | O(1) | Target berada di elemen pertama |
| Average | O(n) | Target berada pada posisi yang tersebar di data |
| Worst | O(n) | Target tidak ditemukan atau berada di elemen terakhir |

### Binary Search — recursive

Binary Search hanya dijalankan pada array yang telah diurutkan berdasarkan `orderId`. Algoritma membandingkan target dengan elemen tengah, kemudian hanya melanjutkan pencarian pada setengah bagian yang relevan.

```text
BINARY-SEARCH(data, target, left, right)
    if left > right
        return NOT_FOUND

    middle = floor((left + right) / 2)
    compare target with data[middle].orderId

    if equal
        return data[middle]
    else if target < data[middle].orderId
        return BINARY-SEARCH(data, target, left, middle - 1)
    else
        return BINARY-SEARCH(data, target, middle + 1, right)
```

Kompleksitas waktu:

| Kasus | Kompleksitas | Kondisi |
|---|---|---|
| Best | O(1) | Target tepat berada di elemen tengah awal |
| Average | O(log n) | Pencarian berlanjut melalui beberapa tingkat pembagian |
| Worst | O(log n) | Pencarian mengikuti jalur terdalam hingga ditemukan atau rentang kosong |

### Sorting untuk Binary Search

Data diurutkan menggunakan Merge Sort rekursif buatan sendiri. Kompleksitas waktu Merge Sort adalah O(n log n). `Array.sort()` dan fungsi pencarian bawaan tidak digunakan untuk kedua algoritma inti maupun sorting.

Waktu sorting awal diukur terpisah (`sortingTimeMs` dan `binarySortMs`). Pada panel pencarian, waktu satu pencarian ditampilkan sebagai rata-rata dari tiga batch pengukuran. Setiap batch mengulang pemanggilan algoritma sebanyak 500–25.000 kali secara adaptif berdasarkan jumlah perbandingan pada satu pencarian, setelah 100 warm-up. Hasil per satu pencarian dihitung dari durasi batch dibagi jumlah pengulangannya, lalu median dari tiga batch digunakan. Pengukuran tidak mencakup fetch dataset, grouping, sorting, atau render UI. Jumlah perbandingan yang ditampilkan tetap berasal dari satu pencarian aktual, bukan dijumlahkan dari seluruh pengulangan waktu.

## 6. Strategy Pattern

`SearchStrategy` adalah kontrak bersama yang menyediakan method `search(data, targetOrderId)`. `LinearSearchStrategy` dan `RecursiveBinarySearchStrategy` mengimplementasikan kontrak yang sama.

`SearchContext` menerima strategy melalui constructor dan dapat menggantinya melalui `setStrategy()`. Kode pemanggil hanya menjalankan `context.execute(...)`, sehingga pemilihan algoritma tidak mengubah alur pencarian atau format hasil.

Hasil pencarian memiliki struktur seragam: `record`, `comparisons`, `found`, dan `executionTimeMs`.

## 7. Skenario pengujian benchmark

Benchmark menggunakan enam ukuran data dari pesanan unik yang diambil dari dataset asli: 100, 250, 400, 600, 800, dan 1.000 `OrderRecord`. Karena tersedia 5.009 pesanan unik, ukuran tersebut tidak memerlukan data sintetis atau duplikasi tambahan.

| Skenario | Linear Search | Binary Search |
|---|---|---|
| Best | Target pada indeks pertama array asli | Target tepat pada indeks tengah array terurut |
| Average | Rata-rata 24 target yang tersebar merata pada array | Pencarian 24 target yang sama pada array terurut |
| Worst | Target tidak ditemukan sehingga seluruh n elemen diperiksa | Target tidak ditemukan pada gap dengan jumlah perbandingan maksimum dari n+1 gap pada array terurut |

Average case merupakan rata-rata empiris dari 24 target yang posisinya disebar merata pada sampel. Jumlah perbandingan merupakan rata-rata per satu pencarian. Worst case menggunakan Order ID yang tidak ada; target yang sama diberikan kepada kedua algoritma. Untuk Binary Search, aplikasi mengevaluasi sentinel pada celah sebelum, di antara, dan setelah key terurut, lalu memilih jalur pencarian gagal yang memiliki perbandingan terbanyak. Format Order ID pada dataset ini memiliki panjang tetap.

Untuk mengurangi pengaruh warm-up JavaScript, benchmark melakukan warm-up yang tidak masuk pengukuran, lalu mengambil tiga sampel waktu dan menggunakan median. Setiap waktu pada grafik dan tabel dinormalisasi menjadi **milidetik per satu pencarian**. Jumlah perbandingan dihitung langsung dari algoritma, bukan diperkirakan dari kompleksitas teori. Satu perbandingan berarti satu pemeriksaan key `targetOrderId` terhadap satu `orderId` pada record yang sedang diperiksa; ini bukan hitungan setiap operator karakter internal JavaScript.

Hasil benchmark dapat sedikit berbeda pada setiap perangkat dan sesi karena kondisi CPU, browser, JIT compiler, serta proses lain yang berjalan. Karena itu, grafik aktual dibuat saat tombol **Run benchmark** dijalankan.

## 8. Analisis dan mini ADR

**Keputusan:** gunakan Linear Search ketika ukuran data kecil, data belum terurut, frekuensi pencarian rendah, atau data sering berubah sehingga biaya menjaga urutan tidak sepadan. Linear Search tidak membutuhkan tahap sorting dan implementasinya sederhana.

Gunakan Binary Search ketika jumlah data besar, data dapat dipertahankan dalam keadaan terurut, dan pencarian dilakukan berulang kali. Kompleksitas setiap pencarian turun dari O(n) menjadi O(log n), tetapi ada biaya sorting awal O(n log n).

Dengan `n` sebagai jumlah pesanan unik dan `R` sebagai jumlah query:

- Linear Search: biaya total terburuk secara kasar O(Rn).
- Binary Search dengan satu kali sorting awal: O(n log n + R log n).

Binary Search menjadi keputusan yang lebih menarik ketika penghematan dari banyak query dapat menutupi biaya sorting awal. Untuk sistem yang datanya sering berubah, biaya pengurutan ulang atau pemeliharaan urutan juga harus dipertimbangkan.

## 9. Struktur folder

```text
superstore-transaction-search/
├── public/
│   └── superstore.json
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

## 10. Referensi

- Superstore Dataset Final — Kaggle: https://www.kaggle.com/datasets/vivek468/superstore-dataset-final
- Dokumentasi React: https://react.dev/
- Dokumentasi TypeScript: https://www.typescriptlang.org/docs/
- Dokumentasi Vite: https://vite.dev/
