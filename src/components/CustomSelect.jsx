import { useState, useRef, useEffect } from 'react';

export default function CustomSelect({ 
  label, 
  options = [], 
  value, 
  onChange, 
  placeholder = '-- Pilih --',
  searchable = false,
  searchPlaceholder = 'Cari...',
  renderOption,
  dropdownMaxHeight = 300
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const wrapperRef = useRef(null);

  const selectedOption = options.find(opt => opt.id === value);

  const filteredOptions = options.filter(opt => {
    const term = search.toLowerCase();
    const name = (opt.nama || opt.label || '').toLowerCase();
    const sub = (opt.sub || opt.alamat || '').toLowerCase();
    // Pilihan dengan `cari` dicocokkan per kata, urutan bebas ("kab bandung", "solo").
    if (opt.cari) return term.split(/[\s.,]+/).every(kata => opt.cari.includes(kata));
    return name.includes(term) || sub.includes(term);
  });

  useEffect(() => {
    function handleClickOutside(event) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [wrapperRef]);

  return (
    <div className="field" ref={wrapperRef}>
      {label && <label className="lbl">{label}</label>}
      
      <div style={{ position: 'relative' }}>
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          style={{
            width: '100%', padding: '14px 16px', border: '2px solid #e2e8f0', borderRadius: '16px',
            background: '#f8fafc', textAlign: 'left', display: 'flex', justifyContent: 'space-between',
            alignItems: 'center', fontSize: 14, fontWeight: 600, color: value ? '#0f172a' : '#94a3b8',
            transition: 'all 0.3s'
          }}
        >
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginRight: 10 }}>
            {selectedOption ? (selectedOption.nama || selectedOption.label || '').toUpperCase() : placeholder}
          </span>
          <span style={{ fontSize: 12, color: '#64748b' }}>{isOpen ? '▲' : '▼'}</span>
        </button>

        {isOpen && (
          <div style={{
            position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 10000, background: '#fff',
            border: '2px solid #e2e8f0', borderRadius: '16px', marginTop: 4, boxShadow: '0 10px 40px -5px rgba(0,0,0,0.2)',
            display: 'flex', flexDirection: 'column', maxHeight: dropdownMaxHeight, overflow: 'hidden',
            animation: 'slideUp 0.2s ease', pointerEvents: 'auto'
          }}>
            {searchable && (
              <div style={{ padding: 10, borderBottom: '1px solid #f1f5f9' }}>
                <input 
                  autoFocus
                  type="text" 
                  placeholder={searchPlaceholder}
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  style={{ padding: '8px 12px', fontSize: 13, background: '#f1f5f9', border: 'none' }}
                />
              </div>
            )}
            <div style={{ overflowY: 'auto', flex: 1 }}>
              {filteredOptions.map(opt => (
                <div
                  key={opt.id}
                  onClick={() => { onChange(opt.id); setIsOpen(false); setSearch(''); }}
                  style={{
                    padding: '12px 16px', fontSize: 13, fontWeight: 600, cursor: 'pointer',
                    background: value === opt.id ? '#fef2f2' : 'transparent',
                    color: value === opt.id ? '#e11d48' : '#334155', borderBottom: '1px solid #f1f5f9'
                  }}
                >
                  {renderOption ? renderOption(opt) : (opt.nama || opt.label || '').toUpperCase()}
                  {opt.sub && <div style={{ fontSize: 10, color: '#94a3b8', fontWeight: 400 }}>{opt.sub}</div>}
                  {opt.alamat && <div style={{ fontSize: 10, color: '#94a3b8', fontWeight: 400 }}>{opt.alamat}</div>}
                </div>
              ))}
              {filteredOptions.length === 0 && <div style={{ padding: 20, textAlign: 'center', color: '#94a3b8', fontSize: 12 }}>Data tidak ditemukan</div>}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
