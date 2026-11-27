# Docuementación

## Instalación

Para la ejecución del código, se necesita primeramente tener Docker instalado en la máquina. Para ello, se deben correr los siguientes comandos:


1. Para actualizar el sistema y sus paquetes necesarios
```bash
sudo apt update
sudo apt upgrade -y
sudo apt install -y ca-certificates curl gnupg lsb-release
```

2. Para crear el directorio para las llaves GPG de Docker
```bash
sudo install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
sudo chmod a+r /etc/apt/keyrings/docker.asc
```

3. Para agregar el repositorio oficial de Docker
```bash
echo \
  "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] \
  https://download.docker.com/linux/ubuntu \
  $(. /etc/os-release && echo "${UBUNTU_CODENAME:-$VERSION_CODENAME}") stable" | \
  sudo tee /etc/apt/sources.list.d/docker.list > /dev/null
```

4. Para actualizar los repositorios
```bash
sudo apt update
```

5. Para instalar Docker Engine y Docker Compose plugin
```bash
sudo apt install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
```

Es imperativo que esto se realice antes correr el resto del código. Esto es debido a que Docker se encarga de instalar el resto de dependencias instaladas. Además, Docker también realiza las migraciones de las bases de datos necesarias para el almacenamiento de la información. Para ello, se deben levantar los contenedores con

```bash
docker compose build
docker compose up
```

Los paquetes instalados a través de Docker en el backend son:

1. Koa:
> Es un framework para trabajo en aplicaciones web. Permite también el trabajo con APIs.
2. MQTT:
> Cliente que permite la conexión a un broker. Es a través de este que se logra recibir la información de las propiedades, enviar peticiones de compra y recibir las validaciones de compra.
3. Axios: 
> Permite el uso de peticiones a la API. Usando esto se maneja el acceso a la base de datos, permitiendo acceder, agregar y actualizar datos.
4. Sequelize:
> Para el manejo y creación de la base de datos, se utiliza sequelize con postgres.
5. UUID:
> Para la generación de identificadores únicos. Estos son necesarios para las peticiones de compra hacia el broker.
6. Dotenv:
> Permite el manejo de variables de entorno en archivos ```.env```. Permite mantener información sensible oculta de agentes externos.
7. Mathjs:
> Importa la función de fibonacci. Utilizada para manejar la medida de resiliencia que permite realizar reconexión al broker según un delay de fibonacci en caso de error.
8. New Relic:
> Requerida para realizar el monitoreo con New Relic.

Por otro lado, en el lado del frontend, se tienen los siguientes paquetes necesarios:

1. Auth0:
> Para el manejo de inicios de sesión y autenticación de usuairos.
2. React:
> Se utiliza para la creación del lado visual del frontend de la página.

## Seguimiento del Flujo de Monitoreo

Se utilizó New Relic para la implementación de monitoreo del sistema, el cual permite no solamente recibir la información necesaria para hacer seguimiento al flujo del sistema, sino también visualizarla de un modo comprensible para su análisis con, por ejemplo, el uso de gráficos. Este monitoreo se realiza en el lado del backend.

Específicamente, se implementaron dos tipos de monitoreo:

- De Infraestructura:
> Se encarga de monitorear el hardware y sistema operativo del servidor en la EC2. Incluye métricas como el uso de CPU y el espacio en memoria usado. Este monitoreo se realiza cada 5 segundos.

- De Aplicación:
> Se encarga de monitorear el código del sistema. Esto incluye seguimiento de los endpoints, de tiempos de respuesta, queries realizadas a la base de datos y errores detectados durante la ejecución del programa. Este monitoreo se realiza cada vez que ocurre alguna acción en la aplicación. Dado que se está conectado a un broker que envía información cada 5 minutos, se estará realizando como mínimo un monitoreo cada 5 minutos.