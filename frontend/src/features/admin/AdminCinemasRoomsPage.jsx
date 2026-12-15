import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import { apiRequest } from '@/lib/apiClient.js';
import { useAuth } from '@/contexts/AuthContext.jsx';
import { Card } from '@/components/ui/Card.jsx';
import { Input } from '@/components/ui/Input.jsx';
import { Button } from '@/components/ui/Button.jsx';
import { Badge } from '@/components/ui/Badge.jsx';

export default function AdminCinemasRoomsPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const qc = useQueryClient();

  const [cinemaForm, setCinemaForm] = useState({ name: '', address: '', city: 'TP. Hồ Chí Minh', phone: '' });
  const [roomForm, setRoomForm] = useState({ cinemaId: user?.cinemaId || '', name: '', format: '2D', totalRows: 6, totalCols: 8 });
  const [feedback, setFeedback] = useState(null);

  const { data: cinemasRes } = useQuery({
    queryKey: ['cinemas'],
    queryFn: () => apiRequest('/cinemas'),
  });
  const { data: roomsRes } = useQuery({
    queryKey: ['admin-rooms'],
    queryFn: () => apiRequest('/rooms'),
  });

  const createCinema = useMutation({
    mutationFn: (body) => apiRequest('/cinemas', { method: 'POST', body }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['cinemas'] });
      setCinemaForm({ name: '', address: '', city: 'TP. Hồ Chí Minh', phone: '' });
      setFeedback('Tạo cụm rạp thành công');
    },
    onError: (err) => setFeedback(err.message),
  });

  const deleteCinema = useMutation({
    mutationFn: (id) => apiRequest(`/cinemas/${id}`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['cinemas'] }),
  });

  const createRoom = useMutation({
    mutationFn: (body) => apiRequest('/rooms', { method: 'POST', body }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-rooms'] });
      setRoomForm((prev) => ({ ...prev, name: '' }));
      setFeedback('Tạo phòng chiếu và sơ đồ ghế mặc định thành công');
    },
    onError: (err) => setFeedback(err.message),
  });

  const cinemas = cinemasRes?.data ?? [];
  const rooms = roomsRes?.data ?? [];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">Quản lý Cụm rạp & Phòng chiếu</h1>
      {feedback && (
        <div className="rounded-lg bg-slate-100 p-3 text-sm text-slate-800">{feedback}</div>
      )}

      {isAdmin && (
        <Card className="p-5">
          <h2 className="mb-4 text-lg font-semibold">Thêm cụm rạp mới</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createCinema.mutate(cinemaForm);
            }}
            className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
          >
            <Input
              placeholder="Tên cụm rạp"
              required
              value={cinemaForm.name}
              onChange={(e) => setCinemaForm({ ...cinemaForm, name: e.target.value })}
            />
            <Input
              placeholder="Địa chỉ"
              required
              value={cinemaForm.address}
              onChange={(e) => setCinemaForm({ ...cinemaForm, address: e.target.value })}
            />
            <Input
              placeholder="Thành phố"
              value={cinemaForm.city}
              onChange={(e) => setCinemaForm({ ...cinemaForm, city: e.target.value })}
            />
            <Button type="submit" disabled={createCinema.isPending}>
              <Plus className="mr-1 h-4 w-4" /> Thêm rạp
            </Button>
          </form>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-2 pr-4">Tên cụm rạp</th>
                  <th className="py-2 pr-4">Thành phố</th>
                  <th className="py-2 pr-4">Địa chỉ</th>
                  <th className="py-2 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {cinemas.map((c) => (
                  <tr key={c.id}>
                    <td className="py-2.5 pr-4 font-medium">{c.name}</td>
                    <td className="py-2.5 pr-4">{c.city}</td>
                    <td className="py-2.5 pr-4 text-slate-600">{c.address}</td>
                    <td className="py-2.5 text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => deleteCinema.mutate(c.id)}
                        aria-label={`Ẩn ${c.name}`}
                      >
                        <Trash2 className="h-4 w-4 text-rose-600" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Card className="p-5">
        <h2 className="mb-4 text-lg font-semibold">Phòng chiếu & Sơ đồ ghế</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createRoom.mutate({
              ...roomForm,
              cinemaId: Number(roomForm.cinemaId || cinemas[0]?.id),
              totalRows: Number(roomForm.totalRows),
              totalCols: Number(roomForm.totalCols),
            });
          }}
          className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-6"
        >
          <select
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            value={roomForm.cinemaId}
            onChange={(e) => setRoomForm({ ...roomForm, cinemaId: e.target.value })}
            disabled={!isAdmin}
          >
            <option value="">Chọn cụm rạp</option>
            {cinemas.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <Input
            placeholder="Tên phòng (VD: Phòng 3)"
            required
            value={roomForm.name}
            onChange={(e) => setRoomForm({ ...roomForm, name: e.target.value })}
          />
          <select
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            value={roomForm.format}
            onChange={(e) => setRoomForm({ ...roomForm, format: e.target.value })}
          >
            <option value="2D">2D</option>
            <option value="3D">3D</option>
            <option value="IMAX">IMAX</option>
          </select>
          <Input
            type="number"
            min={1}
            max={20}
            placeholder="Số hàng"
            value={roomForm.totalRows}
            onChange={(e) => setRoomForm({ ...roomForm, totalRows: e.target.value })}
          />
          <Input
            type="number"
            min={1}
            max={24}
            placeholder="Số cột"
            value={roomForm.totalCols}
            onChange={(e) => setRoomForm({ ...roomForm, totalCols: e.target.value })}
          />
          <Button type="submit" disabled={createRoom.isPending}>
            <Plus className="mr-1 h-4 w-4" /> Thêm phòng
          </Button>
        </form>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b text-xs uppercase text-slate-500">
              <tr>
                <th className="py-2 pr-4">Phòng</th>
                <th className="py-2 pr-4">Cụm rạp</th>
                <th className="py-2 pr-4">Định dạng</th>
                <th className="py-2 pr-4">Kích thước</th>
                <th className="py-2 pr-4">Số ghế</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rooms.map((r) => (
                <tr key={r.id}>
                  <td className="py-2.5 pr-4 font-medium">{r.name}</td>
                  <td className="py-2.5 pr-4">{r.cinemaName ?? `#${r.cinemaId}`}</td>
                  <td className="py-2.5 pr-4"><Badge>{r.format}</Badge></td>
                  <td className="py-2.5 pr-4">{r.totalRows} × {r.totalCols}</td>
                  <td className="py-2.5 pr-4">{r.seatCount} ghế</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
