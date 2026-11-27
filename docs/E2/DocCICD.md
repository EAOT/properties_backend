# Documentación: CI/CD

Se implementó CI/CD utilizando GitHub Actions. Los pasos realizados por el pipeline se encuentran descritos en las carpetas ```.github/workflows``` de cada repositorio.

## Frontend

En el repositorio de frontend, se realizaron las siguientes tareas:

1. Checkout repository 
> Permite acceder al código del repositorio para ser utilizado en el entorno de GitHub Actions por el resto de pasos del flujo de trabajo.

2. Set up Node.js
> Instala Node.js para su uso en el entorno de trabajo. Permite usar comandos npm en los siguientes pasos.

3. Build frontend
> Crea la carpeta ```dist/``` del proyecto. Este paso requiere de los valores del archivo ```.env``` para poder realizarse, los cuales son almacenados en los secretos del repositorio de GitHub.

4. Configure AWS credentials
> Se configura el AWS CLI con las llaves de acceso del usuario IAM. Esos valores se encuentran en los secretos del repositorio de GitHub.

5. Upload build to S3
> A través del usuario IAM configurado en el paso anterior se sube la carpeta ```dist/``` a la bucket S3.

6. Invalidate CloudFront cache
> A través del usuario IAM configurado anteriormente, se invalida la distribución actual en CloudFront. Esto permite que se elimine el cache de la versión anterior de la página, mostrando la versión más actual.

## Backend

1. Checkout code
> Permite acceder al código del repositorio para ser utilizado en el entorno de GitHub Actions por el resto de pasos del flujo de trabajo.

2. Configure AWS Credentials
> Se configura el AWS CLI con las llaves de acceso del usuario IAM. Esos valores se encuentran en los secretos del repositorio de GitHub.

3. Login to Amazon ECR
> Se conecta al sistema de ECR en la cuenta de Amazon. Este es un repositorio remoto que se encuentra dentro del AWS, haciendo más fácil el traspaso hacia EC2 a través de AWS Codedeploy

4. Create Principal Project .env y Create Workers Project .env file
> Crea los archivos ```.env``` para las dos carpetas del repositorio. Puesto que cada uno utiliza su propio archivo de variables de entorno, y dado que se tiene una gran cantidad de estas variables en cada archivo, se colocaron todos los valores en un mismo secreto de repositorio, el cual es formateado para el acceso a los valores.

5. Build and push API/SUSCRIBER/APIREDIS/WORKERS image to ECR
> Cada uno de estos pasos crea el contenedor y sube la imagen al repositorio ECR en la cuenta de Amazon.

6. Clean up .env files
> Para evitar posibles filtraciones de seguridad, este paso se asegura de eliminar los archivos ```.env``` del entorno de trabajo. Para ello, se coloca una condición especial que se asegura que los archivos se eliminen incluso si es que falla alguno de los pasos anteriores.

Puesto que el sistema AWS Codedeploy no se encuentra disponible en la última versión de la Free Tier, los pasos terminan aquí, sin hacer despliegue automático hacia la EC2.