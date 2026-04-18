import { useEffect, useState, useCallback } from "react";
import { api } from "../../lib/api";
import { Card } from "../components/Card";

interface CombinedRow {
  studentId: number;
  finalScore: number;
  rank: number;
}

export default function CombinedRanking() {
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [rows, setRows] = useState<CombinedRow[]>([]);

  const load = useCallback(async () => {
    try {
      const { data } = await api.get<CombinedRow[]>("ranking/combined", {
        params: { year: Number(year) },
      });
      setRows(Array.isArray(data) ? data : []);
    } catch {
      setRows([]);
    }
  }, [year]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-gray-900">BXH tổng hợp</h2>
        <p className="mt-1 text-gray-600">Điểm tổng hợp = Điểm trung bình năm * 0.7 + Điểm thành tích * 0.3</p>
      </div>
      <Card hover={false}>
        <div className="flex gap-3">
          <input
            value={year}
            onChange={(e) => setYear(e.target.value)}
            className="rounded-xl border border-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-primary/25"
          />
          <button
            type="button"
            onClick={() => void load()}
            className="rounded-xl bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary/90"
          >
            Tải dữ liệu
          </button>
        </div>
      </Card>
      <Card hover={false} className="!p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-left">
            <thead className="bg-gray-50">
              <tr className="text-xs uppercase tracking-wide text-gray-500">
                <th className="px-4 py-3">Hạng</th>
                <th className="px-4 py-3">Mã học sinh</th>
                <th className="px-4 py-3">Điểm tổng kết</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={`${r.studentId}-${r.rank}`} className="border-t border-gray-100 text-sm text-gray-700">
                  <td className="px-4 py-3 font-semibold text-primary">#{r.rank}</td>
                  <td className="px-4 py-3 font-mono">{r.studentId}</td>
                  <td className="px-4 py-3">{r.finalScore}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
