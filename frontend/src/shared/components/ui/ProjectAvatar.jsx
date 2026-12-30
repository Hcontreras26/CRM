import { useState, useEffect } from 'react';
import { useOptionalTheme } from '@/contexts/ThemeContext';
import { getLocalLogo, getMarcaLocal } from '@/shared/lib/projectLogos';
import { avatarColorForName } from '@/shared/lib/ui';

/**
 * Las iniciales con las que se reconoce una marca sin logo.
 *
 * Casi todas empiezan por «IS» —ISECD, ISEF, ISSLOGG, ISAEG, ISEIH—, así que
 * coger las dos primeras letras las deja a todas igual: «IS, IS, IS». Se quita
 * ese prefijo común y se cogen las dos siguientes: EC, EF, SL, AE, EI. Cada una
 * distinta, y siguen siendo su nombre.
 */
export function inicialesDe(nombre = '') {
  if (!nombre) return '··';
  const limpio = String(nombre).trim();
  if (!limpio) return '··';
  const palabras = limpio.split(/\s+/).filter(Boolean);
  if (palabras.length > 1) {
    return (palabras[0][0] + palabras[1][0]).toUpperCase();
  }
  const sola = palabras[0].toUpperCase();
  const sinPrefijo = sola.length >= 4 && sola.startsWith('IS') ? sola.slice(2) : sola;
  return sinPrefijo.slice(0, 2);
}

const tonoDe = avatarColorForName;

/**
 * Resuelve la URL de la imagen del proyecto, soportando URLs externas (Cloudflare R2,
 * CDN, https://), rutas relativas de la API (/api/projects/:id/logo) y catálogo
 * local de logos por slug en /projects/.
 */
