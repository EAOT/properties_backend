const dotenv = require('dotenv');
const mqtt = require('mqtt');
const axios = require('axios');
dotenv.config();

const data = {
  username: process.env.SUSCRIBER_USERNAME,
  password: process.env.SUSCRIBER_PASSWORD,
  reconnectPeriod: 0
};

// Properties
let attemptProperties = 0;
let shouldTryAgainProperties = true;
let client_properties;

// Request
let attemptRequest = 0;
let shouldTryAgainRequest = true;
let client_request;

// Validation
let attemptValidation = 0;
let shouldTryAgainValidation = true;
let client_validation;

//auctions
let attemptAuctions = 0;
let shouldTryAgainAuctions = true;
let client_auctions;

// CONNECTIONS
//const client_properties = mqtt.connect(`mqtt://${process.env.SUSCRIBER_HOST}:${process.env.SUSCRIBER_PORT}`, data );
//const client_request = mqtt.connect(`mqtt://${process.env.SUSCRIBER_HOST}:${process.env.SUSCRIBER_PORT}`, data );
//const client_validation = mqtt.connect(`mqtt://${process.env.SUSCRIBER_HOST}:${process.env.SUSCRIBER_PORT}`, data );

function fibonacci(n){
  if (n < 2) return n;
  let a = 0, b = 1;
  for (let i = 2; i <= n; i++){
    [a, b] = [b, a + b];
  }
  return b;
}

function handleAxiosError(clientName, error) {
  if (error.response) {
    console.log(`${clientName}[API], Status:`, error.response.status);
    console.log(`${clientName}[API], Mensaje:`, error.response.data);
  } else if (error.request) {
    console.log(`${clientName}[API], No response received`);
  } else {
    console.log(`${clientName}[API], Error:`, error.message);
  }
}


// Properties suscriber -----------------------------------------------------------------------------------------------------------------------
function connectClientProperties() {
  client_properties = mqtt.connect(`mqtt://${process.env.SUSCRIBER_HOST}:${process.env.SUSCRIBER_PORT}`, data );

  client_properties.on('connect', ()=>{
    console.log("ClientProperties, Nos hemos conectado");
    client_properties.subscribe(process.env.BROKER_TOPIC_PROPERTIES, (error)=>{
      if (error) {
        console.log("ClientProperties, Fallo al subscribirse");
      } else {
        console.log("ClientProperties, Subscripcion exitosa");
        shouldTryAgainProperties = false;
        attemptProperties = 0;
      }
    });
  });

  client_properties.on('message', (topic, message) => {  
    //POST AXIOS, endpoint /properties
    //
    axios.post(`${process.env.API_URL}/properties`, JSON.parse(message.toString()))
      .then(res=>{
        console.log("ClientProperties, Enviando Property a API", res.status);
      })
      .catch(error=>{
        //ignorar 409 (duplicados)
        if (error.response && error.response.status === 409) {
          return;
        }
        handleAxiosError("ClientProperties", error);
      });
    
  });

  client_properties.on('error', (error) => {
    console.error("ClientProperties, Error:", error.message);
    shouldTryAgainProperties = true;
    client_properties.end();
  });

  client_properties.on('close', () => {
    if (shouldTryAgainProperties) {
      attemptProperties++;
      const delay = fibonacci(attemptProperties) * 1000; // en segundos
      setTimeout(() => {
        connectClientProperties();
      }, delay);
    } else {
      attemptProperties = 0;
      shouldTryAgainProperties = false;
    }
  });
}

connectClientProperties();
// ------------------------ -------------------------------------------------------------------------------------------------------------------



// PurchaseRequest suscriber -----------------------------------------------------------------------------------------------------------------------
function connectClientRequest() {
  client_request = mqtt.connect(`mqtt://${process.env.SUSCRIBER_HOST}:${process.env.SUSCRIBER_PORT}`, data );

  client_request.on('connect', ()=>{
    console.log("ClientRequest, Nos hemos conectado");
    client_request.subscribe(process.env.BROKER_TOPIC_REQUEST, (error)=>{
      if (error) {
        console.log("ClientRequest, Fallo al subscribirse");
      } else {
        console.log("ClientRequest, Subscripcion exitosa");
        shouldTryAgainRequest = false;
        attemptRequest = 0;
      }
    });
  });

  client_request.on('message', (topic, message) => {  
    //POST AXIOS, endpoint /purchaserequest
    //
    axios.post(`${process.env.API_URL}/purchaserequest`, JSON.parse(message.toString()))
      .then(res =>{
        console.log("ClientRequest, Enviando PurchaseRequest a API", res.status);
      })
      .catch(error=>{
        //ignorar 409 (duplicados) y 404 (propiedad no encontrada de otros grupos)
        if (error.response && (error.response.status === 409 || error.response.status === 404)) {
          return;
        }
        handleAxiosError("ClientRequest", error);
      });
    
  });

  client_request.on('error', (error) => {
    console.error("ClientRequest, Error:", error.message);
    shouldTryAgainRequest = true;
    client_request.end();
  });

  client_request.on('close', () => {
    if (shouldTryAgainRequest) {
      attemptRequest++;
      const delay = fibonacci(attemptRequest) * 1000; // en segundos
      setTimeout(() => {
        connectClientRequest();
      }, delay);
    } else {
      attemptRequest = 0;
      shouldTryAgainRequest = false;
    }
  });
}

connectClientRequest();
// ------------------------ -------------------------------------------------------------------------------------------------------------------



