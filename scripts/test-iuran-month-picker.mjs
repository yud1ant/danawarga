// SSR render check only: no browser, production build, or database connection.
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import react from '@vitejs/plugin-react';

const server = await createServer({
  configFile: false,
  plugins: [react()],
  cacheDir: 'scratch/iuran-picker-test-cache',
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true },
  appType: 'custom',
});
try {
  const page = await server.transformRequest('/src/pages/TransferPaymentPage.jsx');
  assert.ok(page.code.includes('IuranMonthPicker'), 'Payment page compiles with the month picker');
  const styles = await server.transformRequest('/src/components/IuranMonthPicker.css');
  assert.ok(styles.code.includes('iuran-month-row'), 'Scoped styles compile');
  const { default: Picker } = await server.ssrLoadModule('/src/components/IuranMonthPicker.jsx');
  const months = ['2027-01', '2027-02', '2027-03'];
  const items = [
    { selectionKey: 'RT', nama: 'Iuran RT', nom: 20000, scope: 'kepala', allMonths: months,
      paid: new Set(['2027-01', '2027-02']), pending: new Set(), unpaid: ['2027-03'] },
    { selectionKey: 'AR', nama: 'Arisan PKK', nom: 100000, scope: 'anggota', target_nama: 'Anggota Keluarga',
      allMonths: months, paid: new Set(['2027-01']), pending: new Set(['2027-02']), unpaid: ['2027-03'],
      arisan: { slots: 2, nominal_per_slot: 50000 } },
  ];
  const html = renderToStaticMarkup(createElement(Picker, {
    items, months, selection: { RT: ['2027-03'] }, onChange() {},
  }));
  assert.equal((html.match(/<details class="iuran-month-section iuran-month-settled"/g) || []).length, 1, 'Fully paid month also has an accordion');
  assert.equal((html.match(/<details/g) || []).length, 3);
  assert.equal((html.match(/<input[^>]*disabled=""/g) || []).length, 4, 'All paid and pending individual rows disabled');
  const settledMonth = html.match(/<details class="iuran-month-section iuran-month-settled"[^>]*>([\s\S]*?)<\/details>/)?.[1];
  assert.ok(settledMonth);
  assert.match(settledMonth, /<summary>/);
  assert.match(settledMonth, /Iuran RT/);
  assert.match(settledMonth, /Arisan PKK/);
  assert.equal((settledMonth.match(/disabled=""/g) || []).length, 2);
  assert.equal((settledMonth.match(/>Lunas</g) || []).length, 3, 'Month and each paid item display Lunas');
  assert.doesNotMatch(settledMonth, /Pilih semua|Subtotal dipilih/);
  assert.match(html, /Menunggu verifikasi/);
  assert.match(html, /Pilih semua iuran bulan ini/);
  assert.match(html, /Untuk Anggota Keluarga/);
  assert.match(html, /2 slot\/nama x/);
  assert.match(html, /Subtotal dipilih/);
  const fullYear = Array.from({ length: 12 }, (_, index) => `2027-${String(index + 1).padStart(2, '0')}`);
  const yearHtml = renderToStaticMarkup(createElement(Picker, {
    items: [{ ...items[0], allMonths: fullYear, paid: new Set(), pending: new Set(), unpaid: fullYear }],
    months: fullYear, selection: { RT: ['2027-01', '2027-04'] }, onChange() {},
  }));
  assert.equal((yearHtml.match(/<details/g) || []).length, 3, 'Only three months rendered for a twelve-month year');
  assert.equal((yearHtml.match(/aria-pressed=/g) || []).length, 4, 'Four month group controls rendered');
  assert.equal((yearHtml.match(/<small>1 dipilih<\/small>/g) || []).length, 2, 'Selections in hidden groups stay visible on their controls');
  assert.doesNotMatch(yearHtml, /<span class="iuran-month-name">Apr 2027/);
  const previousYearHtml = renderToStaticMarkup(createElement(Picker, {
    items: [{ ...items[0], allMonths: ['2025-12', '2025-11'], paid: new Set(['2025-12', '2025-11']), pending: new Set(), unpaid: [] }],
    months: ['2025-12', '2025-11'], selection: {}, onChange() {},
  }));
  assert.match(previousYearHtml, /Nov 2025/);
  assert.match(previousYearHtml, /Des 2025/);
  assert.equal((previousYearHtml.match(/disabled=""/g) || []).length, 5, 'Unavailable groups and settled items disabled');
  console.log('Iuran month picker render passed: settled month, disabled statuses, family/slots, selection summary.');
} finally {
  await server.close();
}
