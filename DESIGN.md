---
name: GoPalermo
description: Delivery hiperlocal de Palermo y Neiva con sabor de feria de barrio.
colors:
  burgundy: "#5e244e"
  signal-red: "#aa1c41"
  terracotta: "#e68457"
  cream: "#ffe8b4"
  warm-paper: "#fff8ec"
  ink: "#2a1022"
  mango: "#ffb703"
  leaf: "#2f7d5b"
  app-bg: "#f8f9fa"
typography:
  display:
    fontFamily: "Poppins, sans-serif"
    fontSize: "clamp(2.6rem, 5.6vw, 4.55rem)"
    fontWeight: 800
    lineHeight: 0.98
    letterSpacing: "-0.045em"
  body:
    fontFamily: "Poppins, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.7
  label:
    fontFamily: "Poppins, sans-serif"
    fontSize: "0.72rem"
    fontWeight: 700
    letterSpacing: "0.12em"
rounded:
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "22px"
  pill: "999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
  2xl: "48px"
  3xl: "64px"
components:
  button-primary:
    backgroundColor: "{colors.signal-red}"
    textColor: "{colors.cream}"
    rounded: "{rounded.pill}"
    padding: "0 22px"
    height: "48px"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    padding: "0 22px"
    height: "48px"
  chip-sticker:
    backgroundColor: "{colors.cream}"
    textColor: "{colors.burgundy}"
    rounded: "{rounded.pill}"
    padding: "4px 10px"
---

# Design System: GoPalermo

## Overview

**Creative North Star: "La feria de barrio"**

GoPalermo se ve como el letrero pintado de un local de barrio: borgoña profundo, crema cálida, terracota y destellos de mango. La interfaz operativa de la app es tranquila y funcional; las superficies persuasivas, como la portada, suben la energía con stickers, recibos, toldos y rutas punteadas.

El sistema mezcla dos registros. **Operate** (app, carrito, pedidos, perfil) prioriza escaneo y familiaridad. **Persuade** (portada) usa composición editorial, tipografía enorme y objetos gráficos con textura de imprenta. Ambos comparten la misma paleta y la misma Poppins.

**Key Characteristics:**
- Papel cálido en lugar de blanco frío en superficies públicas.
- Bordes de tinta de 2 px y sombras duras desplazadas, como calcomanías.
- Un solo momento de movimiento: el marquee de categorías y el flotar suave del collage del hero.
- Datos reales de la API; ningún testimonio ni cifra inventada.

## Colors

Paleta cálida y saturada, con el borgoña como ancla y el mango como chispa.

### Primary
- **Borgoña de feria** (`#5e244e`): navegación, fondos de cierre, textos de marca y bordes principales.
- **Rojo de aviso** (`#aa1c41`): acción primaria, acentos, precios y enlaces.
- **Terracota de letrero** (`#e68457`): sombras de stickers, detalles y la tarjeta de domiciliarios.

### Secondary
- **Mango de mercado** (`#ffb703`): foco, números de paso y pequeños destellos. Nunca ocupa una sección completa.
- **Verde de plaza** (`#2f7d5b`): estado abierto y la tarjeta de servicios.
- **Tintes de categoría** (`#ffd8c9`, `#d9f2e2`, `#efe1ff`, `#fff0c2`, `#cfead9`): fondos de tiles y tarjetas de audiencia; siempre con tinta oscura encima.

### Neutral
- **Papel cálido** (`#fff8ec`): fondo de la portada pública.
- **Tinta de imprenta** (`#2a1022`): texto principal, bordes y sombras duras.
- **Crema de recibo** (`#ffe8b4`): chips, botones secundarios y superficies destacadas.
- **Gris app** (`#f8f9fa`): fondo de las pantallas operativas.
- **Tintas de texto secundario** (`#4c3146`, `#5b3d52`, `#6a4b60`): párrafos y metadatos sobre papel o blanco.

### Named Rules
**La regla del mango.** El mango es una chispa: foco, un número, un detalle. Si aparece en superficies grandes, deja de ser chispa.
**La regla del borde de tinta.** En superficies persuasivas, los objetos importantes llevan borde de 2 px en tinta y sombra dura desplazada; el desenfoque suave se reserva para la app operativa.

## Typography

**Display Font:** Poppins 800 (con `sans-serif`)
**Body Font:** Poppins 400/500/600 (con `sans-serif`)

**Character:** Geométrica, amable y directa. La display se aprieta y se agranda; el cuerpo respira con interlineado 1.6–1.7.

