import { useEffect, useState } from 'react';
import { fetchUdhaar, UdhaarRecordItem } from '../api';

export function UdhaarPage() {
  const [records, setRecords] = useState<UdhaarRecordItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchUdhaar()
      .then((data) => {
        if (active) setRecords(data);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Failed to load');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <section className="page-card">
      <h1 className="page-title">Udhaar</h1>
      <p className="page-subtitle">
        Every entry is linked back to its original message.
      </p>

      {loading && <p className="page-subtitle">Loading udhaar...</p>}
      {error && <p className="page-subtitle">{error}</p>}

      {!loading && !error && records.length === 0 && (
        <p className="page-subtitle">
          Abhi koi udhaar record nahi hai. Chat tab mein likh kar shuru karein.
        </p>
      )}

      <div className="udhaar-list">
        {records.map((rec) => {
          const isLent = rec.direction === 'lent';
          return (
            <article key={rec.id} className="udhaar-card">
              <div>
                <div className="udhaar-person">{rec.contact.name}</div>
                <div className="udhaar-source">
                  &ldquo;
                  {rec.sourceMessage.rawText.replace(/^["'“”]+|["'“”]+$/g, '')}
                  &rdquo;
                </div>
              </div>

              <div className="udhaar-right">
                <div className={`udhaar-amount ${rec.direction}`}>
                  Rs {Number(rec.amount).toLocaleString()}
                </div>
                <div className={`udhaar-direction ${rec.direction}`}>
                  {isLent ? 'Milna hai' : 'Dena hai'}
                </div>
                <span className={`status-pill ${rec.status}`}>
                  {rec.status}
                </span>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
