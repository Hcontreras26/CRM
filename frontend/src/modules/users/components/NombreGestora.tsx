import useUsuariosYaNoTrabajan from '../hooks/useUsuariosYaNoTrabajan';

interface Props {
  id: number | null | undefined;
  nombre: string | null | undefined;
  className?: string;
}

/**
 * Nombre de quien lleva una venta o un prospecto. En gris si ya no trabaja
 * en la empresa (CRM#1431/CRM-ISEIE#1022) — su ficha sigue mostrando su
 * nombre, nada se reasigna, solo cambia cómo se ve.
 */
export default function NombreGestora({ id, nombre, className = '' }: Props) {
  const yaNoTrabajan = useUsuariosYaNoTrabajan();
  if (!nombre) return null;
  const yaNoTrabaja = id != null && yaNoTrabajan.has(Number(id));
  if (!yaNoTrabaja) return <span className={className}>{nombre}</span>;
  return (
    <span className={`text-muted-foreground ${className}`} title="Ya no trabaja aquí">
      {nombre}
    </span>
  );
}

