import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { eventAnalytics } from '../../api/events';

const COLORS = ['#3450c9', '#7b90e0', '#1c2340', '#c9a227', '#5b6b96'];

function StatCard({ label, value }) {
  return (
    <div className="border border-stone-200 rounded-xl p-4">
      <p className="text-sm text-stone-500">{label}</p>
      <p className="text-2xl font-bold text-ink mt-1">{value}</p>
    </div>
  );
}

export default function Analytics() {
  const { id } = useParams();
  const [data, setData] = useState(null);

  useEffect(() => {
    eventAnalytics(id).then(setData);
  }, [id]);

  if (!data) return <div className="p-8 text-center text-stone-500">Loading…</div>;

  const ticketTypeData = Object.entries(data.byTicketType).map(([name, v]) => ({ name, ...v }));

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-8">
      <h1 className="text-2xl font-bold text-ink">Analytics</h1>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <StatCard label="Registrations" value={data.totalRegistrations} />
        <StatCard label="Revenue" value={`₹${data.totalRevenue}`} />
        <StatCard label="Sponsors" value={data.sponsorCount} />
        <StatCard label="Exhibitors" value={data.exhibitorCount} />
      </div>

      <div>
        <h2 className="text-lg font-semibold text-ink mb-3">Registrations over time</h2>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data.registrationsOverTime}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="date" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} allowDecimals={false} />
              <Tooltip />
              <Line type="monotone" dataKey="count" stroke="#3450c9" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div>
        <h2 className="text-lg font-semibold text-ink mb-3">Revenue by ticket type</h2>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={ticketTypeData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="name" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} allowDecimals={false} />
              <Tooltip />
              <Bar dataKey="revenue" fill={COLORS[0]} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
