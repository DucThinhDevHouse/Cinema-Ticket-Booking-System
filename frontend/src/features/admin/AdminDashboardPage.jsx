import { useQuery } from '@tanstack/react-query';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DollarSign, Percent, Ticket, Calendar } from 'lucide-react';
import { apiRequest } from '@/lib/apiClient.js';
import { Card } from '@/components/ui/Card.jsx';

const formatVnd = (n) =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(n ?? 0);

export default function AdminDashboardPage() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['admin-reports-summary'],
    queryFn: () => apiRequest('/reports/summary'),
  });

  if (isLoading) {
    return <p className="text-sm text-slate-500">Đang tải dữ liệu thống kê...</p>;
  }
  if (error) {
    return <p className="text-sm text-rose-600">{error.message}</p>;
  }

  const summary = data?.data ?? {
    overview: { totalRevenue: 0, totalTickets: 0, totalBookings: 0, totalShowtimes: 0, occupancyRate: 0 },
    byMovie: [],
    byCinema: [],
    byDate: [],
  };

  const kpis = [
    { label: 'Tổng doanh thu', value: formatVnd(summary.overview.totalRevenue), icon: DollarSign },
    { label: 'Số vé đã bán', value: summary.overview.totalTickets, icon: Ticket },
    { label: 'Tỉ lệ lấp đầy', value: `${summary.overview.occupancyRate}%`, icon: Percent },
    { label: 'Tổng suất chiếu', value: summary.overview.totalShowtimes, icon: Calendar },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Bảng điều khiển thống kê</h1>
        <p className="text-sm text-slate-600">
          Doanh thu, số vé bán và tỉ lệ lấp đầy theo phim, theo rạp và theo thời gian
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map(({ label, value, icon: Icon }) => (
          <Card key={label} className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">{label}</span>
              <Icon className="h-4 w-4 text-rose-600" aria-hidden="true" />
            </div>
            <p className="mt-2 text-2xl font-bold text-slate-900">{value}</p>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="mb-4 text-base font-semibold text-slate-900">Doanh thu theo phim</h2>
          {summary.byMovie.length === 0 ? (
            <p className="py-12 text-center text-sm text-slate-500">Chưa có dữ liệu đặt vé</p>
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={summary.byMovie}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="title" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip formatter={(val) => formatVnd(val)} />
                  <Bar dataKey="revenue" name="Doanh thu" fill="#e11d48" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card className="p-5">
          <h2 className="mb-4 text-base font-semibold text-slate-900">Doanh thu theo cụm rạp</h2>
          {summary.byCinema.length === 0 ? (
            <p className="py-12 text-center text-sm text-slate-500">Chưa có dữ liệu đặt vé</p>
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={summary.byCinema}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip formatter={(val) => formatVnd(val)} />
                  <Bar dataKey="revenue" name="Doanh thu" fill="#0f172a" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
