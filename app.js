"use strict";
const CLAVE = "planner";
const MESES = ["enero","febrero","marzo","abril","mayo","junio","julio","agosto","septiembre","octubre","noviembre","diciembre"];
const DIAS = ["lunes","martes","miércoles","jueves","viernes","sábado","domingo"];

let datos = {};
try { datos = JSON.parse(localStorage.getItem(CLAVE)) || {}; } catch { datos = {}; }

const $ = s => document.querySelector(s);
const cap = s => s[0].toUpperCase() + s.slice(1);
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const dos = n => String(n).padStart(2, "0");
const iso = d => `${d.getFullYear()}-${dos(d.getMonth()+1)}-${dos(d.getDate())}`;
const mas = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12);
const diaSemana = d => (d.getDay() + 6) % 7;
const lunes = d => mas(d, -diaSemana(d));
const hoy = () => mas(new Date(), 0);

let fecha = hoy();
let pestana = "dia";

function guardar(k, v) {
  if (v === "" || v === false || v == null) delete datos[k]; else datos[k] = v;
  try { localStorage.setItem(CLAVE, JSON.stringify(datos)); }
  catch { avisar("No se ha podido guardar: el móvil no deja escribir"); }
}
function avisar(t) {
  const a = $("#aviso"); a.textContent = t; a.classList.add("ver");
  clearTimeout(avisar.t); avisar.t = setTimeout(() => a.classList.remove("ver"), 2200);
}

/* piezas */
const linea = (k, extra = "") => `<input type="text" data-k="${k}" value="${esc(datos[k])}" autocomplete="off" enterkeyhint="done" ${extra}>`;
const area = (k, extra = "") => `<textarea rows="1" data-k="${k}" ${extra}>${esc(datos[k])}</textarea>`;
const campo = (k, titulo, pista = "") => `<div class="campo"><label for="${k}">${titulo}</label>${area(k, `id="${k}" placeholder="${pista}"`)}</div>`;
const caja = (k, titulo, sub = "") => `<div class="caja"><h3><label for="${k}">${titulo}</label></h3>${sub ? `<p>${sub}</p>` : ""}${area(k, `id="${k}"`)}</div>`;
const tarea = (k, etiqueta) => `<div class="fila"><input type="checkbox" class="marca" data-k="${k}:ok" ${datos[k+":ok"] ? "checked" : ""} aria-label="Hecho">${linea(k, `aria-label="${etiqueta}"`)}</div>`;

/* cuántas filas enseñar: las mínimas, o hasta la última escrita más una libre */
function filas(prefijo, min) {
  let ult = -1;
  for (const k in datos) if (k.startsWith(prefijo)) ult = Math.max(ult, parseInt(k.slice(prefijo.length), 10));
  return Math.max(min, ult + 2);
}
const lista = (prefijo, min, etiqueta) => `<div id="l-${prefijo}">` +
  Array.from({length: filas(prefijo, min)}, (_, i) => tarea(prefijo + i, etiqueta)).join("") +
  `</div><button type="button" class="enlace" data-mas="${prefijo}" data-et="${etiqueta}">Añadir otra línea</button>`;

/* cabeceras */
const flechas = (dentro, que) => `<div class="paso"><button type="button" data-mover="-1" aria-label="${que} anterior">‹</button>${dentro}<button type="button" data-mover="1" aria-label="${que} siguiente">›</button></div>`;
const flecha = (n, que) => `<button type="button" data-mover="${n}" aria-label="${que} ${n < 0 ? "anterior" : "siguiente"}">${n < 0 ? "‹" : "›"}</button>`;
const titulo = (grande, pequeno, que) => `<div class="titulo"><div><h1>${grande}</h1><p>${pequeno}</p></div>${que ? `<div class="giro">${flecha(-1, que)}${flecha(1, que)}</div>` : ""}</div>`;

