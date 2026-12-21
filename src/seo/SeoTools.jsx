import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';

function formatRupiah(value) {
  const digits = String(value ?? '').replace(/\D/g, '');
  const num = Number(digits || 0);
  if (!Number.isFinite(num) || num <= 0) return '0';
  return num.toLocaleString('id-ID');
}

function buildWaText(mode, f) {
  const rt = f.rt.trim() || '08';
  const bulan = f.bulan.trim() || 'Desember 2026';
  const nama = f.nama.trim() || 'Bapak/Ibu';
  const nominal = formatRupiah(f.nominal);
  const rekening = f.rekening.trim() || 'tunai ke koordinator atau transfer/QRIS pengurus';
  const periode = f.periode.trim() || 'Okt–Des 2026';
  const saldo = formatRupiah(f.saldo);

  if (mode === 'personal') {
    return (
      `Selamat pagi/siang Pak/Bu ${nama}. Mohon maaf mengganggu waktunya. ` +
      `Izin mengingatkan iuran warga RT ${rt} bulan ${bulan} sebesar Rp${nominal} yang belum tercatat di buku kas. ` +
      `Pembayaran bisa melalui ${rekening}. Bila sudah membayar sebelumnya, mohon kirimkan buktinya agar segera saya perbarui. Terima kasih.`
    );
  }
  if (mode === 'tunggakan') {
    return (
      `Assalamu'alaikum / Selamat siang Pak/Bu ${nama}. Izin menyampaikan rekap iuran lingkungan RT ${rt} ` +
      `untuk periode ${periode} sebesar total Rp${nominal}. Pembayaran dapat disesuaikan atau dicicil bila ada kendala, ` +
      `silakan kabari pengurus. Pembayaran melalui ${rekening}. Terima kasih atas pengertiannya.`
    );
  }
  if (mode === 'laporan') {
    return (
      `Selamat malam Bapak/Ibu warga RT ${rt}. Terima kasih atas partisipasi warga pada iuran bulan ${bulan}. ` +
      `Berikut kami sampaikan laporan kas bulanan RT ${rt} dengan saldo akhir Rp${saldo}. ` +
      `Apabila ada masukan atau koreksi catatan, silakan hubungi bendahara.`
    );
  }
  return (
    `Assalamu'alaikum / Selamat pagi Bapak/Ibu warga RT ${rt}.\n\n` +
    `Izin mengingatkan iuran bulanan ${bulan} sebesar Rp${nominal}. ` +
    `Pembayaran dapat dilakukan melalui ${rekening}. Mohon kirimkan bukti transfer bila sudah membayar agar langsung tercatat lunas. Terima kasih.`
  );
}

export function WaMessageGenerator() {
  const [mode, setMode] = useState('awal');
  const [fields, setFields] = useState({
    rt: '08',
    nama: 'Budi',
    bulan: 'Desember 2026',
    periode: 'Okt–Des 2026',
    nominal: '100000',
    saldo: '5575000',
    rekening: 'BCA 1234567890 a.n. Kas RT 08',
  });
  const [copied, setCopied] = useState(false);

  const preview = useMemo(() => buildWaText(mode, fields), [mode, fields]);
  const waHref = `https://wa.me/?text=${encodeURIComponent(preview)}`;
  const update = (key) => (e) => setFields((prev) => ({ ...prev, [key]: e.target.value }));

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(preview);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback bila izin clipboard dibatasi browser.
    }
  };

  return (
    <section className="seo-tool-card" aria-labelledby="wa-generator-title">
      <div className="seo-tool-eyebrow">Tool Gratis Tanpa Login</div>
      <h2 id="wa-generator-title">Generator Pesan Tagih Iuran RT di WhatsApp</h2>
      <p className="seo-tool-desc">
        Pilih jenis pesan, ubah data sesuai lingkungan Anda, lalu salin atau buka langsung di WhatsApp.
      </p>

      <div className="seo-tool-tabs" role="tablist" aria-label="Pilih jenis pesan">
        {[
          ['awal', 'Awal Bulan (Grup)'],
          ['personal', 'Personal (Japri)'],
          ['tunggakan', 'Tunggakan'],
          ['laporan', 'Laporan Akhir Bulan'],
        ].map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={mode === id}
            className={mode === id ? 'seo-tool-tab active' : 'seo-tool-tab'}
            onClick={() => setMode(id)}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="seo-tool-grid">
        <label>
          <span>Nomor RT / Cluster</span>
          <input type="text" value={fields.rt} onChange={update('rt')} placeholder="08" />
        </label>
        <label>
          <span>Bulan</span>
          <input type="text" value={fields.bulan} onChange={update('bulan')} placeholder="Desember 2026" />
        </label>
        {(mode === 'personal' || mode === 'tunggakan') && (
          <label>
            <span>Nama Warga</span>
            <input type="text" value={fields.nama} onChange={update('nama')} placeholder="Budi" />
          </label>
        )}
        {mode === 'tunggakan' && (
          <label>
            <span>Periode Tunggakan</span>
            <input type="text" value={fields.periode} onChange={update('periode')} placeholder="Okt–Des 2026" />
          </label>
        )}
        {mode === 'laporan' ? (
          <label>
            <span>Saldo Akhir (Rp)</span>
            <input type="text" inputMode="numeric" value={fields.saldo} onChange={update('saldo')} />
          </label>
        ) : (
          <label>
            <span>Nominal Iuran (Rp)</span>
            <input type="text" inputMode="numeric" value={fields.nominal} onChange={update('nominal')} />
          </label>
        )}
        {mode !== 'laporan' && (
          <label className="seo-tool-span">
            <span>Cara Bayar / Rekening / QRIS</span>
            <input type="text" value={fields.rekening} onChange={update('rekening')} />
          </label>
        )}
      </div>

      <pre className="seo-tool-preview">{preview}</pre>

      <div className="seo-tool-actions">
        <button type="button" className="seo-button seo-button-primary" onClick={handleCopy}>
          {copied ? 'Tersalin!' : 'Salin Pesan'}
        </button>
        <a
          href={waHref}
          target="_blank"
          rel="noopener noreferrer"
          className="seo-button seo-button-secondary"
        >
          Buka di WhatsApp →
        </a>
      </div>
    </section>
  );
}

