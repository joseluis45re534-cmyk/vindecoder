/** A plain table of figures. The first cell of each row names the row. Keep it outside .prose-content: its table style is too wide for a phone. */
export default function NumberTable({ caption, head, rows }: { caption: string; head: string[]; rows: string[][] }) {
  return (
    <div className="overflow-x-auto my-6">
      <table className="w-full text-sm tabular-nums bg-white border border-slate-200 rounded-xl overflow-hidden">
        <caption className="sr-only">{caption}</caption>
        <thead className="bg-slate-100 text-slate-600">
          <tr>
            {head.map((h, i) => (
              <th key={h} scope="col" className={`px-2 sm:px-4 py-2.5 font-semibold align-bottom ${i ? 'text-right' : 'text-left'}`}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(([name, ...cells]) => (
            <tr key={name} className="border-t border-slate-100">
              <th scope="row" className={`px-2 sm:px-4 py-2.5 text-left font-semibold text-slate-900 ${name.length <= 10 ? 'whitespace-nowrap' : ''}`}>{name}</th>
              {cells.map((c, i) => (
                <td key={head[i + 1]} className="px-2 sm:px-4 py-2.5 text-right text-slate-700">{c}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