### Hierarchy
- **Display** (800, `clamp(2.6rem, 5.6vw, 4.55rem)`, 0.98, -0.045em): titular del hero y cierre final.
- **Headline** (800, `clamp(1.8rem, 3.4vw, 2.6rem)`, 1.08, -0.035em): títulos de sección.
- **Title** (800, 17–19px, 1.15): nombres de comercios y tarjetas.
- **Body** (400/500, 13.5–16px, 1.6–1.7, máximo 62ch): párrafos y descripciones.
- **Label** (700/800, 10.5–12px, 0.12em, mayúsculas): kickers, tickets y metadatos.

### Named Rules
**La regla del titular único.** Una sola display por viewport; los títulos de sección bajan un escalón claro para que la jerarquía se lea de golpe.

## Layout

Contenedor de `min(1180px, calc(100% - 40px))`. Ritmo vertical de 48–64 px entre secciones. El hero es una grilla de dos columnas que se apila a 900 px. Las estadísticas van en un recibo de cuatro celdas que pasa a 2×2 en móvil. Las categorías son 5 columnas en escritorio, 3 en tablet y 2 en móvil. El contenido móvil usa 28 px de margen lateral.

## Elevation & Depth

Híbrido: la app operativa usa sombras suaves y difusas; la portada persuasiva usa sombras duras desplazadas, como papel pegado. El mapa y el cierre final usan profundidad tonal (gradientes y tramas), no vidrio decorativo.

### Shadow Vocabulary
- **Sticker** (`4px 4px 0 #2a1022`): botones y objetos que deben sentirse pegados.
- **Tarjeta de feria** (`6px 6px 0 rgba(42,16,34,0.16)`): tarjetas, pasos y audiencias.
- **App suave** (`0 1px 3px rgba(0,0,0,0.05)`): tarjetas operativas existentes.

## Shapes

Esquinas generosas: 16–26 px en tarjetas, píldoras completas en botones y chips. Bordes de tinta de 2 px, líneas punteadas para separar secciones de recibo, y geometría circular para stickers y pines.

## Components

### Buttons
- **Shape:** píldora completa, alto mínimo 48 px.
- **Primary:** rojo de aviso con crema, sombra dura de 4 px en tinta; hover desplaza -2 px y sube la sombra a 6 px.
- **Secondary / Ghost:** fondo transparente, borde de tinta y sombra suave; hover rellena con crema.
- **Focus:** contorno mango de 3 px con offset de 3 px.

### Chips
- **Style:** píldora crema o borgoña con etiqueta en mayúsculas de 10.5 px.
- **State:** hover con desplazamiento mínimo; nunca se usan como botón si no lo son.

### Cards / Containers
- **Corner Style:** 16–26 px.
- **Background:** blanco, crema, mango o verde de plaza según la función.
- **Shadow Strategy:** sombra dura desplazada en la portada; suave en la app.
- **Border:** 2 px de tinta en portada; 1 px gris en app.
- **Internal Padding:** 18–26 px.

### Inputs / Fields
- **Style:** fondo blanco, borde de 2 px gris claro, radio 10–12 px.
- **Focus:** borde borgoña; en la portada, contorno mango.
- **Error:** rojo `#B91C1C` con texto que nombra el problema.

### Navigation
- **Style:** header sticky color papel con borde inferior tenue.
- **Desktop:** enlaces de 14 px con subrayado rojo que crece al hover.
- **Mobile:** se ocultan los enlaces; quedan logo y botón Ingresar.

### Signature Component: Recibo de datos
Tarjeta blanca con bordes de tinta, muescas circulares a los lados, cabecera con código de barras y celdas separadas por líneas punteadas. Presenta cifras reales de la app sin caer en el template de "big number + label".

## Do's and Don'ts

### Do:
- **Do** usar papel cálido `#fff8ec` en superficies públicas.
- **Do** mantener el texto de cuerpo por encima de 4.5:1 de contraste.
- **Do** usar sombras duras desplazadas solo en objetos que se sienten "pegados".
- **Do** dejar que los datos reales manden: si no hay comercios, mostrar un estado vacío honesto.
- **Do** respetar `prefers-reduced-motion` desactivando marquee y flotados.

### Don't:
- **Don't** inventar testimonios, tiempos de entrega, medios de pago ni cifras de pedidos.
- **Don't** usar degradados en texto.
- **Don't** usar vidrio o blur como decoración.
- **Don't** poner un kicker en mayúsculas encima de cada sección; reservarlo para el hero y el cierre.
- **Don't** llenar la portada de tarjetas idénticas de icono + título + párrafo.
