import { FranjaCifras, CifraFranja } from '@/shared/components/ui/FranjaCifras';

import { euros as importe } from '@/shared/lib/format';
/**
 * Las cuatro cifras de la pantalla de Clientes.
 *
 * Son el espejo de las de Prospectos —la misma tarjeta y la misma fila— con lo
 * que se pregunta aquí: cuánta gente ha comprado y cómo va el dinero.
 *
 * Aquí había tres recuadros hechos a mano, con su propio tamaño de letra y sus
 * colores sueltos (`text-success`, `text-warning`), que no se parecían a
 * los de Prospectos. Los números son los mismos; lo que cambia es que ahora son
 * la misma pieza.
 *
 * LAS CUATRO SALEN DE LA MISMA LISTA que la tabla, así que responden a los
 * filtros igual que ella. No se mezclan con las de cobros —que son del proyecto
 * entero— porque entonces unas dirían una cosa y otras otra sin avisar.
 */

function euros(n: number): string {
  // Con centimos: facturado, cobrado y pendiente tienen que cuadrar al centimo.
  // Cifras grandes: «19.550 €», con céntimos solo si los hay (rediseño #1441).
  return importe(n || 0);
}

export default function CifrasClientes({
  totalClientes, facturado, cobrado, pendiente,
}: {
  totalClientes: number;
  facturado: number;
  cobrado: number;
  pendiente: number;
}) {
  // Sin clientes no se pinta una fila de ceros, igual que en Prospectos.
  if (totalClientes === 0) return null;

  const pctCobrado = facturado > 0 ? Math.round((cobrado / facturado) * 100) : 0;

  return (
    // Rediseño #1441: en una franja de borde a borde, sin tarjetas.
    // `data-recorrido`: el paso «Las cifras» del recorrido de Clientes (#941).
    <div data-recorrido="clientes-cifras">
    <FranjaCifras etiqueta="Las cifras de los clientes">
      <CifraFranja
        titulo="Clientes"
        cifra={totalClientes}
        detalle="Con los filtros puestos"
      />
      <CifraFranja
        titulo="Facturado"
        cifra={euros(facturado)}
        detalle="Lo vendido a estos clientes"
      />
      <CifraFranja
        titulo="Cobrado"
        cifra={euros(cobrado)}
        detalle={facturado > 0 ? `${pctCobrado}% de lo facturado` : 'Todavía nada'}
      />
      <CifraFranja
        titulo="Pendiente"
        cifra={euros(pendiente)}
        detalle={pendiente > 0 ? `${100 - pctCobrado}% sin cobrar` : 'Todo al día'}

      />
    </FranjaCifras>
    </div>
  );
}