// PurchaseRequestValidation suscriber -----------------------------------------------------------------------------------------------------------------------
function connectClientValidation() {
  client_validation = mqtt.connect(`mqtt://${process.env.SUSCRIBER_HOST}:${process.env.SUSCRIBER_PORT}`, data );

  client_validation.on('connect', ()=>{
    console.log("ClientValidation, Nos hemos conectado");
    client_validation.subscribe(process.env.BROKER_TOPIC_VALIDATION, (error)=>{
      if (error) {
        console.log("ClientValidation, Fallo al subscribirse");
      } else {
        console.log("ClientValidation, Subscripcion exitosa");
        shouldTryAgainValidation = false;
        attemptValidation = 0;
      }
    });
  });

  client_validation.on('message', (topic, message) => {  
    //PATCH AXIOS, endpoint /purchaserequest
    const data = JSON.parse(message.toString());
    
    if (data.group_id === 16 || data.group_id === "16") {
      console.log("ClientValidation, Ignorando mensaje propio del grupo 16");
      return;
    }
    
    axios.patch(`${process.env.API_URL}/purchaserequest`, data, {
      timeout: 5000
    })
      .then(res=>{
        console.log("ClientValidation, Actualizando PurchaseRequest en API", res.status);
      })
      .catch(error=>{
        //ignorar 404 (purchase requests de otros grupos)
        if (error.response && error.response.status === 404) {
          return;
        }
        if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT' || !error.response) {
          return;
        }
        handleAxiosError("ClientValidation", error);
      });
    
  });

  client_validation.on('error', (error) => {
    console.error("ClientValidation, Error:", error.message);
    shouldTryAgainValidation = true;
    client_validation.end();
  });

  client_validation.on('close', () => {
    if (shouldTryAgainValidation) {
      attemptValidation++;
      const delay = fibonacci(attemptValidation) * 1000;
      setTimeout(() => {
        connectClientValidation();
      }, delay);
    } else {
      attemptValidation = 0;
      shouldTryAgainValidation = false;
    }
  });
}

connectClientValidation();
// ------------------------ -------------------------------------------------------------------------------------------------------------------



// Auctions suscriber -----------------------------------------------------------------------------------------------------------------------
function connectClientAuctions() {
  client_auctions = mqtt.connect(`mqtt://${process.env.SUSCRIBER_HOST}:${process.env.SUSCRIBER_PORT}`, data );

  client_auctions.on('connect', ()=>{
    console.log("ClientAuctions, Nos hemos conectado");
    client_auctions.subscribe(process.env.BROKER_TOPIC_AUCTIONS, (error)=>{
      if (error) {
        console.log("ClientAuctions, Fallo al subscribirse");
      } else {
        console.log("ClientAuctions, Subscripcion exitosa");
        shouldTryAgainAuctions = false;
        attemptAuctions = 0;
      }
    });
  });

  client_auctions.on('message', (topic, message) => {  
    try {
      const data = JSON.parse(message.toString());
      
      if (data.group_id === 16 || data.group_id === "16") {
        console.log("ClientAuctions, Ignorando mensaje propio del grupo 16");
        return;
      }
      
      console.log("ClientAuctions, Mensaje recibido:", data);
      
      //identificar el tipo de operacion
      const operation = data.operation;
      
      if (operation === 'offer') {
        //oferta de subasta
        axios.post(`${process.env.API_URL}/auctions/internal/offer`, data)
          .then(res => {
            console.log("ClientAuctions, Oferta guardada en api", res.status);
          })
          .catch(error => {
            //ignorar 409 (duplicados)
            if (error.response && error.response.status === 409) {
              return;
            }
            handleAxiosError("ClientAuctions[OFFER]", error);
          });
          
      } else if (operation === 'proposal') {
        //propuesta para una subasta
        axios.post(`${process.env.API_URL}/auctions/internal/proposal`, data)
          .then(res => {
            console.log("ClientAuctions, Propuesta guardada en api", res.status);
          })
          .catch(error => {
            // Ignorar 409 (duplicados)
            if (error.response && error.response.status === 409) {
              return;
            }
            handleAxiosError("ClientAuctions[PROPOSAL]", error);
          });
          
      } else if (operation === 'acceptance' || operation === 'rejection') {
        //aceptacion o rechazo de propuesta
        const endpoint = operation === 'acceptance' ? 'acceptance' : 'rejection';
        axios.post(`${process.env.API_URL}/auctions/internal/${endpoint}`, data)
          .then(res => {
            console.log(`ClientAuctions, ${operation} procesado en API`, res.status);
          })
          .catch(error => {
            //ignorar 409 y 404 
            if (error.response && (error.response.status === 409 || error.response.status === 404)) {
              return;
            }
            handleAxiosError(`ClientAuctions[${operation.toUpperCase()}]`, error);
          });
        
      } else {
        console.log("ClientAuctions, Operacion desconocida:", operation);
      }
      
    } catch (parseError) {
      console.error("ClientAuctions, Error parseando mensaje:", parseError.message);
    }
  });

  client_auctions.on('error', (error) => {
    console.error("ClientAuctions, Error:", error.message);
    shouldTryAgainAuctions = true;
    client_auctions.end();
  });

  client_auctions.on('close', () => {
    if (shouldTryAgainAuctions) {
      attemptAuctions++;
      const delay = fibonacci(attemptAuctions) * 1000;
      setTimeout(() => {
        connectClientAuctions();
      }, delay);
    } else {
      attemptAuctions = 0;
      shouldTryAgainAuctions = false;
    }
  });
}

connectClientAuctions();
// ------------------------ -------------------------------------------------------------------------------------------------------------------