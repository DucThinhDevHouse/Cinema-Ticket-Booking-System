import { Minus, Plus } from 'lucide-react';
import { formatVnd } from '@cinema/shared';
import { Button } from '@/components/ui/Button.jsx';

export function ConcessionSelector({
  concessions = [],
  quantities = {},
  onChangeQuantity,
}) {
  if (concessions.length === 0) {
    return (
      <p className="text-sm text-slate-500">
        Hiện chưa có combo bắp nước nào khả dụng cho rạp này.
      </p>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      {concessions.map((item) => {
        const qty = quantities[item.id] ?? 0;
        return (
          <div
            key={item.id}
            className="flex gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs"
          >
            {item.imageUrl && (
              <img
                src={item.imageUrl}
                alt={item.name}
                width={72}
                height={72}
                loading="lazy"
                className="h-20 w-20 shrink-0 rounded-lg object-cover"
              />
            )}
            <div className="flex min-w-0 flex-1 flex-col">
              <h4 className="text-sm font-semibold text-slate-900">{item.name}</h4>
              <p className="mt-0.5 line-clamp-2 text-xs text-slate-500">
                {item.description}
              </p>
              <div className="mt-auto flex items-center justify-between pt-3">
                <span className="text-sm font-bold text-rose-700">
                  {formatVnd(item.price)}
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-8 w-8"
                    disabled={qty <= 0}
                    aria-label={`Giảm số lượng ${item.name}`}
                    onClick={() => onChangeQuantity(item.id, qty - 1)}
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </Button>
                  <span
                    className="w-6 text-center text-sm font-semibold"
                    aria-live="polite"
                  >
                    {qty}
                  </span>
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-8 w-8"
                    disabled={qty >= 20}
                    aria-label={`Tăng số lượng ${item.name}`}
                    onClick={() => onChangeQuantity(item.id, qty + 1)}
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
