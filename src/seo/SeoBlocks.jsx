export function SeoTldr({ text }) {
  if (!text) return null;
  return (
    <aside className="seo-tldr-box" aria-label="Jawaban singkat">
      <strong className="seo-tldr-label">Jawaban Singkat</strong>
      <p>{text}</p>
    </aside>
  );
}

export function SeoComparisonTable({ table }) {
  if (!table?.headers?.length || !table?.rows?.length) return null;
  return (
    <div className="seo-table-card">
      {table.caption && <div className="seo-table-caption">{table.caption}</div>}
      <div className="seo-table-wrap">
        <table className={`seo-comparison-table${table.polos ? ' seo-table-polos' : ''}`}>
          <thead>
            <tr>
              {table.headers.map((header) => (
                <th key={header} scope="col">{header}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row) => (
              <tr key={row[0]}>
                {row.map((cell, idx) => (
                  idx === 0
                    ? <th key={`${row[0]}-${idx}`} scope="row">{cell}</th>
                    : <td key={`${row[0]}-${idx}`}>{cell}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function SeoFaqSection({ faqs = [], heading = 'Pertanyaan yang Sering Diajukan', id = 'faq' }) {
  if (!faqs.length) return null;
  return (
    <section aria-labelledby={id}>
      <h2 id={id}>{heading}</h2>
      <div className="seo-faq-list">
        {faqs.map(([question, answer]) => (
          <div className="seo-faq-item" key={question}>
            <h3>{question}</h3>
            <p>{answer}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
