const config = require('../../config');
const repository = require('../../repositories');
const generateId = require('../../utils/helpers').generateId;
const wompi = require('../../services/wompi.service');
const { cola } = require('../../services/cola.service');

const SHEET = 'Pagos';
const PEDIDOS = 'Pedidos';

async function notificarComercio(comercioId, titulo, mensaje, data = {}) {
  const usuarios = await repository.findAll('Usuarios');
  const comercios = usuarios.filter(u => u.rol === 'comercio' && u.comercioId === comercioId);
  for (const c of comercios) {
    cola.encolar('push-usuario', { userId: c.id, title: titulo, body: mensaje, data });
  }
}

exports.getAll = async (req, res, next) => {
  try {
    const pagos = await repository.findAll(SHEET);
    res.json(pagos);
  } catch (error) {
    next(error);
  }
};

exports.getById = async (req, res, next) => {
  try {
    const pago = await repository.findById(SHEET, req.params.id);
    if (!pago) return res.status(404).json({ error: 'Pago no encontrado' });
    res.json(pago);
  } catch (error) {
    next(error);
  }
};

exports.crearTransaccion = async (req, res, next) => {
  try {
    const { pedidoId, metodo = 'CARD', token, cuotas = 1, telefono, redirectUrl } = req.body;
    if (!pedidoId) {
      return res.status(400).json({ error: 'pedidoId requerido' });
    }
    if (metodo === 'CARD' && !token) {
      return res.status(400).json({ error: 'Se requiere el token de la tarjeta para pagar' });
    }

    // Verificar que el pedido existe y pertenece al usuario
    const pedidos = await repository.findAll(PEDIDOS);
    const pedido = pedidos.find(p => p.id === pedidoId);
    if (!pedido) {
      return res.status(404).json({ error: 'Pedido no encontrado' });
    }
    if (pedido.clienteId !== req.user.id && req.user.rol !== 'admin') {
      return res.status(403).json({ error: 'No autorizado' });
    }
    if (pedido.pagoEstado === 'completado') {
      return res.status(400).json({ error: 'Este pedido ya está pagado' });
    }
    if (['cancelado', 'entregado'].includes(pedido.estado)) {
      return res.status(400).json({ error: 'Este pedido ya no se puede pagar' });
    }

    const referencia = generateId().slice(0, 8).toUpperCase();
    // El monto SIEMPRE sale del pedido en BD, nunca del cliente
    const monto = parseFloat(pedido.total || 0);
    if (!monto || monto <= 0) {
      return res.status(400).json({ error: 'El pedido no tiene un total válido' });
    }
    const amountInCents = Math.round(monto * 100); // Wompi usa centavos

    // Tokens de aceptación y firma de integridad
    const acceptance = await wompi.getAcceptanceTokens();

    const transaction = await wompi.createTransaction({
      amountInCents,
      currency: 'COP',
      reference: referencia,
      customerEmail: req.user.email,
      paymentMethodType: metodo,
      token,
      phoneNumber: telefono,
      installments: cuotas,
      redirectUrl: redirectUrl || `${config.clientUrl}/pago-exitoso?ref=${referencia}`,
      acceptance,
    });

    const pago = {
      id: generateId(),
      pedidoId,
      valor: monto,
      clienteId: req.user.id,
      estado: 'pendiente',
      referencia,
      metodo: 'wompi',
      wompiTransactionId: transaction.id,
      fechaCreacion: new Date().toISOString()
    };
    await repository.create(SHEET, pago);
    if (transaction.status) {
      await aplicarEstadoTransaccion(pago, transaction);
    }

    const checkoutUrl = wompi.generateCheckoutUrl(transaction.id);

    res.json({ 
      checkoutUrl, 
      referencia: pago.referencia, 
      id: pago.id,
      wompiId: transaction.id
    });
  } catch (error) {
    next(error);
  }
};

const ESTADO_MAP = {
  APPROVED: 'completado',
  DECLINED: 'fallido',
  VOIDED: 'anulado',
  ERROR: 'fallido',
  PENDING: 'pendiente',
};

