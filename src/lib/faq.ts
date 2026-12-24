// Questions people actually ask, shared by the home page and "Cómo funciona".
export interface Faq { q: string; a: string; }

export const FAQS: Faq[] = [
  { q: "¿Cómo sé que no está arreglado?", a: "Porque no decidimos nosotros. Cuando cierra la venta publicamos una huella de la lista de participantes, y recién después drand, una fuente pública de azar que nadie controla, emite el valor que define al ganador. Al terminar revelamos todos los datos y tu propio navegador puede repetir el sorteo para comprobar que sale lo mismo." },
  { q: "¿Qué son los lingotes?", a: "Son tu saldo en qori: 10 lingotes equivalen a 1 dólar. Se recargan con PayPal (también con tarjeta) o con cripto, y sirven para entrar a cualquier sorteo. No se retiran en efectivo." },
  { q: "Gané. ¿Cómo cobro mi premio?", a: "Te llega un correo con un código de canje, que también queda guardado en tu cuenta, en Mis premios. Escribe por Discord a @shoko_cc y entrégale ese código. No se lo des a nadie más." },
  { q: "¿Qué pasa si el sorteo no se llena?", a: "Cada sorteo indica un mínimo. Si no se alcanza a la hora de cierre, se cancela solo y los lingotes que usaste vuelven a tu saldo al instante." },
  { q: "¿Cómo se juega el bingo?", a: "Compras tarjetas de 24 números y un centro libre. A la hora del sorteo la página se convierte en una sala en vivo: se cantan las bolas, tus tarjetas se marcan solas y gana quien llene primero una tarjeta completa. Si hay empate, el premio se reparte en partes iguales. Puedes elegir tus números hasta 5 minutos antes." },
  { q: "¿Tengo que estar conectado para ganar?", a: "No. Si sale tu ticket, el premio es tuyo aunque no estés viendo. Te avisamos por correo antes de que empiece y también si ganas." },
  { q: "¿Qué es un Suertudo?", a: "Alguien que ha recargado lingotes al menos una vez, desde 1 dólar. Lleva un aro dorado y puede entrar a los sorteos exclusivos." },
  { q: "¿Gano algo por invitar?", a: "Sí, 10 lingotes por cada amigo que entre con tu enlace, recargue y haga su primera compra." },
];
