# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Clientes**: personas en Palermo (Huila) y Neiva que piden comida, productos de tiendas, dominicales, servicios y mandados a domicilio. Usan principalmente el celular.
- **Comercios locales**: restaurantes, tiendas, panaderías, locales de dominicales y prestadores de servicios que quieren recibir pedidos.
- **Domiciliarios / mensajeros**: personas que reparten pedidos o realizan diligencias y mandados en su ciudad.

## Product Purpose

GoPalermo conecta a los vecinos de Palermo y Neiva con los comercios, servicios y mensajeros de su propia ciudad. Permite pedir a domicilio, seguir el estado del pedido y solicitar mandados express, además de registrar comercios, servicios y domiciliarios.

## Positioning

Delivery hiperlocal para ciudades intermedias del Huila: reúne consumo, tiendas, dominicales, servicios y mandados en una sola app, operada con comercios y mensajeros locales de Palermo y Neiva.

## Operating Context

- App web mobile-first con SSR (Remix) y comportamiento de PWA instalable.
- El cliente navega por categorías, arma un carrito, confirma el pedido y sigue su estado.
- Los comercios y servicios se registran desde formularios públicos.
- Los domiciliarios se registran y reciben solicitudes de entregas y mandados.
- La portada pública es la entrada para nuevos usuarios; el botón principal lleva a iniciar sesión.

## Capabilities and Constraints

- Rutas y secciones confirmadas: consumo (`/comercios`), tiendas (`/tiendas`), Neiva (`/comercios-neiva`), dominicales (`/dominicales`), servicios (`/servicios`) y mandados express.
- Datos reales disponibles vía API: comercios, categorías, promociones y servicios.
- Cobertura confirmada: Palermo (Huila) y Neiva.
- Registro de comercios en `/solicitar-registro`, de servicios en `/registrar-servicio` y de domiciliarios en `/registrar-domiciliario`.
- Páginas legales existentes: política de datos y términos y condiciones.
- No hay precios, tiempos de entrega, medios de pago ni testimonios publicados en el repositorio; no deben inventarse.

## Brand Commitments

- Nombre: GoPalermo.
- Paleta existente: borgoña `#5e244e`, rojo `#aa1c41`, terracota `#e68457` y crema `#ffe8b4`.
- Tipografía existente: Poppins.
- Logos disponibles: `GoPalermoOscuro.svg`, `GoPalermoClaro.svg`, `logoGoPa.png`.

## Evidence on Hand

- Comercios, categorías, servicios y promociones reales consumidos desde la API del proyecto.
- Iconos de categoría en `/public/icons/*.gif`.
- Estructura de navegación y rutas ya implementadas en `app/routes`.
- No existen testimonios, casos de éxito, métricas de pedidos ni reseñas verificadas en el repositorio; la portada no debe fabricarlos.

## Product Principles

1. **Local primero**: todo lo que se muestra debe sentirse de Palermo y Neiva, no de una plataforma genérica.
2. **Claridad antes que espectáculo**: en segundos se entiende qué se puede pedir y cuál es el siguiente paso.
3. **Datos reales**: cifras y comercios salen de la API; lo que no existe no se inventa.
4. **Mobile-first y liviano**: la portada debe cargar rápido y funcionar sin JavaScript complejo.
5. **Una sola acción principal**: iniciar sesión para pedir.

## Accessibility & Inclusion

- Español colombiano.
- Contraste AA en texto y controles.
- Navegación por teclado con foco visible.
- Áreas táctiles de al menos 44 px.
- Respeto por `prefers-reduced-motion`.

## Assumptions (inferred from code, confirm)

- El público principal son residentes de Palermo y Neiva; la portada habla a clientes finales y, en segundo plano, a comercios y domiciliarios.
- La propuesta de valor central es la cercanía local y la variedad de pedidos, no la velocidad garantizada.
- No se afirmarán tiempos de entrega, medios de pago ni volúmenes de pedidos hasta que existan datos verificados.
