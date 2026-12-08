import { pageMeta, SITE_URL } from '../lib/seo';
export { default } from '../pages/RegistroServicio';

export const meta = () =>
  pageMeta({
    origin: SITE_URL,
    title: 'Ofrece tus servicios | GoPalermo',
    description: 'Publica tus servicios en GoPalermo y conecta con clientes en Palermo y Neiva.',
    path: '/registrar-servicio',
  });
