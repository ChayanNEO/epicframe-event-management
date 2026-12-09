import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { listSponsors, updateSponsorStatus, listExhibitors, updateExhibitorStatus } from '../../api/events';

export default function Approvals() {
  const { id } = useParams();
  const [sponsors, setSponsors] = useState([]);
  const [exhibitors, setExhibitors] = useState([]);

  const load = () => {
    listSponsors(id).then(setSponsors);
    listExhibitors(id).then(setExhibitors);
  };

  useEffect(() => {
    load();
  }, [id]);

  const handleSponsorStatus = async (sponsorId, status) => {
    await updateSponsorStatus(id, sponsorId, status);
    load();
  };

  const handleExhibitorStatus = async (exhibitorId, status) => {
    await updateExhibitorStatus(id, exhibitorId, { status });
    load();
  };

  const badge = (status) =>
    `text-xs px-2 py-0.5 rounded-full capitalize ${
      status === 'approved'
        ? 'bg-green-50 text-green-700'
        : status === 'rejected'
        ? 'bg-red-50 text-red-700'
        : 'bg-amber-50 text-amber-700'
    }`;

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 space-y-10">
      <section>
        <h1 className="text-2xl font-bold text-ink mb-4">Sponsor applications</h1>
        {sponsors.length === 0 ? (
          <p className="text-stone-500">No sponsor applications yet.</p>
        ) : (
          <ul className="space-y-2">
            {sponsors.map((s) => (
              <li key={s._id} className="border border-stone-200 rounded-lg p-3 flex items-center justify-between">
                <div>
                  <p className="font-medium text-ink">{s.name} <span className="text-stone-400">({s.tier})</span></p>
                  <p className="text-sm text-stone-500">{s.contactEmail}</p>
                  <span className={badge(s.status)}>{s.status}</span>
                </div>
                {s.status === 'pending' && (
                  <div className="flex gap-2 text-sm">
                    <button onClick={() => handleSponsorStatus(s._id, 'approved')} className="text-green-700 font-medium">Approve</button>
                    <button onClick={() => handleSponsorStatus(s._id, 'rejected')} className="text-red-600 font-medium">Reject</button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h1 className="text-2xl font-bold text-ink mb-4">Exhibitor applications</h1>
        {exhibitors.length === 0 ? (
          <p className="text-stone-500">No exhibitor applications yet.</p>
        ) : (
          <ul className="space-y-2">
            {exhibitors.map((ex) => (
              <li key={ex._id} className="border border-stone-200 rounded-lg p-3 flex items-center justify-between">
                <div>
                  <p className="font-medium text-ink">{ex.name}</p>
                  <p className="text-sm text-stone-500">{ex.contactEmail}</p>
                  <span className={badge(ex.status)}>{ex.status}</span>
                </div>
                {ex.status === 'pending' && (
                  <div className="flex gap-2 text-sm">
                    <button onClick={() => handleExhibitorStatus(ex._id, 'approved')} className="text-green-700 font-medium">Approve</button>
                    <button onClick={() => handleExhibitorStatus(ex._id, 'rejected')} className="text-red-600 font-medium">Reject</button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
