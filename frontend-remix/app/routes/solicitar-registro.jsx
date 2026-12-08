import { pageMeta, SITE_URL } from '../lib/seo';
export { default } from '../pages/SolicitarRegistro';

export const meta = () =>
  pageMeta({
    origin: SITE_URL,
    title: 'Registra tu comercio | GoPalermo',
    description: 'Registra tu comercio, tienda o restaurante en GoPalermo y empieza a recibir pedidos a domicilio en Palermo y Neiva.',
    path: '/solicitar-registro',
  });
