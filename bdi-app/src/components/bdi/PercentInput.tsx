import { useEffect, useState } from 'react';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

interface Props {
  id?: string;
  value: number | null | undefined;
  onChange: (v: number) => void;
  className?: string;
  suffix?: string;
  disabled?: boolean;
  min?: number;
  max?: number;
  placeholder?: string;
  'aria-invalid'?: boolean;
}

const paraTexto = (v: number | null | undefined) =>
  v === null || v === undefined || !Number.isFinite(v) ? '' : String(v).replace('.', ',');

/** Campo numérico em pt-BR (aceita vírgula ou ponto como separador decimal). */
export function PercentInput({ id, value, onChange, className, suffix = '%', disabled, min, max, placeholder, ...rest }: Props) {
  const [texto, setTexto] = useState(paraTexto(value));

  useEffect(() => {
    const atual = parseFloat(texto.replace(',', '.'));
    if (atual !== value) {setTexto(paraTexto(value));}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  return (
    <div className={cn('relative', className)}>
      <Input
        id={id}
        inputMode="decimal"
        disabled={disabled}
        placeholder={placeholder}
        value={texto}
        aria-invalid={rest['aria-invalid']}
        className={cn('pr-8 text-right tabular-nums', rest['aria-invalid'] && 'border-destructive')}
        onChange={(e) => {
          const t = e.target.value.replace(/[^\d.,-]/g, '');
          setTexto(t);
          const n = parseFloat(t.replace(',', '.'));
          if (t === '' ) {onChange(0); return;}
          if (Number.isFinite(n)) {
            let v = n;
            if (min !== undefined) {v = Math.max(min, v);}
            if (max !== undefined) {v = Math.min(max, v);}
            onChange(v);
          }
        }}
        onBlur={() => setTexto(paraTexto(value))}
      />
      {suffix && <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">{suffix}</span>}
    </div>
  );
}
