# Documentación: Correr Aplicación en Local

### Backend
Respecto al frontend, antes de iniciar la ejecución del código, se necesita tener un archivo ```.env``` en la base del repositorio, el cual debe contener las siguientes variables:

```ini
NODE_ENV=${Entorno en que se ejecuta la aplicación (debería ser development)}

POSTGRES_USER=${Usuario de postgres. Si es que el usuario no existe, este se creará}
POSTGRES_PASSWORD=${Contraseña del usuario de postgres}
POSTGRES_DB=${Base de datos de postgres}
POSTGRES_HOST=${Host donde estará la base de datos. Debería ser postgres}


DB_USERNAME=${Nombre del usuario dueño de la base de datos}
DB_PASSWORD=${Contraseña para el manejo de la base de datos}
DB_NAME=${Nombre de la base de datos}
DB_HOST=${Host que maneja la base de datos. Debería ser postgres}
DB_PORT=${Puerto en que estará la base de datos. Por ejemplo, 5432}
DB_DIALECT=${Lenguaje en que se maneja la base de datos. Es decir, postgres}
API_PORT=${Puerto en que se estará corriendo la API. Por ejemplo, 3000}



SUSCRIBER_HOST=${Host del broker al que se deberá conectar el subscriber}
SUSCRIBER_PORT=${Puerto al que se conectará para la conexión con el broker}
SUSCRIBER_USERNAME=${Nombre de usuario a utilizar para conectarse al broker}
SUSCRIBER_PASSWORD=${Contraseña del usuario a utilizar para conectarse al broker}
BROKER_TOPIC_PROPERTIES=${Canal del broker que publica la información de las propiedades}
BROKER_TOPIC_REQUEST=${Canal del broker donde se realizan las peticiones de compra}
BROKER_TOPIC_VALIDATION=${Canal del broker donde se validan las compras realizadas por el canal anterior}
API_URL=${URL de la API}

NEW_RELIC_LICENSE_KEY=${Clave de licencia New Relic para enviar datos de monitoreo}
NEW_RELIC_APP_NAME=${Nombre de la aplicación en el panel de New Relic}
NEW_RELIC_LOG_LEVEL=${Nivel de detalle para los logs de New Relic. Por ejemplo, info}
```

Para ejecutar la aplicación localmente, es importante tener docker instalado. Para empezar, se debe hacer build a los contenedores:

```wsl
docker compose build
```

Una vez que las imágenes de los servicios se terminen de construir, se requiere levantar estos servicios, lo cual se ejecuta en primer plano con:

```wsl
docker compose up
```

Para terminar este proceso, simplemente se debe presionar ```Ctrl + C``` teniendo la consola en que se están corriendo los servicios abierta.

Alternativamente, se pueden correr los servicios en segundo plano usando:

```wsl
docker compose up -d
```

Para este caso, se pueden detener los procesos simplemente usando:

```wsl
docker compose down
```

### Frontend

Para el uso del repositorio del frontend, se requiere también usar un archivo ```.env```, el cual deberá tener las siguientes variables:

```ini
VITE_API_URL=${URL de la API del backend}
VITE_AUTH0_DOMAIN=${Dirección que maneja el inicio y cierre de sesión en Auth0}
VITE_AUTH0_CLIENT_ID=${Id del cliente registrado en Auth0}
VITE_AUTH0_AUDIENCE=${Nombre de la API que se quiere usar en el frontend}
```

Teniendo este archivo en la base del repositorio, se debe correr para instalar las dependencias necesarias:

```wsl
npm install
```

Luego, para que se pueda ver la página en sí, se debe utilizar:

```wsl
npm run dev
```

