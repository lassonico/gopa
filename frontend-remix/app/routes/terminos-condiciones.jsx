import { pageMeta, SITE_URL } from '../lib/seo';
export { default } from '../pages/TerminosCondiciones';

export const meta = () =>
  pageMeta({
    origin: SITE_URL,
    title: 'Términos y condiciones | GoPalermo',
    description: 'Consulta los términos y condiciones de uso de la plataforma GoPalermo.',
    path: '/terminos-condiciones',
  });