function tira() {
  const l = lunes(fecha);
  return `<div class="tira">` + DIAS.map((n, i) => {
    const d = mas(l, i);
    return `<button type="button" data-ir="${iso(d)}" ${iso(d) === iso(fecha) ? 'aria-current="date"' : ""} aria-label="${n} ${d.getDate()}">${n.slice(0,2)}<b>${d.getDate()}</b></button>`;
  }).join("") + `</div>`;
}
const rangoSemana = () => {
  const a = lunes(fecha), b = mas(a, 6);
  return a.getMonth() === b.getMonth()
    ? `del ${a.getDate()} al ${b.getDate()} de ${MESES[b.getMonth()]}`
    : `del ${a.getDate()} de ${MESES[a.getMonth()]} al ${b.getDate()} de ${MESES[b.getMonth()]}`;
};

const GOTA = `<svg viewBox="0 0 24 32" aria-hidden="true"><path d="M12 2C8 10 3 15 3 21a9 9 0 0 0 18 0c0-6-5-11-9-19z"/></svg>`;

/* Chibis: van cifrados en chibis.enc y solo se abren con la clave.
   Se compran con monedas: 1 por tarea completada, con un máximo al día para que cada uno cueste meses. */
const CLAVE_CHIBIS = "planner-chibis";
let chibis = [];
try { chibis = JSON.parse(localStorage.getItem(CLAVE_CHIBIS)) || []; } catch { chibis = []; }

const MAX_DIA = 5;
function ganadas() {
  const porDia = {};
  for (const k in datos) if (/^d:[\d-]+:t\d+:ok$/.test(k) && datos[k.slice(0, -3)]) porDia[k.slice(2, 12)] = (porDia[k.slice(2, 12)] || 0) + 1;
  return Object.values(porDia).reduce((suma, n) => suma + Math.min(n, MAX_DIA), 0);
}
const gastadas = () => Object.keys(datos).filter(k => /^c:.+:pagado$/.test(k)).reduce((suma, k) => suma + datos[k], 0);
const monedas = () => Math.max(0, ganadas() - gastadas());
const abierto = c => !!datos[`c:${c.id}:abierto`];
const enMonedas = n => `${n} ${n === 1 ? "moneda" : "monedas"}`;

/* los que valen 0 vienen abiertos */
function desbloquear() {
  for (const c of chibis) if (!abierto(c) && c.precio === 0) guardar(`c:${c.id}:abierto`, iso(hoy()));
}
function comprar(id) {
  const c = chibis.find(x => x.id === id);
  if (!c || abierto(c) || monedas() < c.precio) return;
  if (!confirm(`¿Desbloquear a ${c.nombre} por ${enMonedas(c.precio)}?`)) return;
  guardar(`c:${id}:pagado`, c.precio);
  guardar(`c:${id}:abierto`, iso(hoy()));
  pintar(false); avisar(`¡Has desbloqueado a ${c.nombre}!`);
}
/* quién sale hoy: el fijo; si no, el recién desbloqueado; si no, van rotando por días */
function deHoy() {
  const pueden = chibis.filter(c => abierto(c) && !datos[`c:${c.id}:oculto`]);
  if (!pueden.length) return;
  const desde = deIso(datos[`c:${pueden[0].id}:abierto`]);
  return pueden.find(c => c.id === datos.fijo)
    || pueden.findLast(c => c.precio && datos[`c:${c.id}:abierto`] === iso(hoy()))
    || pueden[Math.max(0, Math.round((hoy() - desde) / 864e5)) % pueden.length];
}

