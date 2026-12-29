// Tujuan transfer komunitas: nomor rekening yang dinyalakan, atau gambar QRIS.
export const adaTujuanBayar = settings => !!(settings?.qris_image || (settings?.rek_aktif && String(settings?.rek_nomor || '').trim()));
