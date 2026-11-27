# Documentación: Serverless

Se utilizó Serverless y funciones Lambda para la generación de boletas para cada compra realizada en la página. Para ello, se realizaron los siguientes pasos:

1. Instalar el framework de Serverless

Usando la siguiente línea de código:
```bash
npm install -g serverless
```
Esto permitirá la conexión del repositorio con este servicio.

2. Configurar el AWS CLI

Se instala el AWS CLI, el cual permite hacer conexiones con la cuenta AWS desde consola. Además, se debe configurar usando llaves de acceso de un usuario IAM.

3. Crear ```serverless.yml```

Este archivo define el servicio ```e2-boletas```. Utilizando las llaves de acceso de AWS entregadas anteriormente,  este código maneja el uso del código ```handler.js```, llamandolo y colocando el archivo pdf generado en una bucket. Además, expone la ruta ```/receipt``` para boletas.

4. Crear ```handler.js```

Este es el código en sí que toma la información de la venta realizada y las ordena en un archivo pdf para generar la boleta. Esta es la función lambda definida.

5. Desplegar servicio

Desde consola, se debe ejecutar:

```bash
sls deploy
```

Este código empaquetará la el código de ```handler.js```, genera plantillas de CloudFormation y despliega todas las cosas pertinentes en AWS. Esto además genera un estado local en la carpeta ```.serverless/```.