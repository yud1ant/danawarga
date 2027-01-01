// Kalimat petunjuk sesuai tujuan yang benar-benar tampil: rekening, QRIS, atau keduanya.
export const ajakanTransfer = settings => {
  const rekening = !!(settings?.rek_aktif && String(settings?.rek_nomor || '').trim());
  const qris = !!settings?.qris_image;
  if (rekening && qris) return 'Transfer ke rekening atau scan QRIS di atas.';
  if (rekening) return 'Transfer ke rekening di atas.';
  return qris ? 'Scan QRIS di atas.' : '';
};

// Tujuan transfer komunitas: nomor rekening yang dinyalakan, atau gambar QRIS.
export const adaTujuanBayar = settings => !!(settings?.qris_image || (settings?.rek_aktif && String(settings?.rek_nomor || '').trim()));
