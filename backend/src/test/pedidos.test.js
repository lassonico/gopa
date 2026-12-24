import { describe, it, expect } from 'vitest';
import request from 'supertest';
import express from 'express';

const pedidosRouter = (await import('../modules/pedidos/pedidos.routes.js')).default;

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/pedidos', pedidosRouter);
  return app;
}

async function crearPedido(app, token) {
  const repo = (await import('../repositories/index.js')).default;
  if (!(await repo.findById('Comercios', 'com-1'))) {
    await repo.create('Comercios', { id: 'com-1', nombreNegocio: 'Test', activo: 'true', estado: 'aprobado', ciudad: 'palermo' });
  }
  if (!(await repo.findById('Productos', 'prod-1'))) {
    await repo.create('Productos', { id: 'prod-1', comercioId: 'com-1', nombre: 'Empanada', precio: 2500, activo: 'true' });
  }
  return request(app)
    .post('/api/pedidos')
    .set('Authorization', `Bearer ${token}`)
    .send({
      comercioId: 'com-1',
      productos: JSON.stringify([{ id: 'prod-1', nombre: 'Empanada', precio: 2500, cantidad: 2 }]),
      total: 5000,
      direccionEntrega: 'Calle 1 #2-3',
      metodoPago: 'enlace',
    });
}

describe('Pedidos - autenticación', () => {
  it('bloquea crear pedido sin token (401)', async () => {
    const app = buildApp();
    const res = await request(app).post('/api/pedidos').send({ comercioId: 'com-1', productos: [], total: 0 });
    expect(res.status).toBe(401);
  });

  it('bloquea listar pedidos sin token (401)', async () => {
    const app = buildApp();
    const res = await request(app).get('/api/pedidos/');
    expect(res.status).toBe(401);
  });

  it('bloquea crear pedido si el teléfono no está verificado (403)', async () => {
    const app = buildApp();
    const res = await crearPedido(app, global.generateTokenSinTelefonoVerificado());
    expect(res.status).toBe(403);
    expect(res.body.telefonoVerificado).toBe(false);
  });
});

