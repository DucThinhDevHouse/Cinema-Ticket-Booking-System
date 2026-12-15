import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Lock, Unlock } from 'lucide-react';
import { apiRequest } from '@/lib/apiClient.js';
import { Card } from '@/components/ui/Card.jsx';
import { Button } from '@/components/ui/Button.jsx';
import { Badge } from '@/components/ui/Badge.jsx';

export default function AdminUsersPage() {
  const qc = useQueryClient();

  const { data: usersRes, isLoading } = useQuery({
    queryKey: ['admin-users'],
    queryFn: () => apiRequest('/users?pageSize=50'),
  });

  const updateUser = useMutation({
    mutationFn: ({ id, body }) => apiRequest(`/users/${id}`, { method: 'PATCH', body }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-users'] }),
  });

  const users = usersRes?.data ?? [];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">Quản lý Người dùng</h1>
      <Card className="p-5">
        {isLoading ? (
          <p className="text-sm text-slate-500">Đang tải danh sách người dùng...</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-2 pr-4">Họ tên</th>
                  <th className="py-2 pr-4">Email</th>
                  <th className="py-2 pr-4">Vai trò</th>
                  <th className="py-2 pr-4">Trạng thái</th>
                  <th className="py-2 text-right">Khóa / Mở khóa</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="py-2.5 pr-4 font-medium">{u.fullName}</td>
                    <td className="py-2.5 pr-4">{u.email}</td>
                    <td className="py-2.5 pr-4">
                      <select
                        className="rounded border border-slate-300 px-2 py-1 text-xs"
                        value={u.role}
                        onChange={(e) =>
                          updateUser.mutate({ id: u.id, body: { role: e.target.value } })
                        }
                      >
                        <option value="customer">customer</option>
                        <option value="staff">staff</option>
                        <option value="manager">manager</option>
                        <option value="admin">admin</option>
                      </select>
                    </td>
                    <td className="py-2.5 pr-4">
                      {u.isLocked ? (
                        <Badge className="bg-rose-100 text-rose-700">Đã khóa</Badge>
                      ) : (
                        <Badge className="bg-emerald-100 text-emerald-700">Hoạt động</Badge>
                      )}
                    </td>
                    <td className="py-2.5 text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          updateUser.mutate({ id: u.id, body: { isLocked: !u.isLocked } })
                        }
                      >
                        {u.isLocked ? (
                          <Unlock className="h-4 w-4 text-emerald-600" />
                        ) : (
                          <Lock className="h-4 w-4 text-rose-600" />
                        )}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
