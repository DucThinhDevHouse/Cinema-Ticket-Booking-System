import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Users } from 'lucide-react';
import { formatDateVi, formatTimeVi } from '@cinema/shared';
import { listShowtimeAttendees, listStaffShowtimes } from '@/lib/paymentApi.js';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card.jsx';
import { Alert, Badge } from '@/components/ui/Badge.jsx';

export default function StaffAttendeesPage() {
  const [selectedShowtimeId, setSelectedShowtimeId] = useState(null);

  const {
    data: showtimes = [],
    isLoading: loadingShowtimes,
    isError: showtimeError,
    error: showtimeErrObj,
  } = useQuery({
    queryKey: ['staff-showtimes'],
    queryFn: listStaffShowtimes,
  });

  useEffect(() => {
    if (showtimes.length > 0 && !selectedShowtimeId) {
      setSelectedShowtimeId(showtimes[0].showtimeId);
    }
  }, [showtimes, selectedShowtimeId]);

  const {
    data: attendeeData,
    isLoading: loadingAttendees,
    isError,
    error,
  } = useQuery({
    queryKey: ['showtime-attendees', selectedShowtimeId],
    queryFn: () => listShowtimeAttendees(selectedShowtimeId),
    enabled: Boolean(selectedShowtimeId),
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <Users className="h-6 w-6 text-rose-600" aria-hidden="true" />
        <h1 className="text-2xl font-bold text-slate-900">Danh sách khán giả theo suất chiếu</h1>
      </div>

      {showtimeError && <Alert variant="error">{showtimeErrObj?.message}</Alert>}

      <Card>
        <CardHeader>
          <CardTitle>Chọn suất chiếu thuộc cụm rạp của bạn</CardTitle>
          <p className="mt-1 text-xs text-slate-500">
            Chỉ hiển thị các suất chiếu thuộc phạm vi cụm rạp được phân công (bảo vệ bằng scopeToCinema).
          </p>
        </CardHeader>
        <CardContent>
          {loadingShowtimes ? (
            <p className="text-sm text-slate-600">Đang tải danh sách suất chiếu...</p>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {showtimes.map((st) => {
                const active = st.showtimeId === selectedShowtimeId;
                return (
                  <button
                    key={st.showtimeId}
                    type="button"
                    onClick={() => setSelectedShowtimeId(st.showtimeId)}
                    className={`cursor-pointer rounded-lg border p-4 text-left transition-colors ${
                      active
                        ? 'border-rose-600 bg-rose-50'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-slate-900">{st.movieTitle}</p>
                        <p className="text-xs text-slate-600">
                          {st.cinemaName} • {st.roomName} • {formatDateVi(st.showtimeStart)}, {formatTimeVi(st.showtimeStart)}
                        </p>
                      </div>
                      <Badge variant="default">
                        {st.checkedInCount}/{st.totalTickets} đã soát
                      </Badge>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {isError && <Alert variant="error">{error?.message}</Alert>}

      {attendeeData && (
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle>
                  {attendeeData.showtime.movieTitle} ({attendeeData.showtime.roomName})
                </CardTitle>
                <p className="mt-1 text-xs text-slate-500">
                  {attendeeData.showtime.cinemaName} • {formatDateVi(attendeeData.showtime.showtimeStart)}, {formatTimeVi(attendeeData.showtime.showtimeStart)}
                </p>
              </div>
              <Badge variant="success">
                Đã soát {attendeeData.showtime.checkedInCount} / {attendeeData.showtime.totalTickets} vé
              </Badge>
            </div>
          </CardHeader>
          <CardContent>
            {loadingAttendees ? (
              <p className="text-sm text-slate-600">Đang tải danh sách khán giả...</p>
            ) : attendeeData.attendees.length === 0 ? (
              <p className="text-sm text-slate-600">Chưa có khán giả nào đặt vé cho suất chiếu này.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-700">
                      <th className="py-2.5 pr-4 font-semibold">Ghế</th>
                      <th className="py-2.5 pr-4 font-semibold">Mã đặt chỗ</th>
                      <th className="py-2.5 pr-4 font-semibold">Khán giả</th>
                      <th className="py-2.5 pr-4 font-semibold">Email</th>
                      <th className="py-2.5 pr-4 font-semibold">Trạng thái</th>
                      <th className="py-2.5 font-semibold">Thời gian soát</th>
                    </tr>
                  </thead>
                  <tbody>
                    {attendeeData.attendees.map((att) => (
                      <tr key={att.ticketId} className="border-b border-slate-100">
                        <td className="py-3 pr-4 font-semibold">{att.seatCode}</td>
                        <td className="py-3 pr-4 font-mono text-xs">{att.bookingCode}</td>
                        <td className="py-3 pr-4">{att.customerName}</td>
                        <td className="py-3 pr-4 text-slate-600">{att.customerEmail}</td>
                        <td className="py-3 pr-4">
                          {att.checkedIn ? (
                            <Badge variant="success">Đã vào rạp</Badge>
                          ) : (
                            <Badge variant="default">Chưa soát</Badge>
                          )}
                        </td>
                        <td className="py-3 text-xs text-slate-600">
                          {att.checkedInAt
                            ? `${formatDateVi(att.checkedInAt)}, ${formatTimeVi(att.checkedInAt)}`
                            : 'Chưa soát'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
