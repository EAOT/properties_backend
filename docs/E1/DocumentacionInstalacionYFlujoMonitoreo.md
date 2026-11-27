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

Los paquetes instalados a través de Docker son:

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

Por otro lado, en el lado del frontend, se tienen los siguientes paquetes necesarios:

1. Auth0:
> Para el manejo de inicios de sesión y autenticación de usuairos.
2. React:
> Se utiliza para la creación del lado visual del frontend de la página.

## Seguimiento del Flujo de Monitoreo

Asumiendo que el Docker fue inicializado en modo no detached, se puede ver la información de las propiedades conforme van llegando desde el broker en la consola. Cada vez que llegan datos al cliente MQTT, la API se encarga de almacenar estos datos en la base de datos. Esta información es enviada al frontend para ser mostrada al usuario. 

Dentro de la página, se pueden realizar peticiones de comprar a una de las propiedades. Estas peticiones se pasan hacia el broker y se almacenan en la base de datos. Una vez que el cliente MQTT escucha que su petición fue aceptada, debe actualizar el estado de esta en la base de datos y mandar la confirmación al frontend.

El frontend maneja sus usuarios usando Auth0. Este permite que los usuarios sean autenticados antes de realizar transacciones. Sin embargo, el frontend no posee la cantidad de capital (llamado wallet) que tiene el cliente. Para asegurarse que la cantidad esté siempre actualizada, se debe pedir esta información al backend cada vez que se quiera acceder a ese dato.

Cabe destacar que todas las interacciones entre el frontend y el backend son mediadas por la API Gateway, la cual se encuentra en AWS. Esta tiene además un Lambda Authorizer, el cual realiza una autenticación del token recibido desde el frontend antes de mandarlo hacia el backend.