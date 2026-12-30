// Se ejecuta dentro de la pestaña de la red social. Tiene que ser autocontenida.
// Ante cualquier duda sobre el destinatario, corta sin escribir nada.
async function enviarEnPagina(red, contacto, texto, enviar) {
  const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
  const esperar = async (buscar, ms = 20000) => {
    for (let t = 0; t < ms; t += 500) {
      const v = buscar();
      if (v) return v;
      await dormir(500);
    }
    return null;
  };
  const todos = (selector, raiz = document) => [...raiz.querySelectorAll(selector)];
  const limpio = (s) => (s || "").trim().replace(/^@/, "").toLowerCase();
  const buscado = limpio(contacto);
  // El nombre puede venir acompañado de otras cosas (contadores, íconos), así que
  // comparo cada texto suelto y cada "title", no todo el bloque junto.
  const esNombre = (e) =>
    limpio(e.getAttribute("title")) === buscado || (e.children.length === 0 && limpio(e.textContent) === buscado);
  const nombreEn = (raiz) => [raiz, ...todos("*", raiz)].find(esNombre);
  // La caja se busca cada vez: la página puede redibujarla.
  const caja = () => document.querySelector(red.caja);

  // En modo prueba, las fallas describen cómo está armada la página (sin copiar mensajes).
  function diagnostico() {
    const describir = (e) => {
      const partes = [];
      for (let i = 0; e && i < 7; i++, e = e.parentElement) {
        const atributos = ["role", "data-e2e", "data-testid", "data-icon"]
          .filter((a) => e.hasAttribute(a))
          .map((a) => `[${a}=${e.getAttribute(a)}]`)
          .join("");
        partes.push(e.tagName.toLowerCase() + (e.id ? `#${e.id}` : "") + atributos);
      }
      return partes.join(" < ");
    };
    const nombres = todos("body *").filter(esNombre);
    return [
      `ruta: ${location.pathname}`,
      `chats: ${todos(red.item).length} · encabezados: ${todos(red.encabezado).length} · cajas: ${todos(red.caja).length}`,
      `nombre hallado ${nombres.length} veces`,
      ...nombres.slice(0, 4).map((e) => `  nombre: ${describir(e)}`),
      ...todos('[contenteditable="true"], textarea').slice(0, 3).map((e) => `  caja: ${describir(e)}`),
    ].join("\n");
  }
  const falla = (detalle) => ({ ok: false, detalle: enviar ? detalle : `${detalle}\n${diagnostico()}` });

  let paso = "buscar el chat";
  let apretado = false; // ya se intentó enviar

  try {
    // WhatsApp puede tardar bastante en cargar, por eso el margen de un minuto.
    const candidatos =
      (await esperar(() => {
        let hallados = todos(red.item).filter((i) =>
          red.nombre ? todos(red.nombre, i).some(nombreEn) : nombreEn(i)
        );
        // Si un bloque contiene a otro que también coincide, me quedo con el de adentro.
        hallados = hallados.filter((a) => !hallados.some((b) => b !== a && a.contains(b)));
        return hallados.length ? hallados : null;
      }, 60000)) || [];
    if (!todos(red.item).length) return falla("no apareció la lista de chats (¿sesión cerrada o cambió la página?)");
    if (candidatos.length !== 1) return falla(`${candidatos.length} chats coinciden con ese nombre (tiene que ser 1)`);

    const destino = red.clicEnNombre ? nombreEn(candidatos[0]) : candidatos[0];
    for (const tipo of ["mousedown", "mouseup"]) destino.dispatchEvent(new MouseEvent(tipo, { bubbles: true }));
    destino.click();

    paso = "abrir el chat";
    const confirmado = await esperar(() => todos(red.encabezado).some(nombreEn));
    if (!confirmado) return falla("no pude confirmar que se abrió el chat correcto");
    if (!(await esperar(caja))) return falla("no encontré la caja de texto");
    if (!enviar) return { ok: true, detalle: "encontré el chat y la caja de texto (no se envió nada)" };

    paso = "escribir el mensaje";
    await dormir(2000); // que el editor termine de arrancar
    if (caja().textContent.trim()) return falla("ya había un borrador escrito en ese chat");
    caja().focus();
    // Se "pega" el texto para que lo procese el editor de la página. Escribir directo
    // (execCommand) rompe algunos editores.
    const datos = new DataTransfer();
    datos.setData("text/plain", texto);
    caja().dispatchEvent(new ClipboardEvent("paste", { clipboardData: datos, bubbles: true, cancelable: true }));
    // Comparo solo letras y números: los emojis a veces se convierten en imágenes.
    const letras = (s) => (s || "").replace(/[^\p{L}\p{N}]/gu, "");
    const escrito = await esperar(
      () => (letras(texto) ? letras(caja()?.textContent).includes(letras(texto).slice(0, 5)) : !!caja()?.childElementCount),
      5000
    );
    if (!escrito) return falla("no pude escribir el mensaje");
    await dormir(1000);

    paso = "enviar";
    const vacia = () => caja() && !caja().textContent.trim();
    const boton = red.boton ? document.querySelector(red.boton) : null;
    apretado = true;
    if (boton) boton.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    if (!boton || !(await esperar(vacia, 4000))) {
      caja()?.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Enter", code: "Enter", keyCode: 13, which: 13, bubbles: true, cancelable: true })
      );
    }

    if (!(await esperar(vacia, 8000))) {
      // Si la caja desapareció no sé si salió: no se reintenta, para no duplicar.
      if (!caja()) return { ok: false, quizas: true, detalle: "la caja se cerró al enviar; revisá el chat a mano" };
      return falla("escribí el mensaje pero no salió");
    }
    await dormir(3000);
    return { ok: true, detalle: `enviado: "${texto}"` };
  } catch (e) {
    return { ok: false, quizas: apretado, detalle: `falló al ${paso}: ${e.message}` };
  }
}
