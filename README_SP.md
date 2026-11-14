# <img src="src/assets/branding/en8blor-logo-vivid.svg" height="40"> EN8BLOR

**Editor avanzado para la creación y edición de fórmulas de Excel** *(compatible también con Google Sheets)* potenciado por Blockly

> **¡Pruébalo ahora!:** Haz clic en el botón de **Aplicación Online** o haz clic aquí: [**en8blor**](https://montesito.github.io/en8blor/)

[![Versión](https://img.shields.io/badge/versión-1.0.0-blue.svg)](https://github.com/montesito/en8blor) [![Licencia](https://img.shields.io/badge/licencia-MIT-green.svg)](LICENSE) [![Estado](https://img.shields.io/badge/estado-activo-success.svg)](https://github.com/montesito/en8blor) • [![Aplicación Online](https://img.shields.io/badge/Aplicación_Online-🌐-brightgreen)](https://montesito.github.io/en8blor/) [![English Docs](https://img.shields.io/badge/English_Docs-📚-orange)](README.md) [![Repositorio](https://img.shields.io/badge/Repositorio-💻-lightgrey)](https://github.com/montesito/en8blor)

---

> **Nota:** Algunas fórmulas propias de Google Sheets no han sido testeadas, como `ARRAYFORMULA` y otras funciones específicas de Google Sheets.

> **📌 Nota importante**
> 
> Esta herramienta me ha funcionado bien para mis necesidades específicas y he decidido compartirla para ayudar a otros que puedan encontrarla útil. Es importante tener en cuenta que hay muchas funcionalidades pendientes por mejorar y desarrollar. Es una plataforma que puede evolucionar según el interés y las necesidades de la comunidad.
> 
> El camino natural de evolución es convertirse en un **add-in integrado a Excel**, lo cual potenciaría aún más el editor y eliminaría la necesidad del grid, aprovechando todo el potencial nativo de Excel. De hecho, he migrado a esta solución (add-in), aunque es un poco más compleja, por lo que continúo desarrollándola en paralelo.
> 
> Te invito a usar la plataforma, experimentar con ella y compartir tu experiencia. Tu feedback y casos de uso son valiosos para su evolución.

## ¿Cómo nació EN8BLOR?

Este editor comenzó como una solución personal para facilitar la creación y edición de fórmulas avanzadas de Excel que utilizo en mis modelos y herramientas. Con el tiempo, fui incorporando funcionalidades que me permitían probar las fórmulas directamente en la plataforma, sin tener que alternar constantemente entre el editor y Excel — un proceso que se volvía tedioso.

Después de muchos años desarrollando herramientas y modelos avanzados en Excel para diferentes objetivos, me di cuenta de que construir fórmulas complejas y extensas es un verdadero desafío. El editor nativo de Excel no ayuda mucho en este aspecto, y crear fórmulas largas se convierte en un problema real.

EN8BLOR nace de esa necesidad: hacer que la creación de fórmulas sea más intuitiva, visual y eficiente.
<br>
<img src="src/assets/images/en8bler-adv-formula-creator-01.png" width="100%">


## El corazón de EN8BLOR

El **core** de esta plataforma es la creación y edición de fórmulas. Por eso, el área de edición es lo más importante. El grid de celdas, aunque útil, es secundario y complementario.

Con esto en mente, el diseño prioriza la experiencia de edición y de usuario:

* **El editor ocupa toda la ventana** con una interfaz minimalista, donde las herramientas ocupan el mínimo espacio necesario
* **El grid se puede mostrar u ocultar** y ajustar su tamaño horizontalmente, sin afectar el funcionamiento del editor
* **Herramientas dedicadas** ubicadas estratégicamente para que el editor funcione de forma independiente
* **Generación de fórmulas organizada**: el output se formatea automáticamente para facilitar la lectura, manteniendo compatibilidad con Excel y Google Sheets

  **Ejemplo de formateo:**
  
  **Antes:**
  ```excel
  =LAMBDA(a,b, LET(result, a * b, result))
  ```
  
  **Después:**
  ```excel
  =LAMBDA(
      A,
      B,
      LET(
          RESULT, A * B,
          RESULT
      )
  )
  ```
* **El área de generación está integrada** dentro del editor, no como un elemento separado
* **Toolboxes configurables** que se pueden mostrar u ocultar según necesidad

Todo esto contribuye a que puedas enfocarte completamente en construir fórmulas de manera fácil y visual.

![Diseño del Editor](src/assets/gifs/editor-panel-general-presentation.gif)

## Estructura general

La interfaz está diseñada para ser clara y funcional:

1. **Barra de menú vertical** en el frame izquierdo, minimalista y eficiente
2. **Frame superior** con información relevante
3. **Editor de fórmulas** ubicado por defecto en la parte izquierda de la pantalla
4. **Grid de celdas** (simulación de Excel) por defecto en la parte derecha, ocupando aproximadamente el 20% del ancho de la ventana de la plataforma

Cada editor tiene sus toolboxes dedicados, por lo que funcionan de forma independiente. Además, puedes intercambiar la posición de los editores (izquierda ↔ derecha) según tu preferencia.

![Estructura General](src/assets/videos/app-structure.gif)

## Funcionalidades principales

### Construcción y edición de fórmulas

1. **Creación de fórmulas usando bloques visuales**: Construye fórmulas complejas de manera intuitiva arrastrando y conectando bloques, potenciado por Blockly
2. **Generación en tiempo real**: La plataforma genera la fórmula automáticamente y la organiza para facilitar su lectura (usando indentación, etc)
3. **Decodificación de fórmulas**: Copia una fórmula de cualquier lugar, pégala en el decodificador y automáticamente se crearán los bloques correspondientes
4. **Ejemplos integrados**: La plataforma ofrece ejemplos de cada función, facilitando y potenciando el aprendizaje y el uso de la herramienta
5. **Múltiples fórmulas en el editor**: Puedes insertar y manejar varias fórmulas simultáneamente. Al seleccionar un bloque, se muestra la fórmula correspondiente en el área de generación
6. **Toolbox flotante inteligente**: Al seleccionar un bloque de fórmula (como LET o SUM), aparece un toolbox minimalista flotante, en la parte superior del bloque, que permite introducir rápidamente parámetros y operaciones algebraicas
Y más...

![Editor de Fórmulas](src/assets/videos/formula-editor.gif)

### Grid de celdas y simulación

7. **Grid configurable**: Puedes mostrar u ocultar el editor de celdas y ajustar su tamaño según necesites
8. **Inserción y evaluación**: Inserta fórmulas recién creadas, desde el generador de formulas del editor, en el grid y la plataforma las evaluará automáticamente
9. **Simulación de Excel**: El grid simula funcionalidades importantes como:
   * Introducción de datos
   * Edición natural de celdas
   * Navegación con teclado (Enter, flechas de dirección, etc.)
   * Selección de celdas y rangos
   * Otros

### Funcionalidades inteligentes

10. **Soporte avanzado para fórmulas LAMBDA**: La plataforma identifica automáticamente los argumentos requeridos y muestra una ventana para introducirlos manualmente o seleccionando referencias (celdas, rangos o nombres de rangos). Una vez confirmado, la fórmula LAMBDA se formatea e inserta en el grid, donde será evaluada automáticamente.

   **Ejemplo**: `=LAMBDA(a,b, a*b)` se formatea con argumentos como:
   
   ```excel
   =LAMBDA(a,b, a*b)(A1,B1)
   ```
   *(si seleccionas A1 y B1 como referencias)*

   Esta funcionalidad es especialmente útil, ya que Excel no hace este proceso automáticamente y muchos usuarios no saben cómo testear fórmulas LAMBDA. Nuevamente, facilitando y potenciando el aprendizaje de uso de este tipo de formulas super potentes, incluso para usuarios muy avanzados.

11. **Referencias flexibles**: Los bloques de referencia (celdas o rangos) pueden introducirse manualmente o seleccionarse como en Excel. Además, incluye un feature avanzado: un "ghost grid" flotante que permite seleccionar referencias sin necesidad del grid principal (no necesitas tener visible el grid principal...Es muy útil).

12. **Decodificación inteligente desde el grid**: Si seleccionas una celda con fórmula, la plataforma la identifica y pregunta si deseas decodificarla en bloques en el editor. Al confirmar, crea los bloques automáticamente.

### Gestión de workbooks

13. **Hojas de trabajo**: Crea y elimina hojas del workbook con una interfaz más intuitiva y visual que Excel, minimalista y enfocada en la experiencia del usuario...Más bonita que en Excel

14. **Exportación a XLSX**: Exporta el contenido del grid, inclusive las fórmulas insertadas en el grid a un archivo XLSX, gestionando automáticamente elementos como los separadores de fórmula según la configuración regional del usuario ("," o ";")

15. **Importación de workbooks**: Importa workbooks de Excel y edita su contenido, incluyendo todas las hojas. Reconoce las fórmulas y permite decodificarlas en tiempo real

16. **Nombres de rangos**: Crea nombres de rangos con una funcionalidad más intuitiva y atractiva que Excel. Los nombres de rangos pueden usarse directamente en las fórmulas

### Internacionalización

17. **Soporte multiidioma para fórmulas**: Aunque la plataforma está en inglés, puedes configurarla para gestionar fórmulas en inglés o español. Esto permite crear fórmulas directamente en cualquiera de los dos idiomas, respetando las definiciones nativas de Excel.

![Editor de Fórmulas](src/assets/videos/formula-editor.gif)

## Funcionalidades adicionales

Además de las características principales, EN8BLOR incluye funcionalidades adicionales que mejoran la experiencia de uso:

### Herramientas del editor: algunas propias de Blockly, pero mejoradas:

1. **Zoom In/Out** del editor de fórmulas para ajustar la visualización
2. **Enfoque y centralización** de bloques de fórmulas
3. **Colapsar/expandir** bloques de fórmulas para una mejor organización visual
4. **Minimapa** para visualizar todos los bloques contenidos en el editor

### Biblioteca y gestión de proyectos

5. **My Snippets Library**: Guarda fórmulas que has creado en tu biblioteca personal con un ícono dedicado
6. **Filtrado de fórmulas**: Filtra la lista de fórmulas por categoría y por nombre
7. **Listas desplegables**: Acceso rápido a tipos de argumentos en las fórmulas y operadores algebraicos básicos (incluyendo el operador "—")
8. **Guardado de proyectos**: Guarda tus fórmulas en formato `.en8blor` (ejemplo: `project_2025-09-30.en8blor`)
9. **Importación de proyectos**: Importa proyectos guardados previamente en tu ordenador (archivos `.en8blor`)

![Funcionalidades Adicionales](src/assets/videos/additional-features.gif)

## Roadmap

---

**EN8BLOR** — Simplificando la creación de fórmulas complejas, un bloque a la vez.

*Desarrollado por [montesito](https://github.com/montesito)*