describe('Pedidos - creación', () => {
  it('cliente crea un pedido', async () => {
    const app = buildApp();
    const res = await crearPedido(app, global.generateTestToken({ rol: 'cliente', nombre: 'Cliente Uno' }));

    expect(res.status).toBe(201);
    expect(res.body.clienteId).toBe('test-user-id');
    expect(res.body.clienteNombre).toBe('Cliente Uno');
    expect(res.body.comercioId).toBe('com-1');
    expect(res.body.estado).toBe('pendiente');
    expect(res.body.pagoEstado).toBe('pendiente');
    expect(res.body.metodoPago).toBe('efectivo');
    expect(res.body.total).toBe(7600);
  });

  it('ignora el total manipulado del cliente (recalcula en servidor)', async () => {
    const app = buildApp();
    const repo = (await import('../repositories/index.js')).default;
    if (!(await repo.findById('Comercios', 'com-1'))) {
      await repo.create('Comercios', { id: 'com-1', nombreNegocio: 'Test', activo: 'true', estado: 'aprobado', ciudad: 'palermo' });
    }
    if (!(await repo.findById('Productos', 'prod-1'))) {
      await repo.create('Productos', { id: 'prod-1', comercioId: 'com-1', nombre: 'Empanada', precio: 2500, activo: 'true' });
    }
    const res = await request(app)
      .post('/api/pedidos')
      .set('Authorization', `Bearer ${global.generateTestToken({ rol: 'cliente' })}`)
      .send({
        comercioId: 'com-1',
        productos: [{ id: 'prod-1', cantidad: 2 }],
        total: 1,
        metodoPago: 'efectivo',
      });
    expect(res.status).toBe(201);
    expect(res.body.total).toBe(7600);
  });

  it('aplica cupón y registra su uso', async () => {
    const app = buildApp();
    const repo = (await import('../repositories/index.js')).default;
    await repo.create('Cupones', {
      id: 'cu-pedido', codigo: 'PEDIDO10', tipo: 'porcentaje', valor: '10',
      compraMinima: '0', usosActuales: '0', activo: 'true',
    });

    const res = await request(app)
      .post('/api/pedidos')
      .set('Authorization', `Bearer ${global.generateTestToken({ rol: 'cliente' })}`)
      .send({
        comercioId: 'com-1',
        productos: [{ id: 'prod-1', cantidad: 2 }],
        metodoPago: 'efectivo',
        codigoCupon: 'PEDIDO10',
      });
    expect(res.status).toBe(201);
    expect(res.body.codigoCupon).toBe('PEDIDO10');
    expect(res.body.descuento).toBe(500);
    expect(res.body.total).toBe(7100);

    const cupon = await repo.findById('Cupones', 'cu-pedido');
    expect(cupon.usosActuales).toBe('1');
  });

  it('crea pedido programado a futuro', async () => {
    const app = buildApp();
    const futura = new Date(Date.now() + 2 * 86400000).toISOString();
    const res = await request(app)
      .post('/api/pedidos')
      .set('Authorization', `Bearer ${global.generateTestToken({ rol: 'cliente' })}`)
      .send({
        comercioId: 'com-1',
        productos: [{ id: 'prod-1', cantidad: 1 }],
        metodoPago: 'efectivo',
        fechaProgramada: futura,
      });
    expect(res.status).toBe(201);
    expect(res.body.estado).toBe('programado');
    expect(res.body.fechaProgramada).toBeTruthy();
  });

  it('no activa programados con pago en línea pendiente', async () => {
    const repo = (await import('../repositories/index.js')).default;
    const { activarProgramados } = await import('../modules/pedidos/pedidos.controller.js');
    const pasada = new Date(Date.now() - 60000).toISOString();
    const idUnpaid = `pd-prog-pse-${Date.now()}`;
    const idPaid = `pd-prog-ok-${Date.now()}`;
    await repo.create('Pedidos', { id: idUnpaid, clienteId: 'test-user-id', comercioId: 'com-1', total: '5000', estado: 'programado', fechaProgramada: pasada, metodoPago: 'pse', pagoEstado: 'pendiente' });
    await repo.create('Pedidos', { id: idPaid, clienteId: 'test-user-id', comercioId: 'com-1', total: '5000', estado: 'programado', fechaProgramada: pasada, metodoPago: 'pse', pagoEstado: 'completado' });

    await activarProgramados();

    const unpaid = await repo.findById('Pedidos', idUnpaid);
    const paid = await repo.findById('Pedidos', idPaid);
    expect(unpaid.estado).toBe('programado');
    expect(paid.estado).toBe('pendiente');
  });

  it('rechaza programar en el pasado o muy lejos', async () => {
    const app = buildApp();
    const pasada = await request(app)
      .post('/api/pedidos')
      .set('Authorization', `Bearer ${global.generateTestToken({ rol: 'cliente' })}`)
      .send({
        comercioId: 'com-1',
        productos: [{ id: 'prod-1', cantidad: 1 }],
        fechaProgramada: new Date(Date.now() - 3600000).toISOString(),
      });
    expect(pasada.status).toBe(400);
    const lejos = await request(app)
      .post('/api/pedidos')
      .set('Authorization', `Bearer ${global.generateTestToken({ rol: 'cliente' })}`)
      .send({
        comercioId: 'com-1',
        productos: [{ id: 'prod-1', cantidad: 1 }],
        fechaProgramada: new Date(Date.now() + 10 * 86400000).toISOString(),
      });
    expect(lejos.status).toBe(400);
  });

  it('cliente crea un pedido con método de pago efectivo', async () => {
    const app = buildApp();
    const res = await request(app)
      .post('/api/pedidos')
      .set('Authorization', `Bearer ${global.generateTestToken({ rol: 'cliente', nombre: 'Cliente Uno' })}`)
      .send({
        comercioId: 'com-1',
        productos: JSON.stringify([{ id: 'prod-1', nombre: 'Empanada', precio: 2500, cantidad: 2 }]),
        total: 5000,
        direccionEntrega: 'Calle 1 #2-3',
        metodoPago: 'efectivo',
      });
    expect(res.status).toBe(201);
    expect(res.body.metodoPago).toBe('efectivo');
  });

  it('rechaza 400 si faltan campos requeridos', async () => {
    const app = buildApp();
    const res = await request(app)
      .post('/api/pedidos')
      .set('Authorization', `Bearer ${global.generateTestToken({ rol: 'cliente' })}`)
      .send({ comercioId: 'com-1' });
    expect(res.status).toBe(400);
  });

  it('rechaza 409 si el comercio está cerrado o fuera de horario', async () => {
    const app = buildApp();
    const repo = (await import('../repositories/index.js')).default;
    await repo.create('Comercios', {
      id: 'com-cerrado', nombreNegocio: 'Cerrado', nombrePropietario: 'P',
      telefono: '300', activo: 'true', estado: 'aprobado',
      horarios: 'Lun-Dom 0 - 1',
    });
    const res = await request(app)
      .post('/api/pedidos')
      .set('Authorization', `Bearer ${global.generateTestToken({ rol: 'cliente' })}`)
      .send({
        comercioId: 'com-cerrado',
        productos: JSON.stringify([{ id: 'prod-1', nombre: 'Empanada', precio: 2500, cantidad: 2 }]),
        total: 5000,
        direccionEntrega: 'Calle 1 #2-3',
        metodoPago: 'efectivo',
      });
    expect(res.status).toBe(409);
  });
});