let turno = 0;
function recados(c, ahora = new Date()) {
  const d = hoy(), p = `d:${iso(d)}:`, h = ahora.getHours(), r = [];
  for (const [dia, cuando] of [[d, "Hoy"], [mas(d, 1), "Mañana"]]) {
    const y = `y:${dia.getFullYear()}-${dia.getMonth()}:`;
    for (let i = 0; i < filas(y, 0); i++)
      if (datos[y+i] && parseInt(datos[y+i+":dia"], 10) === dia.getDate()) r.push(`${cuando} toca: ${datos[y+i]}`);
  }
  for (let t = h; t <= Math.min(h + 2, 21); t++) if (datos[p+"h"+t]) r.push(`A las ${t}:00 tienes: ${datos[p+"h"+t]}`);
  for (let i = 0; i < filas("r:", 0); i++) if (datos["r:"+i]) r.push(`Acuérdate: ${datos["r:"+i]}`);
  const quedan = [];
  for (let i = 0; i < filas(p+"t", 0); i++) if (datos[p+"t"+i] && !datos[p+"t"+i+":ok"]) quedan.push(datos[p+"t"+i]);
  if (quedan.length) r.push(quedan.length === 1 ? `Solo te queda: ${quedan[0]}. ¡Tú puedes!` : `Te quedan ${quedan.length} cosas. Empieza por: ${quedan[0]}`);
  const agua = +datos[p+"agua"] || 0;
  if (agua < 8) r.push(agua ? `Llevas ${agua} de 8 vasos. ¿Otro traguito?` : "¿Ya has bebido agua? Venga, un vasito");
  if (h >= 14 && h < 17 && !datos[p+"comida"]) r.push("¿Has comido ya? No te lo saltes");
  if (h >= 21 && !datos[p+"gracias"]) r.push("Antes de dormir, apunta algo bueno de hoy");
  r.push(...c.frases);
  return r;
}
function chibi() {
  const c = deHoy();
  if (!c) return "";
  const r = recados(c);
  return `<button type="button" class="chibi" data-chibi aria-label="${esc(c.nombre)}: ver otro recado"><img src="${esc(c.img)}" alt=""><span class="globo" aria-live="polite"><span id="recado">${esc(r[turno % r.length] ?? "Hola")}</span><small>${esc(c.nombre)}</small></span></button>`;
}

function coleccion() {
  const tengo = monedas();
  if (!chibis.length) return `<form class="clave"><label for="clave-yo">¿Tienes una clave?</label><div class="fila"><input type="text" id="clave-yo" autocapitalize="none" autocomplete="off" autocorrect="off"><button type="submit" class="enlace">Usar</button></div></form>`;
  return `<h2>Mis chibis</h2><p><b>Tienes ${enMonedas(tengo)}</b></p><p class="nota">Ganas 1 por cada tarea del día completada, hasta ${MAX_DIA} al día. Elige a quién desbloquear con ellas. Los que tengas van rotando, salvo que dejes uno fijo.</p><div class="coleccion">` +
    chibis.map(c => abierto(c)
      ? `<div class="carta"><img src="${esc(c.img)}" alt=""><h3>${esc(c.nombre)}</h3>
          <button type="button" class="ficha" data-sale="${c.id}" aria-pressed="${!datos[`c:${c.id}:oculto`]}">que salga</button>
          <button type="button" class="ficha" data-fijo="${c.id}" aria-pressed="${datos.fijo === c.id}">siempre</button></div>`
      : `<div class="carta cerrada"><span aria-hidden="true">?</span><h3>${esc(c.nombre)}</h3>
          <button type="button" class="ficha" data-comprar="${c.id}" ${tengo < c.precio ? "disabled" : ""}>${enMonedas(c.precio)}</button>
          ${tengo < c.precio ? `<p>te faltan ${c.precio - tengo}</p>` : ""}</div>`).join("") + `</div>`;
}

const CLAVE_PASE = "planner-clave", CLAVE_PUERTA = "planner-puerta";
const paqueteValido = p => p?.planner_chibis === 1 && Array.isArray(p.chibis) && p.chibis.every(c =>
  /^[a-z0-9-]+$/.test(c?.id) && typeof c.nombre === "string" && /^data:image\/[a-z+.-]+;base64,/.test(c.img) &&
  Number.isInteger(c.precio) && c.precio >= 0 && Array.isArray(c.frases) && c.frases.every(f => typeof f === "string"));

/* devuelve true si la clave abre el paquete; lanza error si no se ha podido descargar */
async function abrirChibis(clave) {
  const r = await fetch("chibis.enc");
  if (!r.ok) throw new Error(r.status);
  const b = new Uint8Array(await r.arrayBuffer());
  const texto = clave.trim().toLowerCase();
  let p;
  try {
    const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(texto), "PBKDF2", false, ["deriveKey"]);
    const k = await crypto.subtle.deriveKey({name: "PBKDF2", hash: "SHA-256", salt: b.slice(0, 16), iterations: 600000}, base, {name: "AES-GCM", length: 256}, false, ["decrypt"]);
    p = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name: "AES-GCM", iv: b.slice(16, 28)}, k, b.slice(28))));
  } catch { return false; }
  if (!paqueteValido(p)) return false;
  chibis = p.chibis;
  localStorage.setItem(CLAVE_CHIBIS, JSON.stringify(chibis));
  localStorage.setItem(CLAVE_PASE, texto);
  return true;
}

