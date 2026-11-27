# Documentación IaaC

Para la implementación de Infrastructure as a Code, se utilizó Terraform de HashiCorp.

## Configuración inicial

Para utilizar Terraform, se instaló y configuró desde Windows Powershell. Para ello, se siguieron los siguientes pasos:

1. Instalar Terraform.

```bash
winget install Hashicorp.Terraform 
```

2. Instalar AWS CLI.

```bash
winget install Amazon.AWSCLI
```

3. Crear llaves de acceso para un usuario de IAM en AWS.

> Por simplicidad, se utilizó un rol de IAM con permisos de administrador

4. Configurar AWS CLI usando las credenciales creadas anteriormente.

> Se utilizó además la región ```us-east-2```

```bash
aws configure
```

Este último paso es necesario para permitir que Terraform pueda realmente aplicar los cambios que se definirán.

## Comandos relevantes

Para el trabajo con Terraform se tienen los siguientes comandos importantes:

- ```terraform init```: Permite inicializar el proyecto. Este se debe ejecutar la primera vez que se empiece a trabajar en el proyecto. También se debe ejecutar cada vez que se agreguen nuevas carpetas, ya que si no, Terraform no las podrá acceder correctamente.

- ```terraform plan```: Permite ver lo que se estará realizando si es que se aplican los cambios definidos.

- ```terraform apply```: Permite aplicar efectivamente los cambios definidos. Estos se aplicarán en la cuenta AWS configurada.

## Implementación

Para implementar Terraform, se tuvieron que realizar las siguientes cosas:

- Definir el proveedor. 

En ```main.tf```, se definió HashiCorp como el proveedor.

```hcl
terraform {
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }
}
```

- Crear una bucket S3. 

Esta bucket fue creada para almacenar el estado de Terraform.

```hcl
terraform {
  backend "s3" {
    bucket         = "tf-st-34g3b4n645gr46gvf5"
    key            = "path/terraform.tfstate"
    region         = "us-east-2"
  }
}
```

- Crear módulo EC2. 

Para mejor organización, en una subcarpeta se colocaron todos los código relacionadas con la EC2. Para ello, en ```main.tf``` se agregó:

```hcl
module "ec2_principal_instance" {
  source        = "./modules/ec2-instance"
  ami_id           = "ami-0cfde0ea8edd312d4"
  instance_type = "t3.micro"
  name = "ec2principalv2"
}

module "ec2_workers_instance" {
  source        = "./modules/ec2-instance"
  ami_id           = "ami-0cfde0ea8edd312d4"
  instance_type = "t3.micro"
  name = "ec2workers"
}
```

Además, en la carpeta  con los elementos de EC2, se definieron los siguientes archivos:

1. ```variables.tf```, con las variables a utilizar dentro del módulo:

```hcl
variable "ami_id" {
  description = "ID de la AMI para la instancia EC2"
  default     = "ami-0cfde0ea8edd312d4"
}

variable "instance_type" {
  description = "Tipo de instancia EC2"
  default     = "t3.micro"
}

variable "name" {
    description = "El nombre"
}
```

2. ```key.tf```, con los pares de llaves para EC2:

```hcl
resource "aws_key_pair" "ec2_key_pair" {
  key_name = "${var.name}-ssh"
  public_key = file("${var.name}.key.pub")
  
  tags = {
    Name        = "${var.name}-ssh"
    }
}
```

3. ```provider.tf```, con la región en que se trabajó:

```hcl
provider "aws" {
  region = "us-east-2"
}
```

4. ```sg.tf```, con los grupos de seguridad utilizados:

```hcl
resource "aws_security_group" "my_sg" {
  name        = "${var.name}-sg"
  description = "Allow inbound traffic on port 22 (SSH) and 443 (HTTPS)"

  ingress {
    from_port   = 22
    to_port     = 22
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  ingress {
    from_port   = 443
    to_port     = 443
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  ingress {
    from_port   = 80
    to_port     = 80
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = {
    Name        = "${var.name}-sg"
    }
}
```

5. ```outputs.tf```, con la ip elástica asociada a la EC2:

```hcl
output "elastic_ip" {
  value = aws_eip.my_eip.public_ip
}
```

6. ```ec2.tf```, con la definición de la instancia de EC2:

