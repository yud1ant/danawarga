// Server menolak simpanan karena kunci tabel uang (SQL 46). Banyak simpanan berjalan di latar
// belakang tanpa menunggu jawaban, jadi penolakan ditangkap di satu tempat: fetch milik Supabase.
export const EVENT_DITOLAK = 'dw-ditolak-server';

export const bacaPenolakan = (body) => {
  if (body?.code !== '42501' || body?.hint !== 'kunci_uang') return null;
  return {
    pesan: body.message || 'Belum tersimpan: ditolak server.',
    tabel: String(body.details || '').split(' ')[0],
    tanpaKartu: /tanpa_kartu$/.test(body.details || ''),
  };
};

export const fetchDenganPenolakan = async (input, init) => {
  const res = await fetch(input, init);
  if (res.status === 401 || res.status === 403) {
    try {
      const tolakan = bacaPenolakan(await res.clone().json());
      if (tolakan) window.dispatchEvent(new CustomEvent(EVENT_DITOLAK, { detail: tolakan }));
    } catch {
      // Bukan penolakan kunci: biarkan ditangani seperti biasa.
    }
  }
  return res;
};
