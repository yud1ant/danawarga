const plannedFeatures = [
  {
    title: 'Dasar Perhitungan',
    description: 'Persentase bagi hasil dapat disesuaikan dari simpanan, pinjaman, kontribusi usaha, atau aturan komunitas.',
  },
  {
    title: 'Rekap Anggota',
    description: 'Setiap anggota dapat melihat nilai kontribusi, estimasi bagian, dan riwayat pembagian secara transparan.',
  },
  {
    title: 'Laporan Pengurus',
    description: 'Pengurus mendapat ringkasan total hasil usaha, alokasi cadangan, dan nominal yang siap dibagikan.',
  },
];

export default function SHUPage() {
  return (
    <div className="min-h-[85vh] bg-slate-50 px-4 py-6 md:px-8">
      <div className="mx-auto flex max-w-5xl flex-col gap-5">
        <section className="rounded-xl border border-slate-200 bg-white p-5 md:p-7">
          <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">Modul Keuangan</div>
              <h1 className="text-2xl font-black text-slate-900 md:text-3xl">Bagi Hasil (SHU)</h1>
            </div>
            <span className="rounded-md border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-800">
              Dalam pengembangan
            </span>
          </div>

          <p className="max-w-3xl text-sm leading-6 text-slate-600 md:text-base">
            Modul ini disiapkan untuk komunitas yang memiliki aktivitas simpan pinjam atau usaha bersama,
            lalu perlu membagi hasil usaha berdasarkan aturan yang disepakati pengurus dan anggota.
          </p>
        </section>

        <section className="grid gap-3 md:grid-cols-3">
          {plannedFeatures.map((feature) => (
            <div key={feature.title} className="rounded-lg border border-slate-200 bg-white p-5">
              <h2 className="mb-2 text-base font-extrabold text-slate-900">{feature.title}</h2>
              <p className="text-sm leading-6 text-slate-600">{feature.description}</p>
            </div>
          ))}
        </section>

        <section className="rounded-lg border border-slate-200 bg-white p-5">
          <h2 className="mb-2 text-base font-extrabold text-slate-900">Catatan Penggunaan</h2>
          <p className="text-sm leading-6 text-slate-600">
            Jika komunitas tidak memiliki aktivitas simpan pinjam atau usaha bersama yang menghasilkan margin,
            modul ini bisa dibiarkan nonaktif. Data kas utama tetap berjalan seperti biasa.
          </p>
        </section>
      </div>
    </div>
  );
}
