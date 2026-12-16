# ADR-003: App final en React Native (Expo) sobre el back-end FastAPI

| Campo | Valor |
| :--- | :--- |
| **Estado** | Aceptado como diseño. **Implementación fuera del alcance actual** |
| **Fecha** | 2026-12-07 |
| **Sustituye a** | `ADR-001` (Expo + MMKV + Supabase) |
| **Relación** | `ADR-002` sigue vigente para el MVP web de evaluación |
| **Requisitos legales** | `docs/core/09-FINAL_APP_PRIVACY_AND_EU_COMPLIANCE.md` |

## 1. Contexto

La app final es para el usuario medio con reloj. Necesita leer Apple Salud y Health Connect, registrar gimnasio y recibir cada día una sesión sin configurar nada. Las pantallas móviles ya están diseñadas.

## 2. Decisiones

| Tema | Decisión |
| :--- | :--- |
| Cliente | **React Native con Expo** (*development builds*), TypeScript estricto, Expo Router, NativeWind con los tokens W3C, Reanimated |
| Back-end | El actual: **FastAPI + LangGraph + PostgreSQL/`pgvector` en la UE**. No se usa Supabase |
| Cálculos | Solo en el servidor (`apps/api/app/domain/`). No se reescriben en TypeScript |
| Salud | `@kingstinct/react-native-healthkit` (iOS) y `react-native-health-connect` (Android) tras una interfaz `HealthDataSource` |
| IA | Proveedor **solo de la UE** con clave solo en el servidor (candidato: **Mistral** UE; elección diferida hasta el primer disparador de `ADR-013`). Sin Gemini y sin BYOK |
| Garmin Personal API | Solo para el propietario y la demo |
| Usuarios | Mayores de 18. Responsable del tratamiento: la empresa |

Se descarta **Capacitor** (reutilizaba las pantallas web) por priorizar la fiabilidad de la conexión con las plataformas de salud y la experiencia nativa.

Antes de empezar hay que comprobar que ambas librerías de salud funcionan con la versión de Expo elegida (*New Architecture*).

## 3. Arquitectura

```mermaid
flowchart LR
    subgraph PHONE["Teléfono (apps/mobile)"]
        HUB["Apple Salud / Health Connect"] --> ADAPTER["HealthDataSource"]
        UI["Pantallas"] --> CACHE[("Caché cifrada + cola offline")]
        ADAPTER --> CACHE
    end
    CACHE -->|"HTTPS + sesión de usuario"| API
    subgraph EU["Servidor en la UE"]
        API["FastAPI"] --> DOMAIN["Dominio determinista"]
        API --> DB[("PostgreSQL + RLS + pgvector")]
        DOMAIN --> GRAPH["LangGraph: RAG + guardrails"]
        DB --> GRAPH
    end
    GRAPH -->|"solo los campos permitidos"| LLM["Proveedor UE (candidato: Mistral)"]
```

## 4. Qué se reutiliza

| Pieza | Reutilización |
| :--- | :--- |
| `apps/api` (dominio, RAG, *guardrails*, BD) | Se mantiene y se amplía |
| `openapi.json` y cliente TypeScript generado | Se reutiliza; moverlo a un paquete compartido |
| Tokens de diseño | Se reutilizan vía NativeWind |
| Pantallas y gráficas de `apps/web` | **No**: se rehacen según el diseño móvil. *Resuelto por `ADR-011`: la web pasa a ser la maqueta de ese diseño.* |

## 5. Flujos

### 5.1 Alta
1. Edad (18+) y cuenta.
2. Consentimientos separados: datos de salud y envío a la IA (`PRIV-01`).
3. Permisos del sistema, solo los que se usan.

Sin consentimiento para la IA, la app sigue funcionando y sirve el plan determinista (`fallback`).

### 5.2 Sincronización
* El teléfono lee de forma incremental y envía registros numéricos con `source_device`; la API los guarda de forma idempotente, sin texto libre.
* La VFC de HealthKit es `SDNN` y la de Health Connect `RMSSD`: series separadas.
* Para `speed_cv` y las mitades de carrera, el servidor recibe la serie de velocidad, calcula y la descarta. Una sola implementación de la fórmula.
* Si la plataforma no da RPE, la app lo pregunta al terminar la sesión.
* Gimnasio: si la misma sesión está en la app y en el reloj, se fusionan; ante conflicto gana la app (`RF-13`).
* La sincronización en segundo plano depende del sistema: al abrir la app siempre se sincroniza.

### 5.3 Sesión diaria
Tras la primera sincronización del día, el servidor genera **una** sesión y la guarda. Regenerar tiene un límite por usuario. Si la IA falla o incumple los *guardrails*, se sirve el plan determinista. Las notificaciones no contienen datos de salud.

### 5.4 Sin conexión
Se muestra el último resumen. El gimnasio se registra en local y se sube después, sin duplicados.

## 6. Cambios necesarios en el back-end

| Cambio | Hoy |
| :--- | :--- |
| Autenticación y cuentas; RLS por usuario autenticado | Perfiles Demo y uno local |
| Endpoint de ingesta desde el teléfono | Solo Garmin |
| Proveedor `mistral` con clave de servidor | Gemini, OpenAI y local con BYOK |
| Consentimientos, exportación y borrado | No existe |
| Límites de uso y coste por usuario | No existe |
| Datos de salud fuera de logs y trazas | Parcial |

## 7. Estructura prevista

```
apps/api      FastAPI (ampliado)
apps/web      MVP de evaluación
apps/mobile   App final (Expo)
packages/     Cliente de API generado y tokens
```

## 8. Fases

| Fase | Contenido | Salida |
| :--- | :--- | :--- |
| 0 | Prueba de las librerías de salud en un iPhone y un Android reales | Lectura confirmada |
| 1 | Cuentas, consentimientos, borrado y evaluación de impacto | Base legal lista |
| 2 | Ingesta desde el teléfono y proveedor Mistral con `eval-rag` | Sesión de extremo a extremo |
| 3 | Pantallas móviles y gimnasio sin conexión | Beta cerrada |
| 4 | Revisión jurídica y publicación en tiendas | Lanzamiento |

## 9. Pruebas

Las pruebas del propietario usan un proveedor **gratuito**. El proveedor local ya funciona y los datos no salen del equipo. El plan gratuito de Mistral no permite usar la API (HTTP 402; exige crédito de pago). Nota 2026-12-14: la demo pública usa **Groq** (EE. UU., plan gratuito) solo con datos inventados; la app final mantendrá Mistral UE u otro proveedor solo de la UE: la política está en `ADR-013` (2026-12-16) y la elección concreta se difiere hasta el primer disparador. Nunca enviar datos reales ni de otros usuarios a Groq.

## 10. Pendiente de decidir

* Proveedor de identidad (debe incluir *Iniciar sesión con Apple* si se ofrece otro acceso social).
* Alojamiento definitivo y presupuesto de IA por usuario.
* Plazos de conservación.
* Calendario de Google: está en el diseño y añade otro permiso y otro tratamiento.

## 11. Consecuencias

**A favor:** acceso nativo a salud, experiencia fluida, un solo back-end y una sola implementación de los cálculos.
**En contra:** dos interfaces que mantener mientras exista la web, compilaciones nativas y revisión de tiendas.
