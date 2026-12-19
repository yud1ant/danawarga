import { useState } from 'react';
import useAppStore from '../store/appStore';
import { useShallow } from 'zustand/react/shallow';

export default function FAQPage() {
  const { settings } = useAppStore(useShallow(s => ({ settings: s.settings })));
  const faqs = settings?.faq || [];
  const [openIdx, setOpenIdx] = useState(null);

  if (faqs.length === 0) {
    return (
      <div className="card" style={{ padding: 40, textAlign: 'center' }}>
        <div style={{ fontSize: 40, marginBottom: 12 }}>❓</div>
        <div style={{ fontSize: 14, color: '#64748b' }}>Belum ada informasi FAQ.</div>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div className="card">
        <div className="sec-title">Pertanyaan Umum (FAQ)</div>
        <div style={{ padding: '8px 0' }}>
          {faqs.map((f, i) => (
            <div key={i} style={{ borderBottom: i < faqs.length - 1 ? '1px solid #f1f5f9' : 'none' }}>
              <button
                onClick={() => setOpenIdx(openIdx === i ? null : i)}
                style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 16px', background: 'transparent', border: 'none', cursor: 'pointer', textAlign: 'left', fontWeight: 600, fontSize: 13, color: '#1e293b' }}
              >
                {f.q}
                <span style={{ fontSize: 16, color: '#94a3b8', transform: openIdx === i ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }}>↓</span>
              </button>
              {openIdx === i && (
                <div style={{ padding: '0 16px 16px', fontSize: 13, color: '#64748b', lineHeight: 1.6, whiteSpace: 'pre-line' }}>
                  {f.a}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
