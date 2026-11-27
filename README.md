# properties-backend-E1
# Semantic Versioning

- 1.0.0 : Esta versión incluye las actualizaciones de Admin, como el dashboard, subastas, intercambios y más.
- 1.1.0 : Esta versión agrega la funcionalidad de descuentos tanto para administradores como para usuarios. Los administradores pueden agregar descuentos a las propiedades que ofrecen y los usuarios pueden ver estos descuentos y comprar a un precio reducido.
- 1.2.0 : Esta versión introduce la funcionalidad de WebSockets para notificaciones en tiempo real sobre actualizaciones de compras. Los usuarios podrán ver las actualizaciones de sus visitas en tiempo real.
    - 1.2.1 : Corrección de bug en la reconexión automática de WebSockets cuando se pierde la conexión con el servidor. Se mejoró el manejo de eventos desconectados para evitar problemas en el cliente.
- 1.3.0 : Esta versión implementa la integración con New Relic para el monitoreo de la aplicación. Se ha añadido un servicio de trazabilidad para rastrear flujos específicos dentro de la aplicación, que incluyen el flujo de subastas y el de compra de una reserva.
    - 1.3.1 : Corrección de conflicto entre New Relic y Socket.IO que causaba stack overflows en producción. Se deshabilitó la instrumentación automática de Socket.IO en New Relic para mantener la estabilidad del servidor.