async function probarClave(campo) {
  if (!campo.value.trim()) return;
  let vale;
  try { vale = await abrirChibis(campo.value); }
  catch { return avisar("Sin conexión: prueba cuando tengas internet"); }
  if (!vale) return avisar("Esa clave no es");
  cerrarPuerta(); campo.blur(); desbloquear(); pintar();
}
function cerrarPuerta() { localStorage.setItem(CLAVE_PUERTA, "1"); $("#puerta").hidden = true; }

const vistas = {
  dia() {
    const f = iso(fecha), p = `d:${f}:`;
    const nombre = datos.nombre ? `, ${esc(datos.nombre)}` : "";
    const saludo = f === iso(hoy()) ? `Hola${nombre}` : cap(MESES[fecha.getMonth()]) + " " + fecha.getFullYear();
    const agua = +datos[p+"agua"] || 0;
    const horas = Array.from({length: 15}, (_, i) => i + 7);
    return [
      `<div class="titulo"><span class="num">${fecha.getDate()}</span><div><h1>${cap(DIAS[diaSemana(fecha)])}</h1><p>${saludo}</p></div></div>` + flechas(tira(), "Día") + (f === iso(hoy()) ? chibi() : ""),
      campo(p+"gracias", "Hoy agradezco", "algo pequeño también vale") +
      campo(p+"meta", "Mi objetivo del día", "si solo hago una cosa…") +
      `<h2>Por hacer</h2>` + lista(p+"t", 5, "Tarea") +
      `<button type="button" class="enlace" data-ayer style="margin-left:18px">Traer lo pendiente de ayer</button>` +
      `<h2>Horario</h2>` + horas.map(h => `<div class="fila"><span class="hora">${h}:00</span>${linea(p+"h"+h, `aria-label="${h}:00"`)}</div>`).join("") +
      `<h2>Cuidarme</h2>` + caja(p+"ejercicio", "Movimiento") + caja(p+"mimo", "Autocuidado") +
      `<div class="campo"><label>Agua</label><div class="agua">` +
      Array.from({length: 8}, (_, i) => `<button type="button" data-agua="${i+1}" aria-pressed="${i < agua}" aria-label="${i+1} vasos">${GOTA}</button>`).join("") +
      `</div></div>` +
      `<h2>Comidas</h2>` + campo(p+"desayuno", "Desayuno") + campo(p+"comida", "Comida") + campo(p+"cena", "Cena")
    ];
  },
  semana() {
    const l = lunes(fecha), w = `w:${iso(l)}:`;
    const tipos = [["animo","Me digo bonito"],["capricho","Un capricho"],["gesto","Un gesto amable"],["ojo","Que no se olvide"],["mas","Y además"]];
    return [
      titulo("Mi semana", rangoSemana(), "Semana"),
      DIAS.map((n, i) => {
        const f = iso(mas(l, i));
        return `<section class="dia-sem ${f === iso(hoy()) ? "es-hoy" : ""}"><button type="button" data-dia="${f}">${cap(n)} ${mas(l, i).getDate()}<small>ver día</small></button>` +
          tipos.map(([c, t]) => `<div class="fila"><label for="d:${f}:${c}">${t}</label>${linea(`d:${f}:${c}`, `id="d:${f}:${c}"`)}</div>`).join("") + `</section>`;
      }).join("") +
      `<h2>Notas de la semana</h2>` + caja(w+"notas", "Lo que quiera apuntar")
    ];
  },
  mes() {
    const a = fecha.getFullYear(), m = fecha.getMonth(), p = `m:${a}-${dos(m+1)}:`;
    const primero = new Date(a, m, 1, 12), total = new Date(a, m+1, 0).getDate();
    const conAlgo = new Set(Object.keys(datos).filter(k => k.startsWith("d:")).map(k => k.slice(2, 12)));
    let cal = DIAS.map(n => `<span>${n === "miércoles" ? "X" : n[0].toUpperCase()}</span>`).join("") + `<span></span>`.repeat(diaSemana(primero));
    for (let d = 1; d <= total; d++) {
      const f = iso(new Date(a, m, d, 12));
      cal += `<button type="button" data-dia="${f}" class="${f === iso(hoy()) ? "es-hoy" : ""} ${conAlgo.has(f) ? "con" : ""}">${d}</button>`;
    }
    const temas = ["amigas","familia","amor","ánimo","salud","trabajo","alimentación","ocio","deporte","dinero","espiritualidad"];
    const niveles = [["autocuidado","Autocuidado"],["animo","Ánimo"],["dieta","Alimentación"],["forma","Forma física"],["estres","Estrés (10 = muy tranquila)"],["productividad","Productividad"],["equilibrio","Equilibrio de vida"]];
    return [
      titulo(cap(MESES[m]), a, "Mes"),
      `<div class="cal">${cal}</div>` +
      `<h2>Intenciones del mes</h2>` +
      caja(p+"bienestar", "Bienestar", "alimentación, deporte, ánimo") +
      caja(p+"trabajo", "Trabajo", "estudios, carrera") +
      caja(p+"relaciones", "Relaciones", "amigas, familia, pareja") +
      caja(p+"ocio", "Ocio", "planes, viajes, aficiones") +
      caja(p+"dinero", "Finanzas", "presupuesto, ahorro") +
      caja(p+"alma", "Espiritualidad", "creencias, reflexión") +
      `<h2>Metas personales</h2>` + lista(p+"mp", 4, "Meta personal") +
      `<h2>Metas de trabajo</h2>` + lista(p+"mt", 4, "Meta de trabajo") +
      `<h2>Notas</h2>` + caja(p+"notas", "Del mes") +
      `<h2>Repaso del mes</h2>` +
      campo(p+"logroP", "Mi mayor logro personal") + campo(p+"logroT", "Mi mayor logro en el trabajo") +
      campo(p+"prodSi", "Rendí más cuando…") + campo(p+"prodNo", "Rendí menos cuando…") +
      campo(p+"animoSi", "Mejor me sentí cuando…") + campo(p+"animoNo", "Peor me sentí cuando…") +
      campo(p+"reto", "Lo más difícil del mes y qué haré distinto") +
      `<h2>¿Cómo me siento?</h2><div class="escala"><span>1, hay que mejorar</span><span>10, no cambies nada</span></div>` +
      niveles.map(([c, t]) => {
        const v = +datos[p+"n:"+c] || 0;
        return `<div class="nivel"><span>${t}</span><div>` + Array.from({length: 10}, (_, i) =>
          `<button type="button" data-nivel="${p}n:${c}" data-v="${i+1}" class="${i+1 < v ? "lleno" : ""}" aria-pressed="${i+1 === v}" aria-label="${t}: ${i+1}">${i+1}</button>`).join("") + `</div></div>`;
      }).join("") +
      `<h2>El mes que viene me centro en</h2><div class="fichas">` +
      temas.map(t => `<button type="button" class="ficha" data-ficha="${p}f:${t}" aria-pressed="${!!datos[p+"f:"+t]}">${t}</button>`).join("") + `</div>`
    ];
  },
  anio() {
    const a = fecha.getFullYear();
    return [
      titulo(String(a), "el año de un vistazo", "Año"),
      MESES.map((n, m) => `<section class="mes-anio" id="mes-${m}"><h3>${cap(n)}</h3><div class="guia"><span>día</span><span>plan</span></div>` +
        Array.from({length: filas(`y:${a}-${m}:`, 4)}, (_, i) => {
          const k = `y:${a}-${m}:${i}`;
          return `<div class="fila">${linea(k+":dia", 'inputmode="numeric" maxlength="5" aria-label="Día"')}${linea(k, 'aria-label="Plan o fecha especial"')}</div>`;
        }).join("") + `</section>`).join("")
    ];
  },
  yo() {
    const instalada = navigator.standalone || matchMedia("(display-mode: standalone)").matches;
    return [
      titulo("Mi rincón", "tus cosas se quedan en este móvil"),
      campo("nombre", "¿Cómo te llamas?", "para saludarte") +
      coleccion() +
      `<h2>Que mi chibi me recuerde</h2><p class="nota">Lo que escribas aquí te lo dirá en la pantalla de hoy.</p>` +
      Array.from({length: filas("r:", 3)}, (_, i) => `<div class="fila">${linea("r:"+i, 'aria-label="Recordatorio"')}</div>`).join("") +
      (instalada ? "" : `<h2>Ponla en tu pantalla de inicio</h2><ol class="pasos"><li>Abre esta página en Safari.</li><li>Toca el botón de compartir.</li><li>Elige «Añadir a pantalla de inicio».</li></ol><p class="nota">Hazlo antes de empezar a escribir: la app instalada guarda sus datos aparte de Safari.</p>`) +
      `<h2>Copia de seguridad</h2><p class="nota">Si borras la app o cambias de móvil, se pierde lo escrito. Guarda una copia de vez en cuando, por ejemplo en Archivos o iCloud.</p>` +
      `<button type="button" class="boton" data-copia>Guardar copia</button>` +
      `<label class="boton suave" style="text-align:center;cursor:pointer">Recuperar una copia<input type="file" id="recuperar" accept=".json,application/json" hidden></label>`
    ];
  }
};