async function aplicarEstadoTransaccion(pago, { id: txId, status }) {
  if (!status) return pago;

  const nuevoEstado = ESTADO_MAP[status] || pago.estado;
  const transaccionId = txId || pago.wompiTransactionId;

  const yaAplicado = nuevoEstado === pago.estado && pago.wompiTransactionId && pago.wompiStatus === status;

  const updates = { estado: nuevoEstado, wompiStatus: status };
  if (transaccionId) updates.wompiTransactionId = transaccionId;
  if (nuevoEstado === 'completado') updates.fechaPago = new Date().toISOString();

  if (!yaAplicado) {
    await repository.update(SHEET, pago.id, updates);
  }

  const pagoEstadoPedido = nuevoEstado === 'completado'
    ? 'completado'
    : nuevoEstado === 'pendiente'
      ? 'pendiente'
      : 'fallido';

  const pedido = await repository.findById(PEDIDOS, pago.pedidoId);
  if (pedido && pedido.pagoEstado !== pagoEstadoPedido) {
    await repository.update(PEDIDOS, pago.pedidoId, { pagoEstado: pagoEstadoPedido });
  }

  if (!yaAplicado && nuevoEstado === 'completado' && pedido) {
    const estabaPendiente = pedido.estado === 'pendiente';
    if (estabaPendiente) {
      await repository.update(PEDIDOS, pago.pedidoId, { pagoEstado: 'completado', estado: 'confirmado' });
    } else if (pedido.pagoEstado !== 'completado') {
      await repository.update(PEDIDOS, pago.pedidoId, { pagoEstado: 'completado' });
    }

    const pidCorto = pago.pedidoId.slice(0, 8);
    if (estabaPendiente) {
      await notificarComercio(
        pedido.comercioId,
        'Pago confirmado 💳',
        `El pedido #${pidCorto} fue pagado en línea y ya está confirmado`,
        { tipo: 'pedido', pedidoId: pago.pedidoId, comercioNombre: '' }
      );
      cola.encolar('push-usuario', {
        userId: pedido.clienteId,
        title: 'Pago confirmado ✅',
        body: `Tu pedido #${pidCorto} fue confirmado y el comercio ya lo está procesando.`,
        data: { tipo: 'pedido', pedidoId: pago.pedidoId },
      });
    }
  }

  return { ...pago, ...updates };
}

function buscarPagoPorReferencia(pagos, referencia) {
  return pagos.find(p => p.referencia === referencia);
}

// GET solo lectura: devuelve el estado local del pago sin tocar Wompi ni la BD.
exports.consultarTransaccion = async (req, res, next) => {
  try {
    const { referencia } = req.params;
    const pagos = await repository.findAll(SHEET);
    const pago = buscarPagoPorReferencia(pagos, referencia);

    if (!pago) {
      return res.status(404).json({ error: 'Pago no encontrado' });
    }
    if (pago.clienteId !== req.user.id && req.user.rol !== 'admin') {
      return res.status(403).json({ error: 'No autorizado' });
    }

    res.json(pago);
  } catch (error) {
    next(error);
  }
};

// POST de reconciliación: consulta Wompi por la referencia del pago (nunca por un
// id enviado por el cliente) y aplica el estado. Cubre webhooks perdidos.
exports.reconciliarTransaccion = async (req, res, next) => {
  try {
    const { referencia } = req.params;
    const pagos = await repository.findAll(SHEET);
    const pago = buscarPagoPorReferencia(pagos, referencia);

    if (!pago) {
      return res.status(404).json({ error: 'Pago no encontrado' });
    }
    if (pago.clienteId !== req.user.id && req.user.rol !== 'admin') {
      return res.status(403).json({ error: 'No autorizado' });
    }

    // El ID de transacción SIEMPRE se resuelve en el servidor.
    let txId = pago.wompiTransactionId;
    if (!txId) {
      try {
        const encontrada = await wompi.getTransactionByReference(referencia);
        if (encontrada?.id) {
          txId = encontrada.id;
          await repository.update(SHEET, pago.id, { wompiTransactionId: txId });
        }
      } catch (e) {
        console.warn('[Pagos] búsqueda por referencia falló:', e.message);
        return res.status(502).json({ error: 'No se pudo consultar la pasarela de pagos' });
      }
    }
    if (!txId) {
      return res.status(404).json({ error: 'Transacción no encontrada en la pasarela' });
    }

    let wompiTransaction;
    try {
      wompiTransaction = await wompi.getTransaction(txId);
    } catch (e) {
      console.warn('[Pagos] consulta de transacción falló:', e.message);
      return res.status(502).json({ error: 'No se pudo consultar la pasarela de pagos' });
    }

    // Defensa: la transacción debe pertenecer a esta referencia de pago.
    if (!wompiTransaction?.reference || wompiTransaction.reference !== pago.referencia) {
      return res.status(409).json({ error: 'La transacción no corresponde a este pago' });
    }

    const actualizado = await aplicarEstadoTransaccion(pago, wompiTransaction);
    res.json(actualizado);
  } catch (error) {
    next(error);
  }
};

