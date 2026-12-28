// Ícono del menú, de Inicio y de los títulos de las fichas. Diseño propio de Inmobiliaria (26/12/2026, Walter: "dejar
// atrás el diseño parecido a Automotora"): en vez de los dibujos 3D de Pfaffen (los mismos de Automotora), íconos a dos
// tonos de Phosphor (MIT), cada uno con su color. Se sigue llamando con `src` ("/icons/panel/<nombre>.png") o con
// `nombre`, así ninguna pantalla cambia: las rutas de public/icons/panel se traducen acá. Cualquier otra imagen (el logo
// de la empresa) sale con <img> como antes.
export type NombreIconoPanel =
  | "alertas"
  | "autorizaciones"
  | "ayuda"
  | "calendario"
  | "categorias-empleados"
  | "clientes"
  | "cobros"
  | "comisiones"
  | "configuracion"
  | "contenido-sitio"
  | "convenio"
  | "consignaciones"
  | "correos"
  | "cotizaciones"
  | "dashboard"
  | "dormidos"
  | "errores"
  | "expedientes"
  | "facturacion"
  | "financiaciones"
  | "finanzas"
  | "gestoria"
  | "infracciones"
  | "instagram"
  | "leads"
  | "liquidaciones"
  | "liquidador-sueldos"
  | "marketing"
  | "mensajes"
  | "mi-dia"
  | "messenger"
  | "mi-espacio"
  | "mi-perfil"
  | "mis-ventas"
  | "nps"
  | "oportunidades"
  | "papelera"
  | "pedidos"
  | "peritajes"
  | "postulaciones"
  | "postventa"
  | "reclamos"
  | "recontactos"
  | "registro-cambios"
  | "reportes"
  | "rodi"
  | "senas"
  | "service"
  | "stock"
  | "sugerencias"
  | "taller"
  | "tareas-leads"
  | "telefonos"
  | "tesoreria"
  | "ventas"
  | "visitas"
  | "whatsapp";

import type { Icon } from "@phosphor-icons/react";
import {
  AddressBook, ArrowsClockwise, Bank, Bell, Calculator, CalendarCheck, CalendarDots, ChartBar, ChartPieSlice, ChatCircleText,
  ChatsCircle, ChatTeardropDots, ClipboardText, CreditCard, FolderOpen, Gauge, GearSix, Globe, HandCoins, Handshake, HouseLine,
  InstagramLogo, Key, ListChecks, Megaphone, MessengerLogo, Money, Percent, Phone, Receipt, Ruler, ShieldCheck, SquaresFour,
  SunHorizon, Trash, Trophy, UserCircle, UserFocus, Users, Vault, WarningCircle, WhatsappLogo, Wrench, Car, Lightbulb, Star,
} from "@phosphor-icons/react/dist/ssr";

// Tonos de la paleta de Inmobiliaria (app/inmo-identidad.css). Cada ícono tiene uno fijo: así se reconocen de un vistazo.
const T = { verde: "#1F7A63", ladrillo: "#C0562F", bronce: "#A87B2F", azul: "#3B6EA8", ciruela: "#8A4F7D", pizarra: "#4F5D57" } as const;

const ICONOS: Record<string, [Icon, string]> = {
  dashboard: [SquaresFour, T.verde], "mi-dia": [SunHorizon, T.bronce], "mi-espacio": [SquaresFour, T.verde],
  leads: [UserFocus, T.ladrillo], oportunidades: [ChatsCircle, T.ciruela], "tareas-leads": [ListChecks, T.verde], recontactos: [ArrowsClockwise, T.azul],
  dormidos: [ArrowsClockwise, T.pizarra], clientes: [AddressBook, T.azul], telefonos: [Phone, T.verde],
  calendario: [CalendarDots, T.azul], visitas: [CalendarCheck, T.azul],
  cotizaciones: [Receipt, T.bronce], senas: [HandCoins, T.bronce], ventas: [Handshake, T.verde], "mis-ventas": [Trophy, T.bronce],
  financiaciones: [Bank, T.azul], consignaciones: [HouseLine, T.verde], stock: [HouseLine, T.verde], peritajes: [Ruler, T.ciruela],
  convenio: [Key, T.bronce], marketing: [Megaphone, T.ladrillo], finanzas: [ChartPieSlice, T.verde], tesoreria: [Vault, T.pizarra],
  cobros: [Money, T.verde], facturacion: [CreditCard, T.azul], comisiones: [Percent, T.bronce], liquidaciones: [Calculator, T.pizarra],
  "liquidador-sueldos": [Calculator, T.pizarra], reportes: [ChartBar, T.azul], expedientes: [FolderOpen, T.bronce],
  autorizaciones: [ShieldCheck, T.verde], gestoria: [ClipboardText, T.pizarra], papelera: [Trash, T.pizarra], alertas: [Bell, T.ladrillo],
  errores: [WarningCircle, T.ladrillo], mensajes: [ChatCircleText, T.ladrillo], rodi: [ChatTeardropDots, T.ciruela],
  "contenido-sitio": [Globe, T.ciruela], configuracion: [GearSix, T.pizarra], "mi-perfil": [UserCircle, T.pizarra],
  "categorias-empleados": [Users, T.pizarra], ayuda: [Lightbulb, T.bronce], nps: [Star, T.bronce], sugerencias: [Lightbulb, T.bronce],
  reclamos: [WarningCircle, T.ladrillo], postventa: [Handshake, T.azul], service: [Wrench, T.pizarra], taller: [Wrench, T.pizarra],
  infracciones: [WarningCircle, T.ladrillo], pedidos: [ClipboardText, T.azul], postulaciones: [Users, T.ciruela], "registro-cambios": [ClipboardText, T.pizarra],
  correos: [ChatCircleText, T.azul], "mi-auto": [Car, T.pizarra], gauge: [Gauge, T.verde],
  whatsapp: [WhatsappLogo, "#16A34A"], instagram: [InstagramLogo, "#D62976"], messenger: [MessengerLogo, "#2E6BF2"],
};

const MEDIDAS = { xs: "w-3.5 h-3.5", sm: "w-4 h-4", md: "w-5 h-5", lg: "w-6 h-6", xl: "w-9 h-9" } as const;

/** Nombre del ícono si la ruta es uno de public/icons/panel. */
function nombreDeRuta(url: string): string | null {
  const m = /^\/icons\/panel\/([a-z0-9-]+)\.png$/.exec(url);
  return m ? m[1] : null;
}

export default function IconoPanel({ src, nombre, medida, className = "", alt = "" }: { src?: string; nombre?: NombreIconoPanel; medida?: keyof typeof MEDIDAS; className?: string; alt?: string }) {
  const url = src ?? `/icons/panel/${nombre}.png`;
  const tamano = medida ? `${MEDIDAS[medida]} shrink-0 ` : nombre && !className ? `${MEDIDAS.sm} shrink-0 ` : "";
  const clave = nombreDeRuta(url);
  const icono = clave ? ICONOS[clave] : undefined;
  if (icono) {
    const [Dibujo, color] = icono;
    // El color va en una variable: el menú oscuro lo aclara (app/inmo-identidad.css, .ico-inmo).
    return (
      <Dibujo
        weight="duotone"
        role={alt ? "img" : undefined}
        aria-label={alt || undefined}
        aria-hidden={alt ? undefined : true}
        className={`ico-inmo ${tamano}${className}`}
        style={{ "--ico": color } as React.CSSProperties}
      />
    );
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={url} alt={alt} aria-hidden={alt ? undefined : true} className={`${tamano}object-contain ${className}`} />;
}
