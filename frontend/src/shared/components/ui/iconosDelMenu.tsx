// Los iconos del menú del rediseño (#1441). Desde la pasada 2 son de Phosphor, en
// `regular`, como el resto del CRM (regla 10: una sola familia y un solo grosor):
// antes eran un dibujo propio de trazo 1,8 y el menú no se parecía a los botones de
// al lado. Se mantienen los nombres para que el menú y la barra de abajo no cambien.
// Se usan como los de Phosphor (`size`, `className`); `weight` se acepta y no hace
// nada: el menú va siempre en `regular`.
import type { ComponentType, SVGProps } from 'react';
import {
  Tray, WhatsappLogo, CheckSquare, UserPlus, ChartLineUp, Users, CreditCard, GraduationCap,
  Package, Certificate, CurrencyEur, Note, Megaphone, List, ChartBar, GearSix, Plug, Question,
  Bell, Plus, Link, MagnifyingGlass, UserCheck, IdentificationBadge, ChalkboardTeacher, BookOpenText, Target,
} from '@phosphor-icons/react';
import type { IconProps } from '@phosphor-icons/react';

type Props = Omit<SVGProps<SVGSVGElement>, 'ref'> & { size?: number | string; weight?: string };

function icono(nombre: string, Base: ComponentType<IconProps>) {
  const Icono = ({ size = 16, weight: _weight, ...resto }: Props) => (
    <Base size={size} weight="regular" aria-hidden="true" {...(resto as IconProps)} />
  );
  Icono.displayName = nombre;
  return Icono;
}

export const IconoHoy = icono('IconoHoy', Tray);
export const IconoWhatsApp = icono('IconoWhatsApp', WhatsappLogo);
export const IconoTareas = icono('IconoTareas', CheckSquare);
export const IconoProspectos = icono('IconoProspectos', UserPlus);
export const IconoVentas = icono('IconoVentas', ChartLineUp);
export const IconoPersonas = icono('IconoPersonas', Users);
export const IconoCobros = icono('IconoCobros', CreditCard);
export const IconoAlumnos = icono('IconoAlumnos', GraduationCap);
export const IconoCatalogo = icono('IconoCatalogo', Package);
export const IconoDiploma = icono('IconoDiploma', Certificate);
export const IconoDinero = icono('IconoDinero', CurrencyEur);
export const IconoNota = icono('IconoNota', Note);
export const IconoCampana = icono('IconoCampana', Megaphone);
export const IconoVista = icono('IconoVista', List);
export const IconoInformes = icono('IconoInformes', ChartBar);
export const IconoAjustes = icono('IconoAjustes', GearSix);
export const IconoConexion = icono('IconoConexion', Plug);
export const IconoAyuda = icono('IconoAyuda', Question);
export const IconoAvisos = icono('IconoAvisos', Bell);
export const IconoMas = icono('IconoMas', Plus);
export const IconoLink = icono('IconoLink', Link);
export const IconoBuscar = icono('IconoBuscar', MagnifyingGlass);
// Pasada 3: ninguna entrada del menú repite icono (antes Tutores y Mi campus,
// Clientes y Pagos y equipo, Cursos de Moodle y Productos, Anuncios e Informes).
export const IconoClientes = icono('IconoClientes', UserCheck);
export const IconoEquipo = icono('IconoEquipo', IdentificationBadge);
export const IconoTutores = icono('IconoTutores', ChalkboardTeacher);
export const IconoCursos = icono('IconoCursos', BookOpenText);
export const IconoAnuncios = icono('IconoAnuncios', Target);
