import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { apiRequest } from '@/lib/apiClient.js';
import { Card } from '@/components/ui/Card.jsx';
import { Input } from '@/components/ui/Input.jsx';
import { Button } from '@/components/ui/Button.jsx';

const formatVnd = (n) =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(n ?? 0);

export default function AdminPricingConcessionsPage() {
  const qc = useQueryClient();
  const [ruleForm, setRuleForm] = useState({ name: '', seatType: 'standard', format: '2D', basePrice: 85000 });
  const [comboForm, setComboForm] = useState({ name: '', description: '', price: 79000, category: 'combo' });

  const { data: rulesRes } = useQuery({
    queryKey: ['price-rules'],
    queryFn: () => apiRequest('/price-rules'),
  });
  const { data: combosRes } = useQuery({
    queryKey: ['concessions'],
    queryFn: () => apiRequest('/concessions'),
  });

  const createRule = useMutation({
    mutationFn: (body) => apiRequest('/price-rules', { method: 'POST', body }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['price-rules'] });
      setRuleForm({ name: '', seatType: 'standard', format: '2D', basePrice: 85000 });
    },
  });

  const createCombo = useMutation({
    mutationFn: (body) => apiRequest('/concessions', { method: 'POST', body }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['concessions'] });
      setComboForm({ name: '', description: '', price: 79000, category: 'combo' });
    },
  });

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">Bảng giá vé & Combo bắp nước</h1>

      <Card className="p-5">
        <h2 className="mb-4 text-lg font-semibold">Cấu hình bảng giá</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createRule.mutate({ ...ruleForm, basePrice: Number(ruleForm.basePrice) });
          }}
          className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5"
        >
          <Input
            placeholder="Tên quy tắc giá"
            required
            value={ruleForm.name}
            onChange={(e) => setRuleForm({ ...ruleForm, name: e.target.value })}
          />
          <select
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            value={ruleForm.seatType}
            onChange={(e) => setRuleForm({ ...ruleForm, seatType: e.target.value })}
          >
            <option value="standard">Ghế thường</option>
            <option value="vip">Ghế VIP</option>
            <option value="couple">Ghế đôi</option>
          </select>
          <select
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            value={ruleForm.format}
            onChange={(e) => setRuleForm({ ...ruleForm, format: e.target.value })}
          >
            <option value="2D">2D</option>
            <option value="3D">3D</option>
            <option value="IMAX">IMAX</option>
          </select>
          <Input
            type="number"
            placeholder="Giá cơ bản"
            value={ruleForm.basePrice}
            onChange={(e) => setRuleForm({ ...ruleForm, basePrice: e.target.value })}
          />
          <Button type="submit"><Plus className="mr-1 h-4 w-4" /> Thêm giá</Button>
        </form>

        <div className="divide-y divide-slate-100 text-sm">
          {(rulesRes?.data ?? []).map((r) => (
            <div key={r.id} className="flex items-center justify-between py-2.5">
              <div>
                <p className="font-medium">{r.name}</p>
                <p className="text-xs text-slate-500">{r.seatType} · {r.format || 'Mọi định dạng'}</p>
              </div>
              <span className="font-semibold text-rose-600">{formatVnd(r.basePrice)}</span>
            </div>
          ))}
        </div>
      </Card>

      <Card className="p-5">
        <h2 className="mb-4 text-lg font-semibold">Combo bắp nước</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createCombo.mutate({ ...comboForm, price: Number(comboForm.price) });
          }}
          className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
        >
          <Input
            placeholder="Tên combo"
            required
            value={comboForm.name}
            onChange={(e) => setComboForm({ ...comboForm, name: e.target.value })}
          />
          <Input
            placeholder="Mô tả"
            required
            value={comboForm.description}
            onChange={(e) => setComboForm({ ...comboForm, description: e.target.value })}
          />
          <Input
            type="number"
            placeholder="Giá (VND)"
            value={comboForm.price}
            onChange={(e) => setComboForm({ ...comboForm, price: e.target.value })}
          />
          <Button type="submit"><Plus className="mr-1 h-4 w-4" /> Thêm combo</Button>
        </form>

        <div className="divide-y divide-slate-100 text-sm">
          {(combosRes?.data ?? []).map((c) => (
            <div key={c.id} className="flex items-center justify-between py-2.5">
              <div>
                <p className="font-medium">{c.name}</p>
                <p className="text-xs text-slate-500">{c.description}</p>
              </div>
              <span className="font-semibold text-rose-600">{formatVnd(c.price)}</span>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
