'use strict';

exports.config = {
  app_name: [process.env.NEW_RELIC_APP_NAME || 'Properties Market API'],
  license_key: process.env.NEW_RELIC_LICENSE_KEY || '68383a0ab0c08cd965b1bda2c5c33073FFFFNRAL',
  logging: {
    level: process.env.NEW_RELIC_LOG_LEVEL || 'info'
  },
  allow_all_headers: true,
  
  // Habilitar Distributed Tracing para seguir trazas entre servicios
  distributed_tracing: {
    enabled: true
  },
  
  // Configuración para transacciones personalizadas
  transaction_tracer: {
    enabled: true,
    transaction_threshold: 'apdex_f',
    record_sql: 'obfuscated',
    explain_threshold: 500,
    // Capturar todas las transacciones custom
    top_n: 20
  },
  
  // Habilitar captura de eventos personalizados
  custom_insights_events: {
    enabled: true,
    max_samples_stored: 10000
  },
  
  // Configuración para métricas personalizadas
  metrics: {
    enabled: true
  },
  
  // Configuración para segmentos y trazas
  slow_sql: {
    enabled: true
  },
  
  // Configuración para captura de errores
  error_collector: {
    enabled: true,
    ignore_status_codes: [404],
    capture_events: true,
    max_event_samples_stored: 100
  },
  
  // Configuración para Application Logging
  application_logging: {
    enabled: true,
    forwarding: {
      enabled: true,
      max_samples_stored: 10000
    },
    metrics: {
      enabled: true
    },
    local_decorating: {
      enabled: true
    }
  },
  
  attributes: {
    enabled: true,
    exclude: [
      'request.headers.cookie',
      'request.headers.authorization',
      'request.headers.proxyAuthorization',
      'request.headers.setCookie*',
      'request.headers.x*',
      'response.headers.cookie',
      'response.headers.authorization',
      'response.headers.proxyAuthorization',
      'response.headers.setCookie*',
      'response.headers.x*'
    ],
    // Incluir atributos personalizados en todas las trazas
    include: [
      'request.parameters.*',
      'purchase.*',
      'auction.*',
      'flow.*'
    ]
  },
  
  // Configuración para instrumentación
  instrumentation: {
    koa: {
      enabled: true
    },
    'socket.io': {
      enabled: false
    },
    '@socket.io/redis-adapter': {
      enabled: false
    }
  }
};
