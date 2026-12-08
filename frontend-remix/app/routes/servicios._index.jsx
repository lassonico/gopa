import { json } from '@remix-run/node';
import { Link, useLoaderData } from '@remix-run/react';
import { apiGetSafe, asArray } from '../lib/api.server';
import { pageMeta, itemListJsonLd, breadcrumbJsonLd } from '../lib/seo';
import SecondaryPage from '../components/SecondaryPage';

export async function loader({ request }) {
  const url = new URL(request.url);
  const servicios = await apiGetSafe('/servicios');
  const list = asArray(servicios).filter((s) => s.activo !== 'false');
  return json({ origin: process.env.SITE_URL || url.origin, list });
}

export const meta = ({ data }) =>
  pageMeta({
    origin: data?.origin,
    title: 'Servicios para el hogar y el negocio en Palermo | GoPalermo',
    description: 'Plomería, trasteos, reparaciones y más servicios en Palermo, Huila. Contacta proveedores locales con GoPalermo.',
    path: '/servicios',
    jsonLd: [
      itemListJsonLd(data?.origin, data?.list || [], 'Servicios en Palermo', '/servicios'),
      breadcrumbJsonLd(data?.origin, [
        { name: 'Inicio', path: '/' },
        { name: 'Servicios', path: '/servicios' },
      ]),
    ],
  });

export default function Servicios() {
  const { list } = useLoaderData();

  return (
    <SecondaryPage
      title="Servicios"
      kicker="Plomería · Trasteos · Reparaciones"
      subtitle={list.length > 0 ? `${list.length} servicio${list.length !== 1 ? 's' : ''} disponible${list.length !== 1 ? 's' : ''}` : 'Servicios para tu hogar y negocio'}
    >
      {list.length === 0 ? (
        <div style={{
          background: '#fff', borderRadius: 16, padding: 24, textAlign: 'center',
          boxShadow: '0 1px 3px rgba(0,0,0,0.05)', border: '1px dashed #d1d5db',
        }}>
          <p style={{ fontSize: 32, margin: 0 }}>🛠️</p>
          <p style={{ fontSize: 15, fontWeight: 600, color: '#374151', margin: '8px 0 4px' }}>
            No hay servicios registrados aún
          </p>
          <p style={{ fontSize: 13, color: '#6b7280', margin: 0 }}>
            Pronto tendremos plomería, trasteos, reparaciones y más disponibles para ti.
          </p>
        </div>
      ) : (
        <div className="card-grid">
          {list.map((s) => (
            <Link
              key={s.id}
              to={`/servicios/${s.id}`}
              aria-label={`Ver servicio ${s.nombre}`}
              style={{ background: '#fff', borderRadius: 16, padding: 16, boxShadow: '0 1px 3px rgba(0,0,0,0.05)', border: '1px solid #f3f4f6', textDecoration: 'none', color: 'inherit' }}
            >
              <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                {s.logo ? (
                  <img src={s.logo} alt={s.nombre} width="52" height="52" style={{ width: 52, height: 52, borderRadius: 12, objectFit: 'cover', flexShrink: 0 }} />
                ) : (
                  <div style={{ width: 52, height: 52, borderRadius: 12, background: '#5e244e', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20, fontWeight: 700, flexShrink: 0 }}>
                    {(s.nombre || '?')[0].toUpperCase()}
                  </div>
                )}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <strong style={{ fontSize: 15, color: '#5e244e' }}>{s.nombre}</strong>
                    <span style={{ fontSize: 11, color: '#e68457', fontWeight: 600, textTransform: 'uppercase', whiteSpace: 'nowrap' }}>
                      {s.servicio}
                    </span>
                  </div>
                  <span style={{ fontSize: 12, color: '#6b7280' }}>
                    {s.tipoPersona === 'juridica' ? 'Empresa' : 'Persona natural'}
                  </span>
                </div>
              </div>
              {s.descripcion && (
                <p style={{ fontSize: 13, color: '#6b7280', margin: '10px 0 0' }}>{s.descripcion}</p>
              )}
            </Link>
          ))}
        </div>
      )}
    </SecondaryPage>
  );
}
