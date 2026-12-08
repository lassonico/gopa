import { pageMeta, SITE_URL } from '../lib/seo';
export { default } from '../pages/RegistroDomiciliario';

export const meta = () =>
  pageMeta({
    origin: SITE_URL,
    title: 'Trabaja como domiciliario | GoPalermo',
    description: 'Únete como domiciliario a GoPalermo y realiza entregas en Palermo y Neiva.',
    path: '/registrar-domiciliario',
  });
