import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import { apiRequest } from '@/lib/apiClient.js';
import { Card } from '@/components/ui/Card.jsx';
import { Input } from '@/components/ui/Input.jsx';
import { Button } from '@/components/ui/Button.jsx';
import { Badge } from '@/components/ui/Badge.jsx';

export default function AdminMoviesPage() {
  const qc = useQueryClient();
  const [form, setForm] = useState({
    title: '',
    synopsis: '',
    durationMinutes: 120,
    releaseDate: '2026-12-20',
    ageRating: 'T13',
    posterUrl: 'https://placehold.co/400x600/png?text=Poster',
    status: 'now_showing',
  });
  const [msg, setMsg] = useState(null);

  const { data } = useQuery({
    queryKey: ['admin-movies'],
    queryFn: () => apiRequest('/movies?pageSize=50'),
  });

  const createMovie = useMutation({
    mutationFn: (body) => apiRequest('/movies', { method: 'POST', body }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-movies'] });
      setForm((prev) => ({ ...prev, title: '', synopsis: '' }));
      setMsg('Thêm phim thành công');
    },
    onError: (err) => setMsg(err.message),
  });

  const deleteMovie = useMutation({
    mutationFn: (id) => apiRequest(`/movies/${id}`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-movies'] }),
  });

  const movies = data?.data ?? [];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">Quản lý Phim</h1>
      {msg && <div className="rounded-lg bg-slate-100 p-3 text-sm text-slate-800">{msg}</div>}

      <Card className="p-5">
        <h2 className="mb-4 text-lg font-semibold">Thêm phim mới</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMovie.mutate({ ...form, durationMinutes: Number(form.durationMinutes), formats: ['2D'] });
          }}
          className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
        >
          <Input
            placeholder="Tên phim"
            required
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
          />
          <Input
            type="number"
            placeholder="Thời lượng (phút)"
            required
            value={form.durationMinutes}
            onChange={(e) => setForm({ ...form, durationMinutes: e.target.value })}
          />
          <Input
            type="date"
            required
            value={form.releaseDate}
            onChange={(e) => setForm({ ...form, releaseDate: e.target.value })}
          />
          <Input
            placeholder="URL Poster"
            required
            value={form.posterUrl}
            onChange={(e) => setForm({ ...form, posterUrl: e.target.value })}
          />
          <select
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            value={form.ageRating}
            onChange={(e) => setForm({ ...form, ageRating: e.target.value })}
          >
            <option value="P">P</option>
            <option value="K">K</option>
            <option value="T13">T13</option>
            <option value="T16">T16</option>
            <option value="T18">T18</option>
          </select>
          <select
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            value={form.status}
            onChange={(e) => setForm({ ...form, status: e.target.value })}
          >
            <option value="now_showing">Đang chiếu</option>
            <option value="coming_soon">Sắp chiếu</option>
            <option value="ended">Ngừng chiếu</option>
          </select>
          <textarea
            className="rounded-lg border border-slate-300 p-2.5 text-sm sm:col-span-2 lg:col-span-3"
            rows={2}
            placeholder="Tóm tắt nội dung phim (tối thiểu 10 ký tự)"
            required
            value={form.synopsis}
            onChange={(e) => setForm({ ...form, synopsis: e.target.value })}
          />
          <div>
            <Button type="submit" disabled={createMovie.isPending}>
              <Plus className="mr-1 h-4 w-4" /> Thêm phim
            </Button>
          </div>
        </form>
      </Card>

      <Card className="p-5">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b text-xs uppercase text-slate-500">
              <tr>
                <th className="py-2 pr-4">Tên phim</th>
                <th className="py-2 pr-4">Thời lượng</th>
                <th className="py-2 pr-4">Phân loại</th>
                <th className="py-2 pr-4">Trạng thái</th>
                <th className="py-2 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {movies.map((m) => (
                <tr key={m.id}>
                  <td className="py-2.5 pr-4 font-medium">{m.title}</td>
                  <td className="py-2.5 pr-4">{m.durationMinutes} phút</td>
                  <td className="py-2.5 pr-4"><Badge>{m.ageRating}</Badge></td>
                  <td className="py-2.5 pr-4"><Badge>{m.status}</Badge></td>
                  <td className="py-2.5 text-right">
                    <Button variant="ghost" size="sm" onClick={() => deleteMovie.mutate(m.id)}>
                      <Trash2 className="h-4 w-4 text-rose-600" />
                    </Button>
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