export function resolverLogoSrc(project, theme = 'light') {
  if (!project) return null;
  const url = project.logo_url;
  if (url) {
    if (/^https?:\/\//i.test(url)) return url;
    const base = (import.meta.env.BASE_URL || '/crm/').replace(/\/$/, '');
    if (url.startsWith('/')) {
      return url.startsWith(base) ? url : `${base}${url}`;
    }
    return `${base}/api/projects/${project.id}/logo`;
  }
  return getLocalLogo(project?.slug, theme);
}

/**
 * Lo que prueba el avatar, por orden: la marca local del campus (el símbolo en
 * cuadrado, que se lee a 24 px), luego su `logo_url` o el catálogo antiguo. Si
 * una no carga, se pasa a la siguiente; sin ninguna, las iniciales.
 */
export function fuentesDelAvatar(project, theme = 'light') {
  if (!project) return [];
  const fuentes = [getMarcaLocal(project.slug), resolverLogoSrc(project, theme)].filter(Boolean);
  return [...new Set(fuentes)];
}

/**
 * `soloIniciales`: sin logo, las iniciales aunque el proyecto tenga emoji. Lo usa
 * Configuración › Proyectos (Diego, #222: «un marcador con la inicial del campus»);
 * el menú lateral y el selector siguen enseñando el emoji.
 */
export function ProjectAvatar({ project, size = 'md', soloIniciales = false }) {
  // Fuera de ThemeProvider (una prueba suelta), claro por defecto.
  const theme = useOptionalTheme();

  // Cuántas fuentes han fallado ya: se enseña la siguiente.
  const [fallos, setFallos] = useState(0);
  // `tile`: 40 px, el hueco del icono en las filas de Configuración.
  // `xs`: 24 px, la marca de la cabecera del menú lateral (#1441).
  const dim = size === 'lg' ? 'w-12 h-12' : size === 'tile' ? 'w-10 h-10' : size === 'sm' ? 'w-7 h-7' : size === 'xs' ? 'w-6 h-6' : 'w-8 h-8';
  const imgSize = size === 'lg' ? 48 : size === 'tile' ? 40 : size === 'sm' ? 20 : size === 'xs' ? 18 : 24;

  useEffect(() => {
    setFallos(0);
  }, [project?.id, project?.logo_url, project?.slug]);

  // «Todos los proyectos» va primero: no es una marca, es una vista.
  if (project?.isAll) {
    return (
      <div className={`${dim} rounded-md bg-info-soft text-info-soft-foreground flex items-center justify-center flex-shrink-0 font-bold text-[11px]`}>
        ALL
      </div>
    );
  }

  const src = fuentesDelAvatar(project, theme)[fallos] || null;
  // La variante para el tema oscuro del catálogo antiguo (la de Psiko es blanca)
  // ya está hecha para ir sobre oscuro: con el fondo blanco de abajo no se veía
  // (#1441, cabecera del menú en oscuro). Las marcas nuevas van siempre en blanco.
  const varianteOscura = theme === 'dark' && src === getLocalLogo(project?.slug, 'dark')
    && getLocalLogo(project?.slug, 'dark') !== getLocalLogo(project?.slug, 'light');

  if (src) {
    return (
      // Azulejo blanco SIEMPRE, también en modo oscuro, con un aro fino: las
      // marcas son de tinta oscura o de color sobre blanco. Sin el fondo
      // desaparecen en el panel oscuro y queda un cuadro vacío.
      <span
        className={`${dim} rounded-md ${varianteOscura ? 'bg-transparent' : 'bg-white'} ring-1 ring-black/10 dark:ring-white/15 flex items-center justify-center overflow-hidden flex-shrink-0`}
        data-marca={src === getMarcaLocal(project?.slug) ? 'campus' : undefined}
      >
        <img
          src={src}
          alt=""
          width={imgSize}
          height={imgSize}
          loading="lazy"
          decoding="async"
          className="w-full h-full object-contain p-[3px]"
          key={src}
          // Si no carga —una web caída, una dirección cambiada o 404— se prueba
          // la siguiente fuente y, al final, las iniciales con su tono.
          onError={() => setFallos((n) => n + 1)}
        />
      </span>
    );
  }

  if (project?.emoji && !soloIniciales) {
    return (
      <div className={`${dim} rounded-md bg-primary/10 flex items-center justify-center flex-shrink-0 ${size === 'lg' ? 'text-[24px]' : size === 'tile' ? 'text-xl' : size === 'sm' ? 'text-[16px]' : 'text-[18px]'}`}>
        {project.emoji}
      </div>
    );
  }

  // Sin logo y sin emoji (o fallo al cargar imagen): marcador de iniciales con su color.
  return (
    <div
      className={`${dim} rounded-md ${tonoDe(project?.nombre)} flex items-center justify-center flex-shrink-0 font-bold ${size === 'lg' ? 'text-[16px]' : size === 'tile' ? 'text-[13px]' : size === 'sm' ? 'text-[10px]' : size === 'xs' ? 'text-[9px]' : 'text-[11px]'} tracking-tight`}
      title={project?.nombre || ''}
    >
      {inicialesDe(project?.nombre)}
    </div>
  );
}

/**
 * La dirección del logo de una EMPRESA (`invoice_issuers`): la de fuera tal
 * cual, la del logo subido al CRM (pública) con la base delante. Sin logo, null.
 */
export function resolverLogoEmpresa(empresa) {
  if (!empresa) return null;
  const url = String(empresa.logo_url || '').trim();
  const base = (import.meta.env.BASE_URL || '/crm/').replace(/\/$/, '');
  if (/^https?:\/\//i.test(url)) return url;
  if (url.startsWith('/')) return url.startsWith(base) ? url : `${base}${url}`;
  if (empresa.logo_subido) return `${base}/api/invoices/issuers/${empresa.id}/logo`;
  return null;
}

/**
 * La marca de una EMPRESA elegida en el selector (11/11): su logo si lo tiene
 * y, si no, su nombre corto («CEDIA») escrito. NUNCA el logo de uno de sus
 * campus: con CEDIA puesta, el menú enseñaba el de Fono Aprende.
 */
export function EmpresaAvatar({ empresa, size = 'md' }) {
  const [falloImagen, setFalloImagen] = useState(false);
  useEffect(() => { setFalloImagen(false); }, [empresa?.id, empresa?.logo_url]);
  // Ancho: el del nombre o el del logo, con tope. Plegado el menú (md), cabe en 48 px.
  const dim = size === 'lg'
    ? 'h-12 min-w-[3rem] max-w-[7.5rem]'
    : size === 'sm' ? 'h-7 min-w-[1.75rem] max-w-[3rem]' : 'h-8 min-w-[2rem] max-w-[3rem]';
  const src = resolverLogoEmpresa(empresa);
  const nombre = empresa?.nombreCorto || empresa?.nombre || '';

  if (src && !falloImagen) {
    return (
      <span
        className={`${dim} rounded-lg bg-white ring-1 ring-black/5 dark:ring-white/10 flex items-center justify-center overflow-hidden flex-shrink-0 px-1`}
        title={empresa?.nombre || nombre}
        data-marca="empresa"
      >
        <img
          src={src}
          alt={nombre}
          loading="lazy"
          decoding="async"
          className="h-full w-auto max-w-full object-contain p-[3px]"
          onError={() => setFalloImagen(true)}
        />
      </span>
    );
  }

  return (
    <div
      className={`${dim} ${size === 'lg' ? 'px-2' : 'px-1'} rounded-lg bg-primary text-primary-foreground flex items-center justify-center flex-shrink-0 font-bold tracking-tight truncate ${size === 'lg' ? 'text-[14px]' : 'text-[9px]'}`}
      title={empresa?.nombre || nombre}
      data-marca="empresa"
    >
      {nombre}
    </div>
  );
}

export default ProjectAvatar;
