import type { Faixa, PosicaoFaixa } from '@/lib/bdi';
import { fmt } from '@/lib/bdi';
import { cn } from '@/lib/utils';

interface Props {
  valor: number;
  faixa: Faixa;
  posicao: PosicaoFaixa;
  compacto?: boolean;
}

/** Barra horizontal com a faixa do TCU (1º quartil → 3º quartil), média e valor atual. */
export function FaixaBar({ valor, faixa, posicao, compacto }: Props) {
  const span = Math.max(faixa.max - faixa.min, 0.01);
  const lo = Math.max(0, faixa.min - span * 0.6);
  const hi = faixa.max + span * 0.6;
  const pct = (v: number) => `${Math.min(100, Math.max(0, ((v - lo) / (hi - lo)) * 100))}%`;
  const cor = posicao === 'dentro' ? 'bg-success' : posicao === 'acima' ? 'bg-destructive' : 'bg-warning';

  return (
    <div className={cn('w-full', compacto ? 'pt-1' : 'pt-2')}>
      <div className={cn('relative rounded-full bg-muted', compacto ? 'h-1.5' : 'h-2.5')}>
        <div className="absolute inset-y-0 rounded-full bg-success/25" style={{ left: pct(faixa.min), right: `calc(100% - ${pct(faixa.max)})` }} />
        <div className="absolute inset-y-[-2px] w-px bg-success/70" style={{ left: pct(faixa.med) }} />
        {Number.isFinite(valor) && (
          <div
            className={cn('absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-background', cor, compacto ? 'h-3 w-3' : 'h-4 w-4')}
            style={{ left: pct(valor) }}
            title={`${fmt(valor)}%`}
          />
        )}
      </div>
      {!compacto && (
        <div className="relative mt-1 h-4 text-[10px] text-muted-foreground tabular-nums">
          <span className="absolute -translate-x-1/2" style={{ left: pct(faixa.min) }}>{fmt(faixa.min)}</span>
          <span className="absolute -translate-x-1/2" style={{ left: pct(faixa.max) }}>{fmt(faixa.max)}</span>
        </div>
      )}
    </div>
  );
}