function crecer(t) { t.style.height = "auto"; t.style.height = t.scrollHeight + "px"; }
function pintar(arriba = true) {
  desbloquear();
  const y = scrollY;
  const [cab, cuerpo] = vistas[pestana]();
  $("#cabecera").innerHTML = cab;
  $("#vista").innerHTML = cuerpo;
  document.querySelectorAll("#menu button").forEach(b => b.toggleAttribute("aria-current", b.dataset.tab === pestana));
  $("#cinta").hidden = pestana === "yo" || iso(fecha) === iso(hoy());
  document.querySelectorAll("textarea").forEach(crecer);
  scrollTo(0, arriba ? 0 : y);
}

function mover(n) {
  if (pestana === "dia") fecha = mas(fecha, n);
  else if (pestana === "semana") fecha = mas(fecha, 7 * n);
  else if (pestana === "mes") fecha = new Date(fecha.getFullYear(), fecha.getMonth() + n, 1, 12);
  else fecha = new Date(fecha.getFullYear() + n, fecha.getMonth(), 1, 12);
  pintar();
}
const deIso = s => { const [a, m, d] = s.split("-").map(Number); return new Date(a, m-1, d, 12); };

function traerAyer() {
  const de = `d:${iso(mas(fecha, -1))}:t`, a = `d:${iso(fecha)}:t`;
  const ya = new Set(), pendientes = [];
  for (let i = 0; i < filas(a, 0); i++) if (datos[a+i]) ya.add(datos[a+i]);
  for (let i = 0; i < filas(de, 0); i++) if (datos[de+i] && !datos[de+i+":ok"] && !ya.has(datos[de+i])) pendientes.push(datos[de+i]);
  let i = 0;
  for (const t of pendientes) { while (datos[a+i]) i++; guardar(a+i+":ok", false); guardar(a+i, t); }
  pintar(false);
  avisar(pendientes.length ? `${pendientes.length === 1 ? "1 tarea traída" : pendientes.length + " tareas traídas"}` : "No hay nada pendiente de ayer");
}

