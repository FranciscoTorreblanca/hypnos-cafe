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
- [ ] Órdenes, pendiente en el teléfono: combos, descuentos (hoy solo se muestran), pedidos de delivery y reordenar mesas
- [ ] Cobro, pendiente en el teléfono: pago repartido entre varios métodos, foto de evidencia de transferencia, envío del cobro a la terminal de Mercado Pago, ticket de pre-cuenta
- [ ] Recuperar contraseña desde el teléfono
- [ ] Registro de entrada/salida en el teléfono (hoy, si el negocio lo exige, el teléfono pide registrarla en el reloj checador o la web)
- [ ] Uso sin conexión en el teléfono
- [ ] Cocina por producto con tiempos de espera
- [ ] Caja: movimientos y cortes X/Z
- [ ] Notificaciones en el teléfono
- [ ] Resto de secciones (panel, menú, inventario, presupuesto, horarios, historial, reportes, configuración)
- [ ] No eliminar las funciones antiguas del backend hasta que el usuario lo pida (hay usuarios con versiones anteriores)