exports.webhook = async (req, res, next) => {
  try {
    // Verificar checksum del webhook de eventos
    const signature = req.headers['x-event-checksum'] || req.body?.signature?.checksum;
    if (!wompi.verifyWebhookSignature(req.body, signature)) {
      return res.status(400).json({ error: 'Firma inválida' });
    }

    const { data } = req.body;
    const transaction = data?.transaction || data || {};
    const { id: transactionId, status, reference } = transaction;

    const pagos = await repository.findAll(SHEET);
    const pago = pagos.find(
      p => (reference && p.referencia === reference) || (transactionId && p.wompiTransactionId === transactionId)
    );

    if (!pago) {
      console.warn('Webhook Wompi: pago no encontrado', { reference, transactionId });
      return res.json({ message: 'Pago no encontrado localmente' });
    }

    // La firma ya garantiza autenticidad; verificamos además la referencia para
    // descartar cruces de transacciones.
    if (reference && pago.referencia !== reference) {
      console.warn('Webhook Wompi: referencia no coincide', { reference, pagoRef: pago.referencia });
      return res.status(400).json({ error: 'Referencia no coincide' });
    }

    const actualizado = await aplicarEstadoTransaccion(pago, { id: transactionId, status });
    res.json({ message: 'Webhook procesado', estado: actualizado.estado });
  } catch (error) {
    next(error);
  }
};

// Mantener compatibilidad con método anterior
exports.generarEnlace = async (req, res, next) => {
  try {
    const { pedidoId } = req.body;
    if (!pedidoId) {
      return res.status(400).json({ error: 'pedidoId requerido' });
    }
    const pedido = await repository.findById(PEDIDOS, pedidoId);
    if (!pedido) return res.status(404).json({ error: 'Pedido no encontrado' });
    if (pedido.clienteId !== req.user.id && req.user.rol !== 'admin') {
      return res.status(403).json({ error: 'No autorizado' });
    }
    if (pedido.pagoEstado === 'completado') {
      return res.status(400).json({ error: 'Este pedido ya está pagado' });
    }
    if (['cancelado', 'entregado'].includes(pedido.estado)) {
      return res.status(400).json({ error: 'Este pedido ya no se puede pagar' });
    }
    // El valor SIEMPRE sale del pedido en BD
    const valor = parseFloat(pedido.total || 0);
    if (!valor || valor <= 0) {
      return res.status(400).json({ error: 'El pedido no tiene un total válido' });
    }
    const referencia = generateId().slice(0, 8).toUpperCase();
    const amountInCents = Math.round(valor * 100);
    // Wompi rechaza redirect-url con localhost/http en dev; solo se envía con HTTPS real (prod).
    const clientUrl = config.clientUrl;
    const esHttpsReal = /^https:\/\//.test(clientUrl) && !clientUrl.includes('localhost');
    const redirectUrl = esHttpsReal ? `${clientUrl}/pago-exitoso?ref=${referencia}` : undefined;
    const enlace = wompi.generateCheckoutLink({
      reference: referencia,
      amountInCents,
      currency: 'COP',
      redirectUrl,
    });

    const pago = {
      id: generateId(),
      pedidoId,
      valor,
      clienteId: req.user.id,
      estado: 'pendiente',
      referencia,
      metodo: 'enlace',
      fechaCreacion: new Date().toISOString()
    };
    await repository.create(SHEET, pago);
    res.json({ enlace, referencia: pago.referencia, id: pago.id });
  } catch (error) {
    next(error);
  }
};
