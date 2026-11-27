# Documentación: WebPay

Para manejar las transacciones para las ventas de propiedades, se utilizó WebPay en su ambiente de integración, lo que permite una simulación de su uso sin usar dinero real. Esto se realiza utilizando una tarjeta definida por Transbank para este ambiente:

```ini
NUMERO_DE_TARJETA=4051885600446623
CVV=${cualquier valor válido}
FECHA=${cualquier valor válido}

RUT=11.111.111-1
CONTRASENA=123
```

Usar esta información además permite elegir si es que se quiere aceptar o rechazar la transacción, lo cual ayuda para el testeo de la aplicación.

Para la integración, se tuvieron que seguir los siguientes pasos

1. Se instalaron las linrerías oficiales de Transbank para su uso en el lenguaje de programación ```Node.js```.

2. Definir variables de entorno necesarias para hacer la conexión con WebPay. Esto incluye, por ejemplo, la URL provista por Transbank.

3. Implementación de rutas en el backend. Específicamente, se agregaron las siguientes rutas:

- Create: Para generar la solicitud de pago y crear una transacción en WebPay. Debe recibir información sobre el usuario que está pidiendo realizar una transacción, el monto, entre otros.

- Return: Recibe la confirmación del pago desde WebPay. Se debe además guardar el estado de la transacción en una base de datos.

- Commit: Confirma y publica la transacción anteriormente realizada al sistema.

4. Implementación de las vistas de pago en el frontend. Esto implica no solamente el redirigir hacia el ambiente de Transbank, sino también vistas de propias para realizar la transacción, así como una vista que muestra si la venta se desarrollo correctamente, permitiendo descargar la boleta en ese caso.