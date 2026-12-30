// Mengubah hasil bacaan AI (fungsi server surat-ai) menjadi template yang bisa diedit. Tanpa jaringan.
// Jawaban AI dianggap mentah: panjangnya dibatasi, yang tidak dikenal dibuang, dan identitas RT, tahun, serta
// tanggal yang tercetak tetap diganti tempat isian supaya template tidak perlu diubah tiap tahun.
import { idBaru } from '../lelang.js';
import { DATA_DIRI, kolomBaru, labelDipakai, OTOMATIS, rapikanLabel } from './template.js';

const teks = (x, maks) => (typeof x === 'string' || typeof x === 'number' ? String(x) : '').replace(/\r/g, '').replace(/[ \t]+/g, ' ').trim().slice(0, maks);
const daftar = (x, maks) => (Array.isArray(x) ? x.slice(0, maks) : []);
const angka = s => String(Number(s));
const judulKecil = s => s.toLowerCase().replace(/(^|[\s(/-])\p{L}/gu, h => h.toUpperCase());

// Identitas RT yang tercetak di surat itu sendiri.
// Banyak kop menulis "RT 07/10" atau "RT/RW 07/10", tanpa kata RW di depan angkanya.
const RT_RW = /\b((?:RT\s*\/\s*RW|RT|rukun tetangga)[.:\s]*)(\d{1,3})(\s*\/\s*)(\d{1,3})\b(?!\s*\/)/i;
const identitas = (baris, badan) => {
  const semua = baris.join('\n'), berdua = semua.match(RT_RW);
  const cari = pola => teks(semua.match(pola)?.[1], 60);
  const nama = pola => judulKecil(cari(pola).replace(/[\s,.-]+$/, ''));
  const kota = semua.match(/\b(kota|kabupaten|kab\.)\s+([\p{L} ]+)/iu);
  return {
    rt: berdua?.[2] || cari(/\b(?:RT|rukun tetangga)[.:\s]*(\d{1,3})\b/i) || teks(badan.match(/\bRT[.:\s]*(\d{1,3})\b/i)?.[1], 3),
    rw: berdua?.[4] || cari(/\b(?:RW|rukun warga)[.:\s]*(\d{1,3})\b/i) || teks(badan.match(/\bRW[.:\s]*(\d{1,3})\b/i)?.[1], 3),
    kelurahan: nama(/\b(?:kelurahan|desa|kel\.)\s+([\p{L}\d ]+?)(?=\s*(?:,|-|\n|$|kecamatan|kec\.))/iu), kecamatan: nama(/\b(?:kecamatan|kec\.)\s+([\p{L}\d ]+?)(?=\s*(?:,|-|\n|$|kota\b|kabupaten|kab\.))/iu),
    kota: kota ? judulKecil(`${/^kota/i.test(kota[1]) ? 'Kota' : 'Kabupaten'} ${kota[2].trim()}`) : '',
  };
};

export const dariBacaan = hasil => {
  const barisKop = daftar(hasil?.kop?.baris, 8).map(x => teks(x, 150)).filter(Boolean);
  const badan = [...daftar(hasil?.isi, 40).map(b => teks(b?.teks, 3000)), ...daftar(hasil?.tanda_tangan, 4).map(x => daftar(x?.baris_atas, 6).map(y => teks(y, 120)).join('\n'))].join('\n');
  const id = identitas(barisKop, badan);
  const kolom = [], peta = new Map();
  const tahu = new Map(daftar(hasil?.kolom, 80).filter(k => k && typeof k.id === 'string').map(k => [k.id.trim(), k]));
  const TETAP = new Set([...OTOMATIS, ...DATA_DIRI].map(k => k.id));

  const kolomUntuk = asli => {
    const kunci = asli.trim();
    if (TETAP.has(kunci)) return kunci;
    if (peta.has(kunci)) return peta.get(kunci);
    const k = tahu.get(kunci) || {};
    const dasar = rapikanLabel(k.label) || rapikanLabel(judulKecil(kunci.replace(/_/g, ' '))) || 'Isian';
    let label = dasar;
    for (let n = 2; labelDipakai({ kolom }, label); n += 1) label = `${dasar.slice(0, 55)} ${n}`;
    const pilihan = [...new Set(daftar(k.pilihan, 20).map(x => teks(x, 60)).filter(Boolean))];
    const jenis = k.jenis === 'pilihan' ? (pilihan.length > 1 ? 'pilihan' : 'teks') : ['angka', 'tanggal'].includes(k.jenis) ? k.jenis : 'teks';
    const baru = kolomBaru(label, jenis, jenis === 'pilihan' ? pilihan : []);
    kolom.push(baru); peta.set(kunci, baru.id);
    return baru.id;
  };
  const samakan = (s, pola, asal, ke) => (asal ? s.replace(pola, (utuh, depan, isi) => (angka(isi) === angka(asal) ? `${depan}{{${ke}}}` : utuh)) : s);
  const nama = (s, sebutan, asal, ke) => (asal ? s.replace(new RegExp(`(\\b(?:${sebutan})\\s+)${asal.replace(/[^\p{L}\d ]/gu, '')}(?![\\p{L}\\d])`, 'giu'), `$1{{${ke}}}`) : s);
  const isi = (x, maks) => {
    let s = teks(x, maks * 2);
    s = s.replace(new RegExp(RT_RW.source, 'gi'), (utuh, depan, rt, garis, rw) => (id.rt && id.rw && angka(rt) === angka(id.rt) && angka(rw) === angka(id.rw) ? `${depan}{{rt}}${garis}{{rw}}` : utuh));
    s = samakan(s, /(\b(?:RT|rukun tetangga)[.:\s]*)(\d{1,3})\b/gi, id.rt, 'rt');
    s = samakan(s, /(\b(?:RW|rukun warga)[.:\s]*)(\d{1,3})\b/gi, id.rw, 'rw');
    s = nama(s, 'kelurahan|desa|kel\\.', id.kelurahan, 'kelurahan');
    s = nama(s, 'kecamatan|kec\\.', id.kecamatan, 'kecamatan');
    if (id.kota) s = s.replace(new RegExp(`(?<![\\p{L}])${id.kota}(?![\\p{L}])`, 'giu'), '{{kota}}');
    s = s.replace(/\{\{([^{}]{1,60})\}\}/g, (_, k) => `{{${kolomUntuk(k)}}}`)
      .replace(/20\s?\{\{tahun\}\}/g, '{{tahun}}').replace(/\{\{tanggal_surat\}\}\s*(?:20\d\d|20[._…]{1,}|\{\{tahun\}\})/g, '{{tanggal_surat}}')
      .replace(/\{\{(?:tanggal_surat)\}\}\s+\{\{bulan_\w+\}\}\s+\{\{tahun\}\}/g, '{{tanggal_surat}}');
    // "Bogor, {{tanggal_surat}}" ikut kota komunitas, sama seperti di kop.
    const tempat = id.kota.replace(/^(?:Kota|Kabupaten)\s+/i, '');
    if (tempat) s = s.replace(new RegExp(`(^|\\n)${tempat}(,\\s*\\{\\{tanggal_surat\\}\\})`, 'giu'), '$1{{tempat_surat}}$2');
    return s.slice(0, maks).replace(/\{\{[^}]*$/, '');
  };

  // Titik-titik yang tertinggal: yang pertama nomor urut, berikutnya bulan. Kolom buatan di nomor juga berarti nomor urut.
  let nomor = teks(hasil?.nomor, 300);
  if (!/\{\{nomor_urut\}\}/.test(nomor)) nomor = nomor.replace(/[.…_]{3,}|\{\{(?!bulan_|tahun|rt\b|rw\b)[^{}]+\}\}/, '{{nomor_urut}}');
  if (!/\{\{bulan_/.test(nomor)) nomor = nomor.replace(/[.…_]{3,}/, '{{bulan_romawi}}');
  nomor = isi(nomor, 150).replace(/\n/g, ' ').replace(/(^|[^\d])20\d\d(?!\d)/g, '$1{{tahun}}');
  const blok = [];
  for (const b of daftar(hasil?.isi, 40)) {
    if (b?.jenis === 'isian') {
      const asal = daftar(b.baris, 40).filter(x => x && typeof x === 'object');
      const baris = asal.map(x => {
        const label = teks(x.label, 80).replace(/\s*:$/, ''), nilai = isi(x.nilai, 300).replace(/^:\s*/, '');
        // "Laki-laki / Perempuan *)" diganti pilihan, jadi tidak ada lagi yang perlu dicoret.
        return { id: idBaru(), label, nilai: /laki-?\s?laki\s*\/\s*perempuan/i.test(nilai) ? '{{kelamin}}' : nilai.replace(/\s*\*\)?$/, '') };
      }).filter(x => x.label || x.nilai);
      // Surat yang menuliskan nama ketua RT/RW di bagian "yang bertanda tangan".
      const jabatan = baris.find(x => /jabatan/i.test(x.label))?.nilai || '', pejabat = baris.find(x => /^nama/i.test(x.label));
      if (pejabat && /ketua\s+(RT|rukun tetangga)/i.test(jabatan)) { if (!pejabat.nilai.includes('{{')) id.ketua_rt = pejabat.nilai; pejabat.nilai = '{{ketua_rt}}'; }
      else if (pejabat && /ketua\s+(RW|rukun warga)/i.test(jabatan)) pejabat.nilai = '{{ketua_rw}}';
      if (baris.length) blok.push({ id: idBaru(), jenis: 'isian', baris, bernomor: asal.filter(x => /\d/.test(String(x.no ?? ''))).length > asal.length / 2 });
    } else if (b?.jenis === 'pilihan') {
      const butir = daftar(b.butir, 20).map(x => isi(x, 200).replace(/\n/g, ' ')).filter(Boolean);
      if (butir.length > 1) {
        let n = 1; while (labelDipakai({ kolom }, `Pilihan ${n}`)) n += 1;
        const k = kolomBaru(`Pilihan ${n}`, 'pilihan');
        kolom.push(k); blok.push({ id: idBaru(), jenis: 'pilihan', kolom: k.id, butir });
      } else if (butir.length) blok.push({ id: idBaru(), jenis: 'paragraf', teks: butir[0] });
    } else {
      const s = isi(b?.teks, b?.jenis === 'subjudul' ? 100 : 3000);
      if (s) blok.push({ id: idBaru(), jenis: b?.jenis === 'subjudul' ? 'subjudul' : 'paragraf', teks: s });
    }
  }

  const ttd = daftar(hasil?.tanda_tangan, 4).filter(x => x && typeof x === 'object').map(x => {
    const atas = isi(daftar(Array.isArray(x.baris_atas) ? x.baris_atas : [x.baris_atas], 6).map(y => teks(y, 120)).filter(Boolean).join('\n'), 300)
      .replace(/^[^,\n{}]{3,40},\s*(?:\{\{tanggal_surat\}\}|[.…_]{3,}(?:\s*20[\d.…_]*)?)/m, '{{tempat_surat}}, {{tanggal_surat}}');
    const tercetak = isi(x.nama, 100).replace(/[().…_]{2,}|^\s*\(|\)\s*$/g, '').trim();
    if (/ketua\s+(?:RT|rukun tetangga)/i.test(atas) && tercetak && !tercetak.includes('{{')) id.ketua_rt = tercetak;
    const milik = /ketua\s+(?:RT|rukun tetangga)/i.test(atas) ? '{{ketua_rt}}' : /ketua\s+(?:RW|rukun warga)/i.test(atas) ? '{{ketua_rw}}' : /pemohon|yang bersangkutan/i.test(atas) ? '{{nama}}' : tercetak;
    return { id: idBaru(), posisi: ['kiri', 'kanan', 'tengah'].includes(x.posisi) ? x.posisi : 'kanan', atas, nama: milik };
  }).filter(x => x.atas || x.nama);

  const judul = teks(hasil?.judul, 100).replace(/\n/g, ' ');
  const catatan = isi(daftar(hasil?.catatan_bawah, 6).map(x => teks(x, 200)).filter(x => x && !/coret/i.test(x)).join('\n'), 500);
  if (!judul && !blok.length) return null;
  const template = { id: idBaru(), asal: 'foto', aktif: true, nama: judulKecil(judul).slice(0, 80), judul: judul || 'SURAT KETERANGAN', nomor, isi: blok, ttd, catatan, kolom };
  // Kop dipakai bersama semua surat, jadi hanya disarankan saat komunitas belum punya kop.
  const kop = { ...id, baris: barisKop.map(x => ({ teks: isi(x, 150), tebal: !/\b(jl|jalan|sekretariat|alamat|telp|telepon|hp|email|kode pos)\b/i.test(x) })) };
  return { template, kop };
};