describe('Pedidos - listado por rol', () => {
  it('cliente solo ve sus propios pedidos', async () => {
    const app = buildApp();
    const repo = (await import('../repositories/index.js')).default;
    await repo.create('Pedidos', { id: 'pd-mio', clienteId: 'test-user-id', comercioId: 'com-1', total: '5', estado: 'pendiente' });
    await repo.create('Pedidos', { id: 'pd-ajeno', clienteId: 'otro-usuario', comercioId: 'com-1', total: '9', estado: 'pendiente' });

    const res = await request(app)
      .get('/api/pedidos/')
      .set('Authorization', `Bearer ${global.generateTestToken({ rol: 'cliente' })}`);
    expect(res.status).toBe(200);
    const ids = res.body.map(p => p.id);
    expect(ids).toContain('pd-mio');
    expect(ids).not.toContain('pd-ajeno');
  });

  it('admin puede ver todos los pedidos', async () => {
    const app = buildApp();
    const res = await request(app)
      .get('/api/pedidos/')
      .set('Authorization', `Bearer ${global.generateAdminToken()}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });

  it('cliente no ve pedidos ajenos al filtrar varios estados', async () => {
    const app = buildApp();
    const repo = (await import('../repositories/index.js')).default;
    const sufijo = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const propio = `pd-multi-propio-${sufijo}`;
    const ajeno = `pd-multi-ajeno-${sufijo}`;
    await repo.create('Pedidos', { id: propio, clienteId: 'test-user-id', comercioId: 'com-1', total: '5', estado: 'pendiente' });
    await repo.create('Pedidos', { id: ajeno, clienteId: 'otro-usuario', comercioId: 'com-1', total: '9', estado: 'confirmado' });

    const res = await request(app)
      .get('/api/pedidos/?estado=pendiente,confirmado')
      .set('Authorization', `Bearer ${global.generateTestToken({ rol: 'cliente' })}`);

    expect(res.status).toBe(200);
    const ids = res.body.map(p => p.id);
    expect(ids).toContain(propio);
    expect(ids).not.toContain(ajeno);
  });
});

describe('Pedidos - ownership al actualizar', () => {
  it('comercio no puede modificar un pedido de otro comercio', async () => {
    const app = buildApp();
    const repo = (await import('../repositories/index.js')).default;
    const id = `pd-ajeno-upd-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    await repo.create('Pedidos', {
      id, clienteId: 'cli-ajeno', comercioId: 'otro-comercio', total: '5000',
      estado: 'pendiente', direccionEntrega: 'Original',
    });

    const res = await request(app)
      .put(`/api/pedidos/${id}`)
      .set('Authorization', `Bearer ${global.generateComercioToken()}`)
      .send({ direccionEntrega: 'Hackeada', total: '1', estado: 'entregado' });

    expect(res.status).toBe(403);
    const pedido = await repo.findById('Pedidos', id);
    expect(pedido.direccionEntrega).toBe('Original');
    expect(String(pedido.total)).toBe('5000');
    expect(pedido.estado).toBe('pendiente');
  });

  it('comercio puede editar campos permitidos de su pedido pero no total, estado ni cliente', async () => {
    const app = buildApp();
    const repo = (await import('../repositories/index.js')).default;
    const id = `pd-propio-upd-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    await repo.create('Pedidos', {
      id, clienteId: 'cli-1', comercioId: 'comercio-123', total: '5000',
      estado: 'pendiente', direccionEntrega: 'Original',
    });

    const res = await request(app)
      .put(`/api/pedidos/${id}`)
      .set('Authorization', `Bearer ${global.generateComercioToken()}`)
      .send({
        direccionEntrega: 'Nueva dirección', notas: 'Nota editada',
        total: '1', estado: 'entregado', clienteId: 'otro-cliente',
      });

    expect(res.status).toBe(200);
    const pedido = await repo.findById('Pedidos', id);
    expect(pedido.direccionEntrega).toBe('Nueva dirección');
    expect(pedido.notas).toBe('Nota editada');
    expect(String(pedido.total)).toBe('5000');
    expect(pedido.estado).toBe('pendiente');
    expect(pedido.clienteId).toBe('cli-1');
  });

  it('rechaza actualizar si no hay campos permitidos', async () => {
    const app = buildApp();
    const repo = (await import('../repositories/index.js')).default;
    const id = `pd-sin-campos-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    await repo.create('Pedidos', {
      id, clienteId: 'cli-1', comercioId: 'comercio-123', total: '5000', estado: 'pendiente',
    });

    const res = await request(app)
      .put(`/api/pedidos/${id}`)
      .set('Authorization', `Bearer ${global.generateComercioToken()}`)
      .send({ total: '1', estado: 'entregado' });

    expect(res.status).toBe(400);
  });
});

describe('Pedidos - cambios de estado', () => {
  async function seedPedido() {
    const repo = (await import('../repositories/index.js')).default;
    await repo.create('Pedidos', { id: 'pd-estado', clienteId: 'test-user-id', comercioId: 'com-1', total: '5', estado: 'pendiente' });
    return repo;
  }

  it('rechaza estado inválido (400)', async () => {
    const app = buildApp();
    await seedPedido();
    const res = await request(app)
      .put('/api/pedidos/pd-estado/estado')
      .set('Authorization', `Bearer ${global.generateAdminToken()}`)
      .send({ estado: 'inexistente' });
    expect(res.status).toBe(400);
  });

  it('comercio no puede cambiar a entregado (403)', async () => {
    const app = buildApp();
    await seedPedido();
    const res = await request(app)
      .put('/api/pedidos/pd-estado/estado')
      .set('Authorization', `Bearer ${global.generateComercioToken()}`)
      .send({ estado: 'entregado' });
    expect(res.status).toBe(403);
  });

  it('comercio no puede cambiar el estado de un pedido de otro comercio', async () => {
    const app = buildApp();
    const repo = (await import('../repositories/index.js')).default;
    const id = `pd-estado-ajeno-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    await repo.create('Pedidos', {
      id, clienteId: 'test-user-id', comercioId: 'otro-comercio', total: '5', estado: 'pendiente',
    });

    const res = await request(app)
      .put(`/api/pedidos/${id}/estado`)
      .set('Authorization', `Bearer ${global.generateComercioToken()}`)
      .send({ estado: 'confirmado' });

    expect(res.status).toBe(403);
    const pedido = await repo.findById('Pedidos', id);
    expect(pedido.estado).toBe('pendiente');
  });

  it('comercio sí puede cambiar el estado de su propio pedido', async () => {
    const app = buildApp();
    const repo = (await import('../repositories/index.js')).default;
    const id = `pd-estado-propio-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    await repo.create('Pedidos', {
      id, clienteId: 'test-user-id', comercioId: 'comercio-123', total: '5', estado: 'pendiente',
    });

    const res = await request(app)
      .put(`/api/pedidos/${id}/estado`)
      .set('Authorization', `Bearer ${global.generateComercioToken()}`)
      .send({ estado: 'confirmado' });

    expect(res.status).toBe(200);
    const pedido = await repo.findById('Pedidos', id);
    expect(pedido.estado).toBe('confirmado');
  });

  it('admin sí puede cambiar el estado de un pedido de cualquier comercio', async () => {
    const app = buildApp();
    const repo = (await import('../repositories/index.js')).default;
    const id = `pd-estado-admin-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    await repo.create('Pedidos', {
      id, clienteId: 'test-user-id', comercioId: 'otro-comercio', total: '5', estado: 'pendiente',
    });

    const res = await request(app)
      .put(`/api/pedidos/${id}/estado`)
      .set('Authorization', `Bearer ${global.generateAdminToken()}`)
      .send({ estado: 'confirmado' });

    expect(res.status).toBe(200);
    const pedido = await repo.findById('Pedidos', id);
    expect(pedido.estado).toBe('confirmado');
  });

  it('domiciliario sí puede marcar como entregado un pedido que aceptó', async () => {
    const app = buildApp();
    const repo = (await import('../repositories/index.js')).default;
    const id = `pd-entregado-${Date.now()}`;
    await repo.create('Pedidos', {
      id, clienteId: 'test-user-id', comercioId: 'com-1', total: '5',
      estado: 'en camino', domiciliarioId: 'test-user-id',
    });
    const res = await request(app)
      .put(`/api/pedidos/${id}/estado`)
      .set('Authorization', `Bearer ${global.generateDomiciliarioToken()}`)
      .send({ estado: 'entregado' });
    expect(res.status).toBe(200);
    expect(res.body.message).toContain('entregado');

    const pedido = await repo.findById('Pedidos', id);
    expect(pedido.estado).toBe('entregado');
    expect(pedido.fechaEntrega).toBeTruthy();
  });

  it('comercio no puede marcar un pedido como recogido (solo el repartidor)', async () => {
    const app = buildApp();
    const repo = (await import('../repositories/index.js')).default;
    const id = `pd-recogido-com-${Date.now()}`;
    await repo.create('Pedidos', { id, clienteId: 'test-user-id', comercioId: 'comercio-123', total: '5', estado: 'en preparación' });
    const res = await request(app)
      .put(`/api/pedidos/${id}/estado`)
      .set('Authorization', `Bearer ${global.generateComercioToken()}`)
      .send({ estado: 'recogido' });
    expect(res.status).toBe(403);
    const pedido = await repo.findById('Pedidos', id);
    expect(pedido.estado).toBe('en preparación');
  });

  it('domiciliario no puede cambiar estado sin aceptar el pedido (403)', async () => {
    const app = buildApp();
    const repo = (await import('../repositories/index.js')).default;
    const id = `pd-sin-aceptar-${Date.now()}`;
    await repo.create('Pedidos', { id, clienteId: 'test-user-id', comercioId: 'com-1', total: '5', estado: 'confirmado' });
    const res = await request(app)
      .put(`/api/pedidos/${id}/estado`)
      .set('Authorization', `Bearer ${global.generateDomiciliarioToken()}`)
      .send({ estado: 'recogido' });
    expect(res.status).toBe(403);
    const pedido = await repo.findById('Pedidos', id);
    expect(pedido.estado).toBe('confirmado');
  });

  it('marcar como entregado con pago en efectivo completa el pago', async () => {
    const app = buildApp();
    const repo = (await import('../repositories/index.js')).default;
    await repo.create('Pedidos', { id: 'pd-cash', clienteId: 'test-user-id', comercioId: 'com-1', total: '5000', estado: 'en camino', domiciliarioId: 'test-user-id', metodoPago: 'efectivo' });

    const res = await request(app)
      .put('/api/pedidos/pd-cash/estado')
      .set('Authorization', `Bearer ${global.generateDomiciliarioToken()}`)
      .send({ estado: 'entregado' });
    expect(res.status).toBe(200);

    const pedido = await repo.findById('Pedidos', 'pd-cash');
    expect(pedido.pagoEstado).toBe('completado');
  });

  it('no permite procesar un pedido PSE sin pago confirmado (409)', async () => {
    const app = buildApp();
    const repo = (await import('../repositories/index.js')).default;
    await repo.create('Pedidos', { id: 'pd-pse', clienteId: 'test-user-id', comercioId: 'com-1', total: '5000', estado: 'en camino', domiciliarioId: 'test-user-id', metodoPago: 'pse', pagoEstado: 'pendiente' });

    const res = await request(app)
      .put('/api/pedidos/pd-pse/estado')
      .set('Authorization', `Bearer ${global.generateDomiciliarioToken()}`)
      .send({ estado: 'entregado' });
    expect(res.status).toBe(409);

    const pedido = await repo.findById('Pedidos', 'pd-pse');
    expect(pedido.estado).toBe('en camino');
    expect(pedido.pagoEstado).toBe('pendiente');
  });

  it('marcar como entregado con pago PSE confirmado completa el pago', async () => {
    const app = buildApp();
    const repo = (await import('../repositories/index.js')).default;
    await repo.create('Pedidos', { id: 'pd-pse-pagado', clienteId: 'test-user-id', comercioId: 'com-1', total: '5000', estado: 'en camino', domiciliarioId: 'test-user-id', metodoPago: 'pse', pagoEstado: 'completado' });

    const res = await request(app)
      .put('/api/pedidos/pd-pse-pagado/estado')
      .set('Authorization', `Bearer ${global.generateDomiciliarioToken()}`)
      .send({ estado: 'entregado' });
    expect(res.status).toBe(200);

    const pedido = await repo.findById('Pedidos', 'pd-pse-pagado');
    expect(pedido.estado).toBe('entregado');
    expect(pedido.pagoEstado).toBe('completado');
  });

  it('el comercio no puede confirmar un pedido con pago en línea pendiente (409)', async () => {
    const app = buildApp();
    const repo = (await import('../repositories/index.js')).default;
    const id = `pd-pse-com-${Date.now()}`;
    await repo.create('Pedidos', { id, clienteId: 'test-user-id', comercioId: 'comercio-123', total: '5000', estado: 'pendiente', metodoPago: 'pse', pagoEstado: 'pendiente' });

    const res = await request(app)
      .put(`/api/pedidos/${id}/estado`)
      .set('Authorization', `Bearer ${global.generateComercioToken()}`)
      .send({ estado: 'confirmado' });
    expect(res.status).toBe(409);

    const pedido = await repo.findById('Pedidos', id);
    expect(pedido.estado).toBe('pendiente');
  });

  it('el comercio sí puede confirmar un pedido con pago en línea completado', async () => {
    const app = buildApp();
    const repo = (await import('../repositories/index.js')).default;
    const id = `pd-pse-com-ok-${Date.now()}`;
    await repo.create('Pedidos', { id, clienteId: 'test-user-id', comercioId: 'comercio-123', total: '5000', estado: 'pendiente', metodoPago: 'tarjeta_online', pagoEstado: 'completado' });

    const res = await request(app)
      .put(`/api/pedidos/${id}/estado`)
      .set('Authorization', `Bearer ${global.generateComercioToken()}`)
      .send({ estado: 'confirmado' });
    expect(res.status).toBe(200);

    const pedido = await repo.findById('Pedidos', id);
    expect(pedido.estado).toBe('confirmado');
  });

  it('admin no asigna un domiciliario a un pedido con pago en línea pendiente (409)', async () => {
    const app = buildApp();
    const repo = (await import('../repositories/index.js')).default;
    const id = `pd-pse-asig-${Date.now()}`;
    await repo.create('Pedidos', { id, clienteId: 'test-user-id', comercioId: 'com-1', total: '5000', estado: 'confirmado', metodoPago: 'pse', pagoEstado: 'pendiente' });

    const res = await request(app)
      .put(`/api/pedidos/${id}/asignar-domiciliario`)
      .set('Authorization', `Bearer ${global.generateAdminToken()}`)
      .send({ domiciliarioId: 'dom-999' });
    expect(res.status).toBe(409);

    const pedido = await repo.findById('Pedidos', id);
    expect(pedido.domiciliarioId || '').toBe('');
  });

  it('admin asigna un domiciliario', async () => {
    const app = buildApp();
    await seedPedido();
    const res = await request(app)
      .put('/api/pedidos/pd-estado/asignar-domiciliario')
      .set('Authorization', `Bearer ${global.generateAdminToken()}`)
      .send({ domiciliarioId: 'dom-999' });
    expect(res.status).toBe(200);

    const repo = (await import('../repositories/index.js')).default;
    const pedido = await repo.findById('Pedidos', 'pd-estado');
    expect(pedido.domiciliarioId).toBe('dom-999');
  });
});

describe('Pedidos - ubicación del domiciliario (seguimiento)', () => {
  async function crearPedidoAsignado(app, domiciliarioId, id = 'pd-ubic') {
    const repo = (await import('../repositories/index.js')).default;
    await repo.create('Pedidos', {
      id, clienteId: 'test-user-id', comercioId: 'com-1', total: '5000',
      estado: 'en camino', domiciliarioId, lat: '2.934', lng: '-75.281',
    });
  }

  it('bloquea actualizar ubicación sin token (401)', async () => {
    const app = buildApp();
    const res = await request(app).put('/api/pedidos/pd-ubic/ubicacion').send({ lat: '2.9', lng: '-75.2' });
    expect(res.status).toBe(401);
  });

  it('bloquea a un cliente actualizar la ubicación (403)', async () => {
    const app = buildApp();
    await crearPedidoAsignado(app, 'dom-888', 'pd-cli');
    const res = await request(app)
      .put('/api/pedidos/pd-cli/ubicacion')
      .set('Authorization', `Bearer ${global.generateTestToken({ rol: 'cliente' })}`)
      .send({ lat: '2.9', lng: '-75.2' });
    expect(res.status).toBe(403);
  });

  it('bloquea actualizar ubicación de un pedido de otro domiciliario (403)', async () => {
    const app = buildApp();
    await crearPedidoAsignado(app, 'dom-otro', 'pd-otro');
    const res = await request(app)
      .put('/api/pedidos/pd-otro/ubicacion')
      .set('Authorization', `Bearer ${global.generateTestToken({ rol: 'domiciliario', id: 'dom-888' })}`)
      .send({ lat: '2.9', lng: '-75.2' });
    expect(res.status).toBe(403);
  });

  it('rechaza 400 si faltan lat/lng', async () => {
    const app = buildApp();
    await crearPedidoAsignado(app, 'dom-888', 'pd-falta');
    const res = await request(app)
      .put('/api/pedidos/pd-falta/ubicacion')
      .set('Authorization', `Bearer ${global.generateTestToken({ rol: 'domiciliario', id: 'dom-888' })}`)
      .send({ lat: '' });
    expect(res.status).toBe(400);
  });

  it('domiciliario actualiza su ubicación y se guarda en el pedido', async () => {
    const app = buildApp();
    await crearPedidoAsignado(app, 'dom-888', 'pd-ubi1');
    const token = global.generateTestToken({ rol: 'domiciliario', id: 'dom-888' });
    const res = await request(app)
      .put('/api/pedidos/pd-ubi1/ubicacion')
      .set('Authorization', `Bearer ${token}`)
      .send({ lat: '2.934567', lng: '-75.28123' });
    expect(res.status).toBe(200);

    const repo = (await import('../repositories/index.js')).default;
    const pedido = await repo.findById('Pedidos', 'pd-ubi1');
    expect(pedido.domiciliarioLat).toBe('2.934567');
    expect(pedido.domiciliarioLng).toBe('-75.28123');
    expect(pedido.ultimaUbicacion).toBeTruthy();
  });

  it('no permite reportar ubicación si el repartidor no aceptó el pedido (403)', async () => {
    const app = buildApp();
    const repo = (await import('../repositories/index.js')).default;
    await repo.create('Pedidos', {
      id: 'pd-libre', clienteId: 'test-user-id', comercioId: 'com-1', total: '5000',
      estado: 'confirmado',
    });
    const token = global.generateTestToken({ rol: 'domiciliario', id: 'dom-888' });
    const res = await request(app)
      .put('/api/pedidos/pd-libre/ubicacion')
      .set('Authorization', `Bearer ${token}`)
      .send({ lat: '2.93', lng: '-75.28' });
    expect(res.status).toBe(403);

    const pedido = await repo.findById('Pedidos', 'pd-libre');
    expect(pedido.domiciliarioId || '').toBe('');
  });
});

describe('Pedidos - aceptación por repartidor', () => {
  it('el primero que acepta el pedido se queda con él; el segundo recibe 409', async () => {
    const app = buildApp();
    const repo = (await import('../repositories/index.js')).default;
    const id = `pd-aceptar-${Date.now()}`;
    await repo.create('Pedidos', { id, clienteId: 'test-user-id', comercioId: 'com-1', total: '5000', estado: 'confirmado' });

    const t1 = global.generateTestToken({ rol: 'domiciliario', id: 'dom-1' });
    const t2 = global.generateTestToken({ rol: 'domiciliario', id: 'dom-2' });

    const r1 = await request(app).put(`/api/pedidos/${id}/aceptar`).set('Authorization', `Bearer ${t1}`);
    expect(r1.status).toBe(200);
    const r2 = await request(app).put(`/api/pedidos/${id}/aceptar`).set('Authorization', `Bearer ${t2}`);
    expect(r2.status).toBe(409);

    const pedido = await repo.findById('Pedidos', id);
    expect(pedido.domiciliarioId).toBe('dom-1');
  });

  it('el repartidor no puede aceptar un pedido con pago en línea pendiente (409)', async () => {
    const app = buildApp();
    const repo = (await import('../repositories/index.js')).default;
    const id = `pd-aceptar-pse-${Date.now()}`;
    await repo.create('Pedidos', { id, clienteId: 'test-user-id', comercioId: 'com-1', total: '5000', estado: 'confirmado', metodoPago: 'pse', pagoEstado: 'pendiente' });

    const token = global.generateTestToken({ rol: 'domiciliario', id: 'dom-1' });
    const res = await request(app).put(`/api/pedidos/${id}/aceptar`).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(409);

    const pedido = await repo.findById('Pedidos', id);
    expect(pedido.domiciliarioId || '').toBe('');
  });

  it('el repartidor asignado recorre recogido → en camino → entregado', async () => {
    const app = buildApp();
    const repo = (await import('../repositories/index.js')).default;
    const id = `pd-flujo-${Date.now()}`;
    await repo.create('Pedidos', { id, clienteId: 'test-user-id', comercioId: 'com-1', total: '5000', estado: 'confirmado' });

    const token = global.generateTestToken({ rol: 'domiciliario', id: 'dom-1' });
    const aceptado = await request(app).put(`/api/pedidos/${id}/aceptar`).set('Authorization', `Bearer ${token}`);
    expect(aceptado.status).toBe(200);

    for (const estado of ['recogido', 'en camino', 'entregado']) {
      const r = await request(app)
        .put(`/api/pedidos/${id}/estado`)
        .set('Authorization', `Bearer ${token}`)
        .send({ estado });
      expect(r.status).toBe(200);
    }

    const pedido = await repo.findById('Pedidos', id);
    expect(pedido.estado).toBe('entregado');
  });

  it('otro repartidor no puede cambiar el estado del pedido aceptado por dom-1 (403)', async () => {
    const app = buildApp();
    const repo = (await import('../repositories/index.js')).default;
    const id = `pd-ajeno-${Date.now()}`;
    await repo.create('Pedidos', {
      id, clienteId: 'test-user-id', comercioId: 'com-1', total: '5000',
      estado: 'confirmado', domiciliarioId: 'dom-1',
    });
    const token = global.generateTestToken({ rol: 'domiciliario', id: 'dom-2' });
    const r = await request(app)
      .put(`/api/pedidos/${id}/estado`)
      .set('Authorization', `Bearer ${token}`)
      .send({ estado: 'recogido' });
    expect(r.status).toBe(403);
  });
});