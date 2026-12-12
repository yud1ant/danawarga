// Tes kolom nominal Rupiah: titik ribuan tampil, onChange tetap angka polos. Tanpa jaringan.
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import react from '@vitejs/plugin-react';
import { formatRupiahInput, rupiahDigits } from '../src/lib/rupiahInput.js';

let passed = 0;
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); passed++; };

eq([formatRupiahInput('555000'), formatRupiahInput(25000), formatRupiahInput('1.500.000'), formatRupiahInput('')], ['555.000', '25.000', '1.500.000', ''], 'Tampilan titik ribuan');
eq([rupiahDigits('Rp 1.500.000'), rupiahDigits('0005'), rupiahDigits('-200'), rupiahDigits('12,5'), rupiahDigits(0), rupiahDigits(null)], ['1500000', '5', '200', '125', '0', ''], 'Angka polos dari ketikan');
eq(rupiahDigits(1234.6), '1235', 'Angka desimal dibulatkan');

const vite = await createServer({
  configFile: false, plugins: [react()], cacheDir: 'node_modules/.vite-test-rupiah',
  optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true }, appType: 'custom', logLevel: 'error',
});
try {
  const { createElement } = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { default: RupiahInput } = await vite.ssrLoadModule('/src/components/RupiahInput.jsx');
  const html = renderToStaticMarkup(createElement(RupiahInput, { value: '555000', onChange: () => {}, type: 'number', min: '1', max: 10, placeholder: '0', style: { paddingRight: 60 } }));
  assert.ok(html.includes('value="555.000"'), 'nilai tampil dengan titik'); passed++;
  assert.ok(html.includes('type="text"') && html.includes('inputMode="numeric"'), 'teks + keyboard angka'); passed++;
  assert.ok(!html.includes('type="number"') && !html.includes('max=') && !html.includes('min='), 'atribut number dibuang'); passed++;
  assert.ok(html.includes('placeholder="0"') && html.includes('padding-right:60px'), 'atribut lain diteruskan'); passed++;
  // onChange: elemen React memanggil handler dengan e.target.value = angka polos.
  let got = null;
  const el = RupiahInput({ value: '', onChange: e => { got = e.target.value; } });
  el.props.onChange({ target: { value: '1.250.000' } });
  eq(got, '1250000', 'onChange mengirim angka polos');
} finally {
  await vite.close();
}
console.log(`✓ test-rupiah-input: ${passed} cek lulus`);
