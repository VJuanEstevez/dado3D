# Dado 3D Interactivo
Una aplicación web interactiva para lanzar dados 3D, diseñada para entusiastas de juegos de mesa y desarrolladores que buscan una herramienta de simulación física simple y modular.

## Stack

Lenguaje: JavaScript (Vanilla)
Framework / runtime: Navegador web (sin runtime adicional)
Base de datos: N/A
Tests: Vitest (opcional para lógica física)

## Comandos

npm run dev — Arranca un servidor de desarrollo local (ej. Vite).
npm run test — Ejecuta las pruebas de lógica de lanzamiento.
npm run lint — Revisa el estilo de código con ESLint.
npm run build — Compila los archivos para producción.

## Estructura del proyecto

docs/ — Guías técnicas, informes de ejecución y resultados de tareas (ver Convenciones).
src/ — Código fuente (HTML, CSS, JS).
src/js/modules/ — Módulos de Three.js y lógica de dados.
tests/ — Pruebas unitarias de física y estados.

## Convenciones

Carpeta /docs: Se utiliza exclusivamente para almacenar guías técnicas, informes de ejecución y resultados de tareas.
Regla: Ningún archivo debe ser subido sin una breve explicación de qué se hizo y cómo se obtuvo el resultado, para facilitar su réplica en otros proyectos.
Estilo de nombres: camelCase para variables y funciones; BEM para CSS.
Tests: al lado del archivo: foo.js + foo.test.js.
Manejo de errores: Captura de excepciones en la inicialización de WebGL.
Validación: Validar toda entrada del usuario (tamaño, color) antes de renderizar.

## No hagas

Límite duro: No instalar dependencias sin avisar.
Zona prohibida: No tocar src/legacy/, está congelada.
Regla de seguridad: No subir archivos .env* al repositorio.
Antipatrón: No usar variables globales fuera del alcance del módulo de Three.js.

## Flujo de trabajo

Generación de tareas / Registro: Al finalizar una tarea, es obligatorio guardar el entregable o informe en /docs.
Formato: Usa [nombre-de-la-tarea].md o [fecha]-tarea.md.
Propósito: Estas guías sirven como referencia. Si vas a realizar una tarea recurrente, revisa primero si existe documentación previa en /docs para reutilizar el conocimiento.
Antes de una tarea no trivial, propón un plan y espera mi OK.
Una tarea a la vez; al terminar, dime qué cambiaste para que lo revise.
Si no estás seguro al 80%, pregunta. No inventes.

## Especificación técnica (Prompt Principal)

Eres un desarrollador Frontend Senior experto en tecnologías web nativas y gráficos 3D interactivos. Tu objetivo es crear una aplicación web completa y modular de un **dado 3D interactivo**.

### 🛠️ Stack Tecnológico y Arquitectura
* **HTML5:** Estructura limpia y uso estricto de etiquetas semánticas (`<header>`, `<main>`, `<aside>`, `<section>`, etc.).
* **CSS3 & BEM:** Estilos organizados bajo la metodología BEM, con diseño adaptativo y variables CSS.
* **JavaScript (Vanilla JS):** Código modular.
* **Gráficos 3D:** Utilizar **Three.js** (vía CDN) para renderizar el dado.

---

### 📋 Requisitos Funcionales

#### 1. Panel Lateral (Sidebar Desplegable)
* **Diseño:** Panel lateral retráctil con animación fluida y accesible.
* **Ajustes:**
  * **Color del dado:** Selector dinámico.
  * **Tamaño del dado:** Control deslizante (*slider*).
  * **Añadir un dado más:** Instanciación dinámica.

#### 2. Dashboard Principal (Escena 3D)
* **Visor 3D:** Contenedor con Three.js, iluminación ambiental y direccional.
* **Botón de Lanzamiento:** Animación física aleatoria.

---

## Plantilla para archivos en /docs

# [Nombre de la Tarea]

- **Objetivo:** Breve descripción.
- **Pasos ejecutados:** Lista rápida de comandos o acciones.
- **Resultado:** Enlace o descripción de lo obtenido.
- **Reutilización:** ¿Qué se debe cambiar si se aplica en otro proyecto?

## Documentación
- [Three.js Documentation](https://threejs.org/docs/)
- Guías de estilo CSS (BEM).
