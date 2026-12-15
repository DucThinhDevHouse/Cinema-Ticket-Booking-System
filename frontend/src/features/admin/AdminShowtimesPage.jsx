import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { apiRequest } from '@/lib/apiClient.js';
import { Card } from '@/components/ui/Card.jsx';
import { Input } from '@/components/ui/Input.jsx';
import { Button } from '@/components/ui/Button.jsx';
import { Badge } from '@/components/ui/Badge.jsx';

export default function AdminShowtimesPage() {
  const qc = useQueryClient();
  const [form, setForm] = useState({
    movieId: '',
    roomId: '',
    startTime: '2026-12-20T19:30:00+07:00',
    basePrice: 95000,
    status: 'on_sale',
  });
  const [msg, setMsg] = useState(null);

  const { data: moviesRes } = useQuery({
    queryKey: ['admin-movies'],
    queryFn: () => apiRequest('/movies?pageSize=50'),
  });
  const { data: roomsRes } = useQuery({
    queryKey: ['admin-rooms'],
    queryFn: () => apiRequest('/rooms'),
  });
  const { data: showtimesRes } = useQuery({
    queryKey: ['admin-showtimes'],
    queryFn: () => apiRequest('/showtimes?pageSize=50'),
  });

  const createShowtime = useMutation({
    mutationFn: (body) => apiRequest('/showtimes', { method: 'POST', body }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-showtimes'] });
      setMsg('Lập lịch suất chiếu thành công');
    },
    onError: (err) => setMsg(err.message),
  });

  const updateStatus = useMutation({
    mutationFn: ({ id, status }) => apiRequest(`/showtimes/${id}`, { method: 'PATCH', body: { status } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-showtimes'] }),
  });

  const movies = moviesRes?.data ?? [];
  const rooms = roomsRes?.data ?? [];
  const showtimes = showtimesRes?.data ?? [];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">Quản lý Suất chiếu</h1>
      {msg && <div className="rounded-lg bg-slate-100 p-3 text-sm text-slate-800">{msg}</div>}

      <Card className="p-5">
        <h2 className="mb-4 text-lg font-semibold">Lập lịch suất chiếu mới</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createShowtime.mutate({
              ...form,
              movieId: Number(form.movieId || movies[0]?.id),
              roomId: Number(form.roomId || rooms[0]?.id),
              basePrice: Number(form.basePrice),
            });
          }}
          className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5"
        >
          <select
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            value={form.movieId}
            onChange={(e) => setForm({ ...form, movieId: e.target.value })}
            required
          >
            <option value="">Chọn phim</option>
            {movies.map((m) => (
              <option key={m.id} value={m.id}>{m.title}</option>
            ))}
          </select>
          <select
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            value={form.roomId}
            onChange={(e) => setForm({ ...form, roomId: e.target.value })}
            required
          >
            <option value="">Chọn phòng chiếu</option>
            {rooms.map((r) => (
              <option key={r.id} value={r.id}>{r.cinemaName} — {r.name} ({r.format})</option>
            ))}
          </select>
          <Input
            placeholder="ISO Start Time"
            value={form.startTime}
            onChange={(e) => setForm({ ...form, startTime: e.target.value })}
            required
          />
          <Input
            type="number"
            placeholder="Giá cơ bản (VND)"
            value={form.basePrice}
            onChange={(e) => setForm({ ...form, basePrice: e.target.value })}
            required
          />
          <Button type="submit" disabled={createShowtime.isPending}>
            <Plus className="mr-1 h-4 w-4" /> Tạo suất
          </Button>
        </form>
      </Card>

      <Card className="p-5">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b text-xs uppercase text-slate-500">
              <tr>
                <th className="py-2 pr-4">Phim</th>
                <th className="py-2 pr-4">Rạp / Phòng</th>
                <th className="py-2 pr-4">Giờ chiếu</th>
                <th className="py-2 pr-4">Trạng thái</th>
                <th className="py-2 text-right">Cập nhật</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {showtimes.map((st) => (
                <tr key={st.id}>
                  <td className="py-2.5 pr-4 font-medium">{st.movie?.title ?? `#${st.movieId}`}</td>
                  <td className="py-2.5 pr-4">{st.cinema?.name} · {st.room?.name}</td>
                  <td className="py-2.5 pr-4">
                    {new Date(st.startTime).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}
                  </td>
                  <td className="py-2.5 pr-4"><Badge>{st.status}</Badge></td>
                  <td className="py-2.5 text-right">
                    <select
                      className="rounded border border-slate-300 px-2 py-1 text-xs"
                      value={st.status}
                      onChange={(e) => updateStatus.mutate({ id: st.id, status: e.target.value })}
                    >
                      <option value="draft">draft</option>
                      <option value="on_sale">on_sale</option>
                      <option value="started">started</option>
                      <option value="completed">completed</option>
                      <option value="cancelled">cancelled</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