```hcl
resource "aws_instance" "my_instance" {
  ami           = var.ami_id
  instance_type = var.instance_type
  user_data = file("${path.module}/install_nginx.sh")
  key_name = aws_key_pair.ec2_key_pair.key_name
  security_groups = [aws_security_group.my_sg.name]

  tags = {
    Name = var.name
  }
}

resource "aws_eip" "my_eip" {
  instance = aws_instance.my_instance.id
}

resource "aws_eip_association" "my_eip_association" {
  instance_id   = aws_instance.my_instance.id
  allocation_id = aws_eip.my_eip.id
}
```

Dentro de la misma carpeta también se agregaron las siguientes llaves y archivos relevantes:

> ```.terraform.lock.hcl```
> ```ec2principalv2.key```
> ```ec2principalv2.key.pub```
> ```ec2workers.key```
> ```ec2workers.key.pub```
> ```install_nginx.sh```

-  Crear módulos para la API Gateway.

Para ello, se creó una carpeta con los endpoints de la API Gateway normal, y otra para los endpoints de la API Gateway de boletas.

Dentro de cada carpeta, se debió añadir un archivo ```variables.tf```:

```hcl
# Para la API Gateway normal
variable "api_id" {
  description = "ID de la API Gateway"
  type        = string
}

variable "authorizer_id" {
  description = "ID del Lambda Authorizer"
  type        = string
}

# Para la API Gateway de boletas
variable "api_id" {
  description = "ID de la API Gateway"
  type        = string
}

variable "boleta_id" {
  description = "ID del Lambda Boletas"
  type        = string
}
```

Teniendo lo anterior, las rutas se definían del siguiente modo:

```hcl
resource "aws_apigatewayv2_integration" "nombre_de_la_integracion" {
  api_id                 = var.api_id
  integration_type       = "HTTP_PROXY"
  integration_method     = "XXX" # Operación HTTP a realizar
  integration_uri        = "https://ruta"
  payload_format_version = "1.0"
}

resource "aws_apigatewayv2_route" "nombre_del_enrutador" {
  api_id    = var.api_id
  route_key = "XXX /ruta" # Operacion HTTP junto con su ruta
  target    = "integrations/${aws_apigatewayv2_integration.nombre_de_la_integracion.id}"
  authorizer_id       = var.authorizer_id # Solo si es que la ruta requiere autorización
  authorization_type  = "CUSTOM" # Solo si es que la ruta requiere autorización
}
```

- Implementación de Lambda.

Para ello, en ```main.tf``` se añadió la definición de un rol IAM para la ejecución de las funciones Lambda:

```hcl
resource "aws_iam_role" "lambda_exec" {
  name = "lambda_exec_role"
  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Action    = "sts:AssumeRole"
      Effect    = "Allow"
      Principal = { Service = "lambda.amazonaws.com" }
    }]
  })
}

resource "aws_iam_role_policy_attachment" "lambda_basic_execution" {
  role       = aws_iam_role.lambda_exec.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole"
}

resource "aws_iam_role_policy" "pdf_permissions" {
  name = "pdf_s3_permissions"

  role = aws_iam_role.lambda_exec.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect   = "Allow"
      Action   = ["s3:PutObject"]
      Resource = "arn:aws:s3:::e2-boletas-bucket-dev/*"
    }]
  })
}
```

Se crearon también los recursos relacionadas a las funciones Lambda mismas:

```hcl
resource "aws_lambda_function" "nombre_de_la_funcion" {
  function_name = "nombreFuncion"
  handler       = "handlerEspecifico"
  runtime       = "nodejs22.x"
  role          = aws_iam_role.lambda_exec.arn
  filename      = "ruta_donde_se_definio_lambda"
  source_code_hash = filebase64sha256("ruta_donde_se_definio_lambda") 
}

resource "aws_lambda_permission" "nombre_del_permiso" {
  statement_id  = "Permitir_acceso_a_la_API_Gateway_especifica"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.funcion_especifica.function_name
  principal     = "apigateway.amazonaws.com"
  source_arn    = "${aws_apigatewayv2_api.api_especifica.execution_arn}/*/*"
}

# Especificamente para el Lambda de autenticación
resource "aws_apigatewayv2_authorizer" "apigatewayv2_lambda_authorizer" {
  api_id                            = aws_apigatewayv2_api.http_api.id
  authorizer_type                   = "REQUEST"
  authorizer_uri                    = "arn:aws:apigateway:us-east-2:lambda:path/2015-03-31/functions/${aws_lambda_function.auth_lambda.arn}/invocations"
  identity_sources                  = ["$request.header.Authorization"]
  name                              = "AuthLambdaAuthorizer"
  authorizer_payload_format_version = "1.0"
}
```

