import { TrendUp, TrendDown } from '@phosphor-icons/react';
import { cn } from '@/shared/lib/utils';
import useCountUp from '@/shared/hooks/useCountUp';
import { CifraFranja } from './FranjaCifras';

/**
 * KpiCard - la cifra de las pantallas de antes del rediseño.
 *
 * Desde la pasada 2 (G1) pinta por dentro `CifraFranja`, la de Hoy: etiqueta,
 * número y, debajo, la tendencia en su tono. Sin borde, sin caja y sin icono.
 * Se conserva la firma para no tocar las pantallas que la usan.
 *
 * props:
 *  - icon, iconBg, tone: se aceptan y ya no pintan nada
 *  - label: etiqueta superior
 *  - value: valor formateado (string) — sin animación
 *  - numericValue: número crudo — habilita animación count-up
 *  - format: función (n) => string para formatear el número animado
 *  - badge: texto de la tendencia (opcional)
 *  - badgeColor: clases de color del texto de la tendencia
 *  - trend: 'up' | 'down'
 */
function AnimatedValue({ numericValue, format }) {
  const animated = useCountUp(numericValue);
  return <>{format ? format(animated) : Math.round(animated)}</>;
}

export default function KpiCard({
  icon: _Icon,
  iconBg: _iconBg = null,
  label,
  value = null,
  numericValue = undefined,
  format = null,
  badge = null,
  // Por defecto, el tono de «va bien». Con tokens: una sola definicion que
  // ya vale para claro y para oscuro.
  badgeColor = 'text-success',
  trend = 'up',
  className = '',
  tone: _tone = null,
}) {
  const TrendIcon = trend === 'up' ? TrendUp : TrendDown;
  const showBadge = badge && badge !== '--';
  const useAnimation = typeof numericValue === 'number' && Number.isFinite(numericValue);
  return (
    <CifraFranja
      className={className}
      titulo={label}
      cifra={useAnimation ? <AnimatedValue numericValue={numericValue} format={format} /> : value}
      detalle={showBadge ? (
        // Solo el color del texto, sin píldora de fondo.
        <span className={cn('inline-flex items-center gap-1 font-medium', badgeColor, 'bg-transparent')}>
          <TrendIcon size={12} aria-hidden="true" />
          {badge}
        </span>
      ) : undefined}
    />
  );
}
