/**
 * Middleware de autenticación para desarrollo local
 * Extrae el token JWT del header Authorization y lo decodifica
 * para agregar x-user-sub y x-user-email a los headers
 */

function decodeJWT(token) {
  try {
    // JWT tiene 3 partes: header.payload.signature
    const parts = token.split('.');
    if (parts.length !== 3) {
      return null;
    }
    
    // Decodificar el payload (segunda parte)
    const payload = parts[1];
    // Reemplazar caracteres URL-safe
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = Buffer.from(base64, 'base64').toString('utf-8');
    
    return JSON.parse(jsonPayload);
  } catch (error) {
    console.error('Error decodificando JWT:', error.message);
    return null;
  }
}

async function authMiddleware(ctx, next) {
  // Obtener el header Authorization
  const authHeader = ctx.get('Authorization') || ctx.get('authorization');
  
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.substring(7); // Remover "Bearer "
    const payload = decodeJWT(token);
    
    if (payload) {
      // Extraer información del usuario del payload del JWT
      // Auth0 usa 'sub' para el user ID y puede tener 'email' o varios formatos
      const sub = payload.sub || payload.user_id;
      const email =
        payload.email ||
        payload['https://properties-api/email'] ||
        payload['https://your-app/email'] ||
        payload.name;
      
      if (sub) {
        // Agregar los headers que el backend espera
        ctx.request.headers['x-user-sub'] = sub;
        console.log(`[AUTH] Usuario autenticado: ${sub}`);
      }
      
      if (email) {
        ctx.request.headers['x-user-email'] = email;
        console.log(`[AUTH] Email: ${email}`);
      }
      
      // También podemos guardar el payload completo en ctx.state para uso posterior
      ctx.state.user = payload;
    } else {
      console.warn('[AUTH] Token JWT inválido o mal formado');
    }
  }
  
  await next();
}

module.exports = authMiddleware;