Se añadió además en una carpeta llamada Lambda las funciones exportadas en formato ```.zip```:

>```Auth0Authorizer.zip```
>```e2-boletas-dev.zip```

- Crear S3 y CloudFront

En ```main.tf```, se definieron los siguientes recursos importantes:

```hcl
# Bucket S3
resource "aws_s3_bucket" "nombre_bucket" {
  bucket = "nombre_de_la_bucket"
  tags = {
    Name        = "Frontend Bucket"
    Environment = "production"
  }
}

# Bloqueo de acceso público
resource "aws_s3_bucket_public_access_block" "nombre_bloqueo" {
  bucket                  = aws_s3_bucket.frontend.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

# Configuración de archivo de índice y de error
resource "aws_s3_bucket_website_configuration" "nombre_configuracion" {
  bucket = aws_s3_bucket.frontend.id

  index_document {
    suffix = "index.html"
  }

  error_document {
    key = "index.html"
  }
}

# Politica de S3
resource "aws_s3_bucket_policy" "nombre_politica" {
  bucket = aws_s3_bucket.frontend.id
  
  policy = jsonencode({
    # Politicas definidas
  })
}

# Archivos en S3
resource "aws_s3_object" "archivos_frontend" {
  for_each      = fileset(ruta_carpeta_dist, "**/*")

  bucket        = aws_s3_bucket.frontend.id
  key           = each.value
  source        = "${ruta_carpeta_dist}/${each.value}"
  etag          = filemd5("${ruta_carpeta_dist}/${each.value}")
  content_type  = lookup(
    {
      # Tipos de archivo posibles
    },
    split(".", each.value)[length(split(".", each.value)) - 1],
    "application/octet-stream"
  )
}

# Configuración de Cloudfront
resource "aws_cloudfront_origin_access_control" "nombre_configuracion" {
  name                              = "${nombre_bucket}-oac"
  description                       = "OAC para ${nombre_bucket}"
  origin_access_control_origin_type = "s3"
  signing_behavior                  = "always"
  signing_protocol                  = "sigv4"
}

# Distribución de Cloudfront
resource "aws_cloudfront_distribution" "nombre_distribucion" {
  enabled             = true
  is_ipv6_enabled     = true
  default_root_object = "index.html"
  price_class         = "PriceClass_All"
  comment             = "Distribucion para frontend"
  
  origin {
    # Origen de los archivos utilizados (S3)
  }

  default_cache_behavior {
    # Comportamiento por defecto
  }

  custom_error_response {
    # Respuesta a error
  }

  custom_error_response {
    # Respuesta a error
  }

  restrictions {
    # Restricciones
  }

  viewer_certificate {
    # Certificado a utilizar
  }

  tags = {
    Name        = "Frontend Distribution"
    Environment = "production"
  }
}

# Politica de cache
resource "aws_cloudfront_cache_policy" "nombre_politica_cache" {
  name        = "${nombre_bucket}-cache-policy"
  comment     = "Cache policy for frontend assets"
  default_ttl = 86400
  max_ttl     = 31536000
  min_ttl     = 0

  parameters_in_cache_key_and_forwarded_to_origin {
    # Configuraciones de cache
  }
}

# Data CORS
data "aws_cloudfront_origin_request_policy" "cors_s3" {
  name = "Managed-CORS-S3Origin"
}

# Politica de headers
resource "aws_cloudfront_response_headers_policy" "nombre_politica_seguridad_headers" {
  name    = "${nombre_bucket}-security-headers"
  comment = "Security headers for frontend"

  security_headers_config {
    # Configuracion de seguridad para headers
  }
}

# Outputs
output "cloudfront_domain_name" {
  description = "URL de CloudFront para acceder al frontend"
  value = "https://${aws_cloudfront_distribution.frontend.domain_name}"
}

output "cloudfront_distribution_id" {
  description = "ID de la distribucion"
  value = aws_cloudfront_distribution.frontend.id
}

output "s3_bucket_name" {
  description = "Nombre del bucket S3"
  value = aws_s3_bucket.frontend.id
}
```


Cabe destacar que la carpeta creada al hacerle build al frontend (es decir, la carpeta ```/dist```) debe estar en el repositorio para ser accedido por este código.
