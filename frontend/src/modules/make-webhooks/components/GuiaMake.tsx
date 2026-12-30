import PasoAPaso, { EnlaceFuera, Ruta } from '@/shared/components/ui/PasoAPaso';

/**
 * El paso a paso de un conector de Make (#1279): de la lista, para empezar, y
 * del detalle, donde están la URL y el secreto. Sustituye a las cinco líneas
 * que había en el detalle, que no decían cómo se pasa de Pruebas a Activo.
 */
export default function GuiaMake({ abiertoAlEmpezar = false }: { abiertoAlEmpezar?: boolean }) {
  return (
    <PasoAPaso
      id="make"
      abiertoAlEmpezar={abiertoAlEmpezar}
      que={<>Un conector de Make es una dirección del CRM a la que un escenario de Make manda prospectos (de Facebook Lead Ads, de un formulario de Elementor, de una hoja de cálculo…). Primero se prueba en <strong>Pruebas</strong>, que solo guarda lo que llega para ver qué trae; en <strong>Activo</strong> crea los prospectos.</>}
      pasos={[
        <>Aquí, en la lista de Make, pulsa <Ruta>Nuevo conector</Ruta> y entra en él. Nace en <Ruta>Pruebas</Ruta>.</>,
        <>En <EnlaceFuera href="https://www.make.com/">make.com</EnlaceFuera>, abre el escenario que recibe los formularios y añade al final el módulo <Ruta>HTTP › Make a request</Ruta>.</>,
        <>En ese módulo: <Ruta>URL</Ruta> = la <Ruta>URL del webhook</Ruta> de este conector (botón de copiar); <Ruta>Method</Ruta> = <code>POST</code>; en <Ruta>Headers</Ruta>, una cabecera <code>X-Make-Secret</code> con el <Ruta>Secret</Ruta> de este conector.</>,
        <><Ruta>Body type</Ruta> = <Ruta>Raw</Ruta>, <Ruta>Content type</Ruta> = <Ruta>JSON (application/json)</Ruta>, y en el cuerpo los datos del formulario (nombre, correo, teléfono, curso… y la asesora si la trae).</>,
        <>En Make pulsa <Ruta>Run once</Ruta> y manda un formulario de prueba. Vuelve aquí: en el detalle sale lo que ha llegado.</>,
        <>En <Ruta>Mapeo de campos CRM ← Make</Ruta>, di qué dato de Make va a cada campo del CRM y pulsa <Ruta>Guardar</Ruta>.</>,
        <>Cambia el modo a <Ruta>Activo</Ruta> y, en Make, activa el escenario.</>,
      ]}
      alGuardar={<>En Pruebas cada envío solo se guarda, para mirarlo. En Activo, cada envío crea un prospecto en este campus con el mapeo guardado, se reparte a una gestora y le llega el aviso. El secreto se puede rotar (la flecha); entonces hay que cambiarlo también en Make.</>}
      comprobar={<>Arriba del detalle se cuentan los recibidos, los prospectos creados y los errores. Con el conector en Activo, manda un formulario de prueba: «leads creados» sube y el prospecto sale en Prospectos. Si sube «errores», abre el último envío para ver por qué.</>}
    />
  );
}