export function ArisanCalculator() {
  const [slots, setSlots] = useState(24);
  const [deposit, setDeposit] = useState(50000);
  const [winners, setWinners] = useState(2);
  const [frequency, setFrequency] = useState('bulan');

  const safeSlots = Math.max(1, Math.floor(Number(slots) || 1));
  const safeDeposit = Math.max(0, Number(deposit) || 0);
  const safeWinners = Math.min(safeSlots, Math.max(1, Math.floor(Number(winners) || 1)));

  const totalPot = safeSlots * safeDeposit;
  const perWinner = Math.floor(totalPot / safeWinners);
  const rounds = Math.ceil(safeSlots / safeWinners);

  return (
    <section className="seo-tool-card" aria-labelledby="arisan-calc-title">
      <div className="seo-tool-eyebrow">Tool Gratis Tanpa Login</div>
      <h2 id="arisan-calc-title">Kalkulator Pot &amp; Putaran Arisan</h2>
      <p className="seo-tool-desc">
        Hitung cepat target pot per periode, hadiah per pemenang, dan lama satu putaran arisan berdasarkan jumlah slot.
      </p>

      <div className="seo-tool-grid">
        <label>
          <span>Jumlah Slot Peserta</span>
          <input
            type="number"
            min="1"
            max="500"
            value={slots}
            onChange={(e) => setSlots(e.target.value)}
          />
        </label>
        <label>
          <span>Setoran per Slot (Rp)</span>
          <input
            type="number"
            min="0"
            step="5000"
            value={deposit}
            onChange={(e) => setDeposit(e.target.value)}
          />
        </label>
        <label>
          <span>Pemenang per Kocokan</span>
          <input
            type="number"
            min="1"
            max="50"
            value={winners}
            onChange={(e) => setWinners(e.target.value)}
          />
        </label>
        <label>
          <span>Frekuensi Kocokan</span>
          <select value={frequency} onChange={(e) => setFrequency(e.target.value)}>
            <option value="bulan">Bulanan</option>
            <option value="minggu">Mingguan</option>
          </select>
        </label>
      </div>

      <div className="seo-calc-stats">
        <div>
          <span>Target Pot / Periode</span>
          <strong>Rp{totalPot.toLocaleString('id-ID')}</strong>
        </div>
        <div>
          <span>Hadiah / Pemenang</span>
          <strong>Rp{perWinner.toLocaleString('id-ID')}</strong>
        </div>
        <div>
          <span>Total Putaran</span>
          <strong>{rounds}× kocokan</strong>
        </div>
        <div>
          <span>Estimasi Durasi</span>
          <strong>{rounds} {frequency}</strong>
        </div>
      </div>

      <div className="seo-tool-actions">
        <Link to="/login" className="seo-button seo-button-primary">
          Jalankan Kocokan di DANAWARGA
        </Link>
      </div>
    </section>
  );
}

export function ExcelTemplateDownload() {
  return (
    <section className="seo-tool-card seo-download-card" aria-labelledby="excel-template-title">
      <div className="seo-tool-eyebrow">Download Gratis (.xlsx)</div>
      <h2 id="excel-template-title">Template Buku Kas RT Excel Siap Pakai</h2>
      <p className="seo-tool-desc">
        Berisi 2 sheet: <strong>Buku Kas RT</strong> (dengan rumus saldo berjalan &amp; total otomatis) dan{' '}
        <strong>Rekap Iuran</strong> bulanan Jan–Des. Kompatibel dengan Microsoft Excel &amp; Google Sheets.
      </p>
      <div className="seo-tool-actions">
        <a
          href="/template-buku-kas-rt-danawarga.xlsx"
          download="template-buku-kas-rt-danawarga.xlsx"
          className="seo-button seo-button-primary"
        >
          Download Template Excel (.xlsx)
        </a>
        <Link to="/panduan-migrasi-excel-ke-danawarga/" className="seo-button seo-button-secondary">
          Cara Pindah ke Aplikasi →
        </Link>
      </div>
    </section>
  );
}
