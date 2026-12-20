# Budget reliability
- [x] Add secured, indexed database summaries for complete balances and monthly spending.
- [x] Use authoritative Till cash in Budget and Till; paginate Budget transaction lists.
- [x] Refresh summaries after financial mutations and offline synchronization; label cached balances.
- [x] Test totals above 1,000 transactions, deductions, tenant access, and the signed-in Budget screen.

# Cost calculator improvements
- [x] Cost quick recipes with ad-hoc named ingredients, automatic totals, suggested price and custom-price margin comparison.
- [x] Add multi-select ingredient deletion and block deletion when any selected ingredient belongs to a recipe.

# Selected security findings
- [x] Replace only selected unrestricted read policies with business-scoped and private-member rules.
- [x] Preserve shared/public menu photos while removing unrestricted storage reads.
- [x] Verify selected protections and update only their finding statuses; all 18 selected findings cleared, other findings untouched.

# Complete report data
- [x] Remove hidden row caps from Performance Data and item history, loading only needed ranges/details.
- [x] Audit and fix dashboard, order/payment history, Till movements, cooking/usage analytics, catalogs, calendar and loyalty lists; retain intentional recent-ticket/session limits.
- [x] Test multi-page retrieval and verify real signed-in Hypnos Café reporting: 1,091 payments, 1,193 orders, 3,346 sold units; verify cross-business denial and offline-cache reload.

## App móvil (iOS y Android)
- [x] Base de la app móvil en `expo/` con los colores de la marca y la conexión al backend preparada
- [x] Inicio de sesión con las cuentas actuales y selección de negocio
- [x] Mesas y órdenes: crear y eliminar mesa, abrir orden, agregar productos con extras y notas, enviar a cocina, quitar productos, dividir en subcuentas, cancelar con motivo
- [x] Cobro con un solo método: efectivo (con cambio), tarjeta o transferencia (con referencia), y propina
- [x] Navegación por pestañas en el teléfono: Mesas, Cocina, Caja y Cuenta
- [x] Cocina por producto con tiempos de espera y aviso cerca del límite; empezar y marcar listo
- [x] Caja: saldo, corte X del turno, cobros por método, movimientos; abrir caja, registrar entradas/salidas (admins) y cerrar con corte Z
- [x] Revisión de Caja móvil: acceso solo admin/facturación, apertura según cortes habilitados, cierre de turnos previos y categorías solo en egresos
- [x] Descuento general por porcentaje y pago repartido entre dos métodos
- [x] Recuperar contraseña desde el teléfono (el enlace abre la página web)
- [x] Revisión de accesibilidad y diseño de la app móvil: etiquetas visibles en los campos, nombres para lector de pantalla, contraste, tamaños de letra y de toque
- [x] Panel de ventas en el teléfono (admins): hoy, ayer, 7 días y mes; ventas, ingreso neto, propinas, por forma de pago y más vendidos
- [x] Historial de órdenes en el teléfono (admins) por periodo, con detalle de productos, pagos y motivo de cancelación
- [x] Horario en el teléfono: próximos 7 días, horas de apertura, turnos propios y del equipo
- [x] Caja en el teléfono: cortes anteriores y conteo por denominaciones al cerrar
- [x] Descuento general por monto fijo en el teléfono
- [x] Registro de entrada/salida: decidido, solo en el reloj checador; el teléfono solo avisa
- [x] Pestañas del teléfono en el orden de la web: Mesas, Panel (solo admins), WiFi (si el negocio lo tiene activo) y Más; Cocina y Caja pasan a Más
- [x] Panel del teléfono rehecho: periodo (hoy, ayer, 7 días, mes) con comparación, números grandes, gráfica de 7 días (ventas/propinas), mapa de calor de 4 semanas con eventos, y el salón ahora
- [x] WiFi en el teléfono: código QR, red, contraseña oculta y compartir
- [x] Presupuesto en el teléfono (admins): disponible, efectivo y tarjeta, delivery por cobrar, el mes (ingresos, costos fijos y variables, resultado), gasto por categoría, gastos fijos con vencimiento, registrar gasto (con deshacer), pagar gasto fijo, transferir entre efectivo y tarjeta, y gastos registrados
- [x] Presupuesto: guardar gasto fijo y vencimiento juntos; impedir que respuestas tardías al guardar o deshacer sustituyan saldos de otro negocio; pruebas y Quick view con datos simulados.
- [x] Presupuesto en el teléfono, completo: deudas con proveedores (alta, edición, borrado, pagos parciales, contar como gasto), crear/editar/eliminar gastos fijos, ajustar saldo al monto real y gastos con fecha anterior; recorrido en Quick view con un negocio de prueba
- [x] Revisión de Presupuesto: confirmar que ediciones/borrados realmente modifican registros; conservar la fecha elegida en la zona horaria del negocio.
- [x] Órdenes en el teléfono: combos con sus opciones, descuento por producto (admins), órdenes de delivery (plataforma, precios propios, lista, entregada, cancelar) y ordenar mesas; recorrido en Quick view con un negocio de prueba
- [x] Revisión de combos móviles: ids estables por producto y guardado sin duplicados; pruebas de solicitudes simultáneas y reintentos posteriores sin duplicar el precio del combo.
- [ ] Órdenes, pendiente en el teléfono: quitar un combo completo de una sola vez y extras o notas en productos de delivery ya agregados
- [ ] Cobro, pendiente en el teléfono: foto de evidencia de transferencia, envío del cobro a la terminal de Mercado Pago, ticket de pre-cuenta
- [ ] Uso sin conexión en el teléfono
- [ ] Notificaciones en el teléfono
- [ ] Resto de secciones en el teléfono (menú, inventario, gestión de horarios, reportes, configuración)
- [ ] No eliminar las funciones antiguas del backend hasta que el usuario lo pida (hay usuarios con versiones anteriores)
