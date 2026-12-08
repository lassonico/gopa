import { pageMeta, SITE_URL } from '../lib/seo';
export { default } from '../pages/PoliticaDatos';

export const meta = () =>
  pageMeta({
    origin: SITE_URL,
    title: 'Política de tratamiento de datos | GoPalermo',
    description: 'Conoce cómo GoPalermo recolecta, usa y protege tus datos personales.',
    path: '/politica-datos',
  });