async function copiar() {
  const archivo = new File([JSON.stringify(datos)], `planner-${iso(hoy())}.json`, {type: "application/json"});
  if (navigator.canShare?.({files: [archivo]})) {
    try { await navigator.share({files: [archivo]}); } catch { /* cerró el menú */ }
    return;
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(archivo); a.download = archivo.name; a.click();
  URL.revokeObjectURL(a.href);
  avisar("Copia guardada");
}

async function recuperar(archivo) {
  let copia;
  try { copia = JSON.parse(await archivo.text()); } catch { copia = null; }
  const vale = copia && typeof copia === "object" && !Array.isArray(copia) &&
    Object.keys(copia).every(k => /^(nombre|inicio|fijo|[dwmyrc]:[^"<>]+)$/.test(k));
  if (!vale) return avisar("Ese archivo no es una copia del planner");
  if (!confirm("La copia sustituirá lo que hay ahora en el planner. ¿Seguir?")) return;
  datos = copia;
  localStorage.setItem(CLAVE, JSON.stringify(datos));
  pintar(); avisar("Copia recuperada");
}

document.addEventListener("input", e => {
  const t = e.target, k = t.dataset.k;
  if (!k) return;
  if (t.type === "checkbox") t.dataset.antes = ganadas();
  guardar(k, t.type === "checkbox" ? t.checked : t.value);
  if (t.tagName === "TEXTAREA") crecer(t);
});
document.addEventListener("change", e => {
  const f = e.target.files?.[0];
  if (e.target.id === "recuperar" && f) recuperar(f);
  if (e.target.matches(".marca")) {
    const antes = +e.target.dataset.antes;
    if (chibis.length && ganadas() > antes) avisar("+1 moneda");
  }
});
document.addEventListener("submit", e => {
  e.preventDefault();
  if (e.target.matches(".clave")) probarClave(e.target.querySelector("input"));
});
document.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.matches("input[type=text]") && !e.target.closest(".clave")) e.target.blur(); });
/* con el teclado abierto, el menú estorba */
document.addEventListener("focusin", e => { if (e.target.matches("input[type=text],textarea")) document.body.classList.add("escribiendo"); });
document.addEventListener("focusout", () => setTimeout(() => {
  if (!document.activeElement?.matches("input[type=text],textarea")) document.body.classList.remove("escribiendo");
}, 100));

document.addEventListener("click", e => {
  const b = e.target.closest("button");
  if (!b) return;
  const d = b.dataset;
  if (d.tab) { pestana = d.tab; pintar(); if (pestana === "anio" && fecha.getMonth()) $("#mes-" + fecha.getMonth()).scrollIntoView(); }
  else if (b.id === "cinta") { fecha = hoy(); pintar(); }
  else if (d.mover) mover(+d.mover);
  else if (d.ir) { fecha = deIso(d.ir); pintar(false); }
  else if (d.dia) { fecha = deIso(d.dia); pestana = "dia"; pintar(); }
  else if (d.agua) {
    const k = `d:${iso(fecha)}:agua`;
    guardar(k, +datos[k] === +d.agua ? +d.agua - 1 || "" : +d.agua); pintar(false);
  }
  else if (d.nivel) { guardar(d.nivel, +datos[d.nivel] === +d.v ? "" : +d.v); pintar(false); }
  else if (d.ficha) { guardar(d.ficha, !datos[d.ficha]); b.setAttribute("aria-pressed", !!datos[d.ficha]); }
  else if (d.mas) {
    const caja = document.getElementById("l-" + d.mas);
    caja.insertAdjacentHTML("beforeend", tarea(d.mas + caja.children.length, d.et));
    caja.lastElementChild.querySelector("input[type=text]").focus();
  }
  else if (d.comprar) comprar(d.comprar);
  else if (d.sale) { const k = `c:${d.sale}:oculto`; guardar(k, !datos[k]); if (datos[k] && datos.fijo === d.sale) guardar("fijo", ""); pintar(false); }
  else if (d.fijo) { guardar("fijo", datos.fijo === d.fijo ? "" : d.fijo); if (datos.fijo) guardar(`c:${d.fijo}:oculto`, ""); pintar(false); }
  else if ("chibi" in d) {
    const r = recados(deHoy());
    $("#recado").textContent = r[++turno % r.length];
    b.classList.remove("salta"); void b.offsetWidth; b.classList.add("salta");
  }
  else if ("sinclave" in d) cerrarPuerta();
  else if ("ayer" in d) traerAyer();
  else if ("copia" in d) copiar();
});

/* si la app se queda abierta de un día para otro, pasar al día nuevo */
let ultimoHoy = iso(hoy());
document.addEventListener("visibilitychange", () => {
  if (document.hidden || iso(hoy()) === ultimoHoy) return;
  if (iso(fecha) === ultimoHoy) fecha = hoy();
  ultimoHoy = iso(hoy()); pintar();
});

pintar();
$("#puerta").hidden = !!(chibis.length || localStorage.getItem(CLAVE_PUERTA));
/* si ya puso la clave, recoger en silencio los chibis nuevos */
const pase = localStorage.getItem(CLAVE_PASE);
if (pase) {
  const antes = JSON.stringify(chibis);
  abrirChibis(pase).then(vale => {
    if (vale && JSON.stringify(chibis) !== antes && !document.body.classList.contains("escribiendo")) { desbloquear(); pintar(false); }
  }).catch(() => {});
}
navigator.storage?.persist?.();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js");
