# DAILYFITNESS_SPEC_SSOT_V2_AI_MIN

> **Qué es:** la especificación de diseño de la Fase 2 en un formato comprimido para agentes de IA; no está pensada para leerse de corrido.
> **Fuente canónica:** los tableros de iPhone en Penpot (conjunto de *tokens* `DailyFitness_iOS26_Light`) y `PENPOT_MCP_PLAYBOOK.md`; si algo no coincide, manda Penpot.
> **Estado:** histórico de la fase de diseño (diciembre de 2026); los datos de ejemplo son inventados.

META:iOS26_LightMode|Android16_M3_Parity|FullVersion_NoPaywall|DataFirst_NoTechJargon|es-ES_TildesReales|MockData:Carlos,carlos@ejemplo.com,73.4kg,178cm,Vie27Nov2026
BASE_SSOT:01_DailyBriefing(9scr),02_Core_Tabs(24named_vs_25hdr_discrepancy),31_Tokens(DailyFitness_iOS26_Light),6_MasterComp(DF/VHR_7D_Lollipop,DF/HRV_4Zone_Bar,DF/Vitals_Range_Rail,DF/Run_Intervals_5x800,DF/Garmin_HR_Zones_Bar,DF/Modal_Sheet_Header),33_ExecutedBoards(11DB+Home,6Gym,6Run,10Salud+Nut).
DELTA_NEW:24_NewBoards(12_P0,8_P1,4_P2)+8_ExpandedChartVariants+1_BuilderEditVariant+10_NewMasterComp(DF/...).

## 1. DESIGN_TOKENS & INVARIANTS
PALETTE_WCAG_AA:
-Canvas:#F2F2F7|Card:#FFFFFF(br:22,pad:14..16,border:0.5px rgba(60,60,67,0.10))|SubSurface:#F5F5F9|Divider:0.5px #E5E5EA
-Text_Primary:#1C1C1E|Text_Sec:#5A5A60|Text_Tert:#6C6C72|Icon_NonTextOnly:#8E8E93(3.26:1_NO_TEXT)
-CTA_Primary:#0066DB(txt:#FFFFFF,5.35:1)|Link:#0066DB/#005EC4|SoftBlue:#EAF3FF
-Destructive:#D7261E(txt:#FFFFFF,5.02:1)|Destructive_Ink:#C41C16|Destructive_Soft:#FDECEC
-Run:#007AFF|Gym:#E06500(replaces_#F97316)|Gym_Soft:#FFF2E6|Gym_Ink:#B54708|Sleep:#5856D6|VHR_HR:#E0244D|VHR_Soft:#FDEBF0|VHR_Ink:#BE183D|Power:#9333EA
-Success_Nut_Prot:#24A148|Success_Ink:#157A34|Success_Soft:#E9F8EE
-Fat_Bar:#CA8A04(2.94:1_BAR_ONLY)|Fat_Text_Ink_Fix:#9A6700(4.61:1_on_#FEF9E6)_OR_#A15200(5.64:1)
GEOMETRY_CHROME:
-SCREEN:390xH,br:44,clip:true,bg:#F2F2F7|StatusBar:0..54(#1C1C1E)|NavBar:54..98(iOS:`‹ Atrás` #0066DB,title 17px Semibold #1C1C1E;Android M3:`←` left-aligned+predictive back)|HomeInd:134x5,br:2.5,#C7C7CC,y:H-13(bottom_pad>=34px_or_>=104px_with_BottomTabBar)
-SHEET:390xH,br:32,clip:true,bg:#F2F2F7,NO_HomeInd|Header:DF/Modal_Sheet_Header(grabber 36x5 y:10,content y:26..60,divider 0.5px #E5E5EA y:60)
-GRID:marginX:16,contentW:358,Bento2x1:173+12+173,BtnPrimary:358x52,br:26,#0066DB|ConcentricRadii(R_in=R_out-pad):44->28,32->16,22->10,31->27
-TYPO_A11Y:Inter(SF_Pro_iOS,Roboto_Android),tabular-nums_ALL_METRICS,DynamicType_200%,Touch>=44pt(iOS)/48dp(Android),StrokeIcons:2px(SF_Symbols<->Material_Symbols_1:1)
-PLATFORM_SHELL(SharedCore_NativeShell):LiquidGlass_ONLY_Controls(BottomTabBar,MapControls,DF/Action_Sheet_iOS26;iOS:isGlassEffectAPIAvailable()->GlassView->BlurView->Solid;AndroidM3:SolidElevated,NO_Blur,<Tabs>_M3_64dp_pill_56x32dp_12sp,M3_Pickers,LiveUpdates_Notification.ProgressStyle).

## 2. ARCHITECTURE & NAVIGATION_FLOWS
ENTRY:AppLaunch->Configured?No->OB1[Onboarding_01_Bienvenida]->AUTH[Modal_Auth_Acceso]|OB2[Onboarding_02_Enfoque_Perfil]->OB3[Onboarding_03_Datos_Ritmo]->OB4[Onboarding_04_Permisos_Salud]->HOME
DAILY_BRIEFING(1st_open/pill):DB1[DB_01_Greeting_Calendar]->DB2[DB_02_SleepNight]->DB3[DB_03_HRV]->DB4[DB_04_TrainingStatus]->(DB5a_Run->DB6a_NutRun|DB5b_Gym->DB6b_NutGym|DB5c_Rest[CTA_only:`Ir a Resumen`])->HOME
CORE_TABS:Tab_01_Home<->Tab_02_Salud<->Tab_03_Entrenamiento_Plan<->Tab_04_Nutricion
ROUTES_HOME:
-BriefingPill->DB1|Avatar_CL->Hub_Perfil_Ajustes|MiniCal_+2->Modal_Agenda_Dia|Constancia->Detail_Calendario_Constancia|VerHistorial->History_Actividades_Unificado|RunHoy->Detail_Entreno_Running_Previo|LastRun->Detail_Sesion_Running_Rapida|LastGym->Summary_Gimnasio_PostSesion
ROUTES_PERFIL:
-Hub_Perfil_Ajustes->Modal_Auth_Acceso|Detail_Conexiones_Salud|Detail_Config_Entrenamiento|Modal_Config_Meta_Nutricional|Detail_Unidades_Notificaciones|Detail_Privacidad_Export_Borrar|Detail_Resumen_Semanal
ROUTES_SALUD:
-Tab_02_Salud->Detail_Sueno_Extenso|Detail_VHR_Extenso|Detail_FC_Reposo->Modal_Grafica_Expandida(Variants:Sueño,VHR,FCR)
ROUTES_ENTRENO_GYM:
-Tab_03_Plan<->Tab_03c_Progresion(->Detail_Progresion_Grupo,Modal_Grafica_Expandida_VO2)|Tab_03_Plan<->Tab_03d_Plan_Mensual|Gear->Detail_Config_Entrenamiento|Biblioteca->Hub_Rutinas_y_Catalogo
-Hub_Rutinas->Builder_Sesion_Running|Builder_Rutina_Gimnasio|Detail_Rutina_Gimnasio(->Builder_Rutina_Gimnasio[EditVar],Tab_03b_Modo_Gimnasio_En_Vivo)
-Builder_Rutina_Gimnasio->Modal_Selector_Carpeta_Rutina|Modal_Anadir_Ejercicio
-Tab_03b_LiveGym->Modal_Anadir_Ejercicio|Detail_Ejercicio|Modal_LiveGym_Sustituir_y_Cierre->Summary_Gimnasio_PostSesion
-Modal_Anadir_Ejercicio->Modal_Crear_Ejercicio(MUST_LIVE_INSIDE_ANADIR)|Detail_Ejercicio
ROUTES_ACTIVITY:
-History->Modal_Editar_Actividad(+Manual)|Detail_Sesion_Running_Rapida|Summary_Gimnasio_PostSesion
-Detail_Sesion_Running_Rapida->Detail_Mapa_GPS_Fullscreen|Modal_Parciales_Completos|Modal_Grafica_Expandida(FC,Ritmo,Cadencia,Desnivel,Potencia)|Modal_Compartir_Actividad|Modal_Editar_Actividad
-Summary_Gimnasio_PostSesion->Detail_Ejercicio|Modal_Compartir_Actividad|Modal_Editar_Actividad
ROUTES_NUTRICION:
-Tab_04_Nutricion->Modal_Config_Meta_Nutricional|Detail_Combustible_Entreno|Detail_Peso_Composicion|Modal_Registrar_Peso
-Detail_Peso_Composicion->Modal_Registrar_Peso|Modal_Config_Meta_Nutricional|Modal_Grafica_Expandida_Peso
-Modal_Registrar_Peso->Modal_Selectores_Peso_Avanzado
OVERLAY_STATES:System_Estados_Core(State_01_Calibracion_Dia1,State_02_Carga_Skeleton,State_03_Error_Permiso,State_04_Offline_Banner)
OS_NATIVE_DISCARDED_AS_BOARDS:HealthKit/HC_SystemDialog,OS_Keyboard,OS_ShareSheet.

## 3. NEW_MASTER_COMPONENTS (00_Assets · DF/...)
1.DF/Search_Bar_Pill:358x44,br:14|props:placeholder,value,showClear|states:Idle(#FFFFFF),Focus(1.5px #0066DB),Filled(×)|used:Modal_Anadir_Ejercicio,Builder_Rutina_Gimnasio
2.DF/Filter_Chip_Row:h:34,br:17|props:label,domain(neutral|run|gym),hasChevron|states:Off(#FFFFFF),On(#1C1C1E/#0066DB/#E06500,txt:#FFFFFF)|used:Modal_Anadir_Ejercicio,Modal_Crear_Ejercicio,Hub_Rutinas
3.DF/Exercise_Picker_Row:358x60,pad:12_16|props:name,meta,thumbMuscle,isFav,isSelected|states:Normal,Selected(#EAF3FF+✓ #0066DB),Fav(★)|used:Modal_Anadir_Ejercicio
4.DF/Settings_Grouped_Row:358x52,pad:0_16|props:icon,label,trailing(chevron|value|toggle|destructive)|states:Normal,Pressed(#F5F5F9),Destructive(#D7261E),Disabled|used:Hub_Perfil_Ajustes,Detail_Unidades_Notificaciones,Detail_Config_Entrenamiento
5.DF/Stepper_Onboarding_4:358x4,gap:8|props:currentStep(1..4)|states:Done/Active(#1C1C1E),Pending(#D1D1D6)|used:Onboarding_01..04
6.DF/System_State_Card:358xauto,br:22|props:variant(calibration|empty|error|offline),icon,ctaLabel|states:Calib(#EAF3FF),Empty(#FFFFFF),Error(#FDEBF0),Offline(#E5E5EA)|used:System_Estados_Core,EmptyTabs
7.DF/Scrub_Chart_Header:358x84,br:20|props:kicker,value,unit,badgeText,badgeTone|states:Idle(GlobalAvg),Scrubbing(LiveTabularNums)|used:All_Modal_Grafica_Expandida
8.DF/Action_Sheet_iOS26:358xauto,br:32|props:title,subtitle,actions[](primary|default|destructive|cancel)|states:LiquidGlass(#FFFFFF@90%),Destructive(#D7261E)|used:Modal_LiveGym_Sustituir_y_Cierre,Detail_Rutina_Gimnasio,Detail_Privacidad_Export_Borrar
9.DF/Date_Time_Picker_Card:358x300,br:22|props:selectedDate,selectedTime,platform(ios|android)|states:iOS_InlineCal+TimePill|Android_M3_ModalTrigger|used:Modal_Selectores_Peso_Avanzado,Modal_Editar_Actividad
10.DF/Integration_Status_Card:358xauto,br:22|props:provider(apple|hc|garmin|calendar),status(connected|pending|error),lastSync|states:Conn(#E9F8EE/#157A34),Pend(#F5F5F9),Err(#FDECEC/#C41C16)|used:Onboarding_04_Permisos_Salud,Detail_Conexiones_Salud

## 4. PIXEL_SPECIFICATIONS_BY_PRIORITY (P0 -> P1 -> P2)

### P0-01: Onboarding_01..04 (4x SCREEN 390x844, hasBottomTabBar:false)
-Onboarding_01_Bienvenida:0..86 StatusBar+DF/Stepper_Onboarding_4(1/4)|112..344 Tri-Arco 180x180 centered on aurora #DCEBFF@40%->0%|376..488 H1 32px Bold #1C1C1E `Tu salud y entreno, en un solo lugar` + sub 15px #5A5A60 `Unifica sueño, carrera, fuerza y nutrición en un único Fitness Score diario.`|512..692 Card(3 rows h:48,div 0.5px #E5E5EA):`Descanso`(#5856D6 `Sueño y VHR cada mañana`),`Actividad`(#007AFF/#E06500 `Running y gimnasio sin sobrecarga`),`Nutrición`(#24A148 `Calorías ajustadas a tu entreno`)|724..806 CTA `Comenzar`(#0066DB)+link `Ya tengo cuenta`(#0066DB).
-Onboarding_02_Enfoque_Perfil:0..86 StatusBar+‹+Stepper(2/4)|104..174 H1 28px Bold `¿Cuál es tu enfoque principal?` + sub 14px `Ordenaremos tus pantallas según tu prioridad.`|194..598 4 Cards br:20 h:92 gap:12(active:border 2px #0066DB,bg #EAF3FF@45%,✓ #0066DB):`Salud general`(`Dormir mejor, moverte más y cuidarte`),`Ganar músculo`(`Fuerza, rutinas de gimnasio y proteína`),`Correr`(`Ritmos, series, volumen y recuperación`),`Atleta híbrido`[ACTIVE](`Equilibrar carrera, fuerza y nutrición`)|614..650 Note 13px #6C6C72 `Todas las funciones siguen disponibles y puedes cambiarlo en Ajustes.`|746..798 CTA `Continuar`.
-Onboarding_03_Datos_Ritmo:0..86 StatusBar+‹+Stepper(3/4)|104..174 H1 28px Bold `Calibra tu punto de partida` + sub `Usamos estos datos para ajustar calorías y cargas.`|190..366 Card Datos básicos(3 rows h:48:`Año de nacimiento` `1995`,`Altura` `178 cm`,`Peso actual` `73,4 kg`,vals #0066DB)|378..542 Card Ritmo semanal(2 steppers -/+:`Días de running` `3` blue,`Días de fuerza` `2` orange)|554..678 Card Objetivo nutricional(3 pills 106x44:`Perder grasa`[ACTIVE],`Mantener`,`Ganar músculo`)|722..806 CTA `Continuar`+link `Omitir por ahora`.
-Onboarding_04_Permisos_Salud:0..86 StatusBar+‹+Stepper(4/4)|110..250 Shield 56x56 #E9F8EE/#157A34 + H1 28px Bold `Conecta tus datos con privacidad`|270..526 Card(3 rows h:52:`1. Solo usamos los datos necesarios para tu sesión`,`2. No vendemos tus datos y la IA solo los recibe si lo autorizas`,`3. Puedes desconectar cuando quieras` + tip box #EAF3FF h:54 `En el siguiente aviso, elige "Todos los datos" para ver tus tendencias desde el primer día.`[iOS27_30D_mitigation])|542..668 DF/Integration_Status_Card(Apple Salud/Health Connect)|714..806 CTA `Conectar Apple Salud`(Android:`Conectar Health Connect`)+`Ahora no`(#5A5A60->State_01_Calibracion_Dia1).

### P0-02: Modal_Anadir_Ejercicio (SHEET 390x780, br:32, NO_HomeInd)
-Entry:Builder_Rutina_Gimnasio & Tab_03b->`+ Añadir ejercicio`. States:Filled(2 sel),EmptySearch(`Sin resultados`+`+ Crear "[term]"`),NoSel(CTA #D1D1D6 txt #6C6C72).
-y=0..60 DF/Modal_Sheet_Header(`Cancelar` #0066DB | `Añadir ejercicio` | `+ Crear` #0066DB->Modal_Crear_Ejercicio)|y=72..116 DF/Search_Bar_Pill(`Buscar ejercicio (ej. Press, Remo, Squat)…`,bilingual es/en synonyms)|y=128..162 DF/Filter_Chip_Row(`Todos`[ACTIVE #1C1C1E],`★ Favoritos`,`Pecho y Hombro`,`Espalda`,`Pierna`,`Brazos y Core`,`Equipo ▾`)|y=178..378 Kicker `RECIENTES`(11px #6C6C72)+Card(3x DF/Exercise_Picker_Row h:60:`Press de banca con barra`[Pecho·Barra,SEL #EAF3FF+✓],`Remo con barra`[Espalda·Barra,SEL],`Sentadilla búlgara`[Pierna·Mancuernas];info `(i)` 44x44->Detail_Ejercicio)|y=394..650 Kicker `CATÁLOGO (96)`+Card(4 visible rows h:59:`Aperturas en polea`,`Dominadas pronas`,`Elevaciones laterales`,`Extensión tríceps en polea`)|y=688..740 Gradient #F2F2F7@0->96% + CTA `Añadir 2 ejercicios`(#0066DB).

### P0-03: Modal_Crear_Ejercicio (SHEET 390x760, br:32, NO_HomeInd)
-Entry:ONLY from Modal_Anadir_Ejercicio->`+ Crear`.
-y=0..60 DF/Modal_Sheet_Header(`‹ Volver` | `Crear ejercicio` | `Guardar`)|y=72..224 Card Identidad(Input `Nombre del ejercicio` h:44 #F5F5F9 br:12 ex.`Press máquina convergente` + div 0.5px + `Tipo de registro` 3 pills 102x34:`Peso y reps`[ACTIVE #0066DB],`Peso corporal`,`Tiempo`;`Por mancuerna / Peso total` shown ONLY if Equipamiento==`Mancuernas`)|y=236..372 Card `Grupo muscular principal`(2x2 grid 158x40 br:12 gap:10:`Pecho y Hombro`[ACTIVE #E06500 txt #FFFFFF],`Espalda`,`Pierna`,`Brazos y Core`)|y=384..504 Card `Equipamiento`(6 chips h:34 br:17:`Máquina`[ACTIVE #1C1C1E],`Barra`,`Mancuernas`,`Polea`,`Peso corporal`,`Banda / Otro`)|y=516..656 Card Secundarios(left w:216:`Músculos secundarios (opcional)` chips `Tríceps`[ACTIVE #FFF2E6/#B54708],`Hombros`,`Core` + input `Nota breve (opcional)`;right w:96:MuscleMap_SVG mini 96x104 br:12 #F5F5F9)|y=684..736 CTA `Guardar y añadir`(#0066DB,inline validation #D7261E if empty name/group).

### P0-04: Detail_Ejercicio (SCREEN 390x1020, br:44)
-Entry:Tap exercise name in Tab_03b(timer keeps running),Summary_Gimnasio_PostSesion,Detail_Rutina_Gimnasio,or `(i)` in Modal_Anadir_Ejercicio.
-y=0..98 StatusBar+NavBar(`‹ Volver` | `Ejercicio` | `★` + `•••` Edit/Dup if custom)|y=106..166 Hero `Press de banca con barra`(24px Bold)+pills `Pecho y Hombro`(#FFF2E6/#B54708),`Barra`(#E5E5EA/#5A5A60)|y=176..212 SegmentedControl 358x36 br:18:`Resumen`[ACTIVE #FFFFFF]|`Historial`|`Guía`|y=224..464 Card `Fuerza estimada (1RM)`(toggle `30D|90D|Todo`+`⤢`,val `104,5 kg` `+3,1%` #157A34,curve #E06500,4 grids 0.5px,right Y-axis 90/100/110)|y=476..636 Card Récords 2x2(`Mayor peso` `82,5 kg`,`Mejor 1RM` `104,5 kg`,`Mejor serie` `660 kg (82,5×8)`,`Mejor sesión` `2.580 kg`)|y=648..844 Card `Mejores marcas por reps`(`1 rep: —`,`5 reps: 87,5 kg`,`8 reps: 82,5 kg · PR`,`10 reps: 77,5 kg`)|y=856..956 Card `Nota fijada`(#F5F5F9 br:12 editable `Pausa de 1 s en el pecho · Agarre a anchura media`)|y=1007 HomeInd. (Tabs:Historial=last 10 sessions;Guía=dual MuscleMap+3 cues;Empty=`Registra tu primera serie para ver tu progreso`).

### P0-05: Modal_LiveGym_Sustituir_y_Cierre (3x DF/Action_Sheet_iOS26, br:32, NO_HomeInd)
1.ActionSheet_Sustituir_Alcance(390x310,after picking sub in Modal_Anadir_Ejercicio pre-filtered by muscle):Title `¿Cómo aplicar el cambio?`|Sub `Press con mancuernas sustituye a Press con barra.`|Actions(h:50 br:25):1.`Solo en esta sesión`(#0066DB #FFFFFF),2.`Actualizar también la rutina`(#FFFFFF #1C1C1E),3.`Cancelar`(#E5E5EA).
2.ActionSheet_Series_Incompletas(390x340,on `Finalizar` with unchecked sets):Title `Quedan 3 series sin marcar`|Sub `Puedes descartarlas o completar las que ya tienen datos.`|Actions:1.`Descartar incompletas y finalizar`(#0066DB),2.`Completar rellenas y finalizar`(#E9F8EE/#157A34,if edited vals exist),3.`Seguir entrenando`(#E5E5EA).
3.ActionSheet_Actualizar_Rutina(390x310,ONLY on structural changes:exercises/sets/order/supersets,NEVER weight/reps):Title `¿Actualizar "Tren Superior A"?`|Sub `Has añadido 1 ejercicio y 2 series en esta sesión.`|Actions:1.`Actualizar rutina`(#0066DB),2.`Mantener original`(#FFFFFF),3.`Cancelar`(#E5E5EA).

### P0-06: Hub_Perfil_Ajustes (SCREEN 390x1040, br:44)
-Entry:Tab_01_Home Avatar `CL`. Uses DF/Settings_Grouped_Row(h:52).
-y=0..98 StatusBar+NavBar(`‹ Resumen` | `Perfil y ajustes`)|y=110..206 Card Perfil(Avatar 56x56 #EAF3FF `CL` #0066DB,`Carlos` 20px Bold,`carlos@ejemplo.com` 13px #6C6C72,pill `Atleta híbrido` #EAF3FF/#0066DB + `›`)|y=226..344 Kicker `SALUD Y CONEXIONES`+Card(2 rows:`Apple Salud / Dispositivos` `Conectado` #157A34 `›`->Detail_Conexiones_Salud;`Google Calendar` `Activo · 2 eventos hoy ›`)|y=364..534 Kicker `PLAN Y ENTRENAMIENTO`+Card(3 rows:`Entrenamiento y zonas FC` `5 días/sem ›`->Detail_Config_Entrenamiento;`Meta nutricional` `Definición · 2.140 kcal ›`->Modal_Config_Meta_Nutricional;`Resumen semanal` `Ver semana ›`->Detail_Resumen_Semanal)|y=554..724 Kicker `PREFERENCIAS`+Card(3 rows:`Unidades` `Métrico · km, kg, kcal ›`->Detail_Unidades_Notificaciones;`Notificaciones` `07:30 Briefing ›`;`Apariencia` `Modo claro` atomic_in_MVP)|y=744..914 Kicker `PRIVACIDAD Y CUENTA`+Card(3 rows:`Exportar mis datos` `JSON / CSV ›`->Detail_Privacidad_Export_Borrar;`Política de privacidad y términos ›`;`Eliminar cuenta` #D7261E `›`->Detail_Privacidad_Export_Borrar)|y=930..992 Btn `Cerrar sesión` 358x44 br:14 #FFFFFF txt #D7261E + `DailyFitness v1.0` 12px #6C6C72|y=1027 HomeInd.

### P0-07: Detail_Conexiones_Salud (SCREEN 390x980, br:44)
-y=0..98 StatusBar+NavBar(`‹ Ajustes` | `Conexiones`)|y=110..326 Card1 DF/Integration_Status_Card:`Apple Salud`(Android:`Health Connect`)+pill `Conectado`(#E9F8EE/#157A34),`Última lectura: hoy 07:14`,4 green-checked cats(`Sueño y VHR`,`Carreras y actividad`,`Nutrición y macros`,`Peso y composición`),link `Gestionar permisos`(+Android extra btn `Permitir historial (>30 días)` if missing)|y=340..512 Card2:`Garmin Connect`+pill `Opcional`(#F5F5F9/#5A5A60),`Importa sueño, VHR y sesiones directamente desde tu cuenta Garmin.`,sub:`Garmin no envía VHR ni recuperación a Apple Salud; conéctalo aquí si usas reloj Garmin.`,btn `Conectar Garmin` h:40 br:12 #EAF3FF/#0066DB(when connected shows footer `Datos proporcionados por Garmin` per Clause 6.4)|y=526..644 Card3:`Google Calendar`+toggle ON #24A148 `Muestra tus eventos del día en el resumen matutino y en Resumen.`|y=658..822 Card4:`Sincronización`(`Sincronización en segundo plano: Activa`,`Última carga completa: Hoy, 07:14`,btn `Forzar sincronización completa` h:44 br:12 #F5F5F9 #0066DB)|y=836..932 Card5 #EAF3FF@60% br:18 pad:14:`¿No aparecen tus datos de salud?` 13px Semibold #0066DB + `Abre Ajustes del iPhone › Privacidad y seguridad › Salud › DailyFitness y activa todas las categorías.`(Android:`Health Connect › Permisos de apps › DailyFitness`)|y=967 HomeInd.

### P0-08: Detail_Privacidad_Export_Borrar (SCREEN 390x920 + Modal_Confirmar_Borrado SHEET 390x420)
-Compliance:Apple 5.1.1(v)/5.1.3(i)(ii),Google Play Account Deletion,GDPR Art.17/20.
-SCREEN(390x920):0..98 NavBar(`‹ Ajustes` | `Privacidad y datos`)|110..274 Card1 `Tu privacidad`(3 guarantees:only data needed for the session,no ads/selling and AI only with consent,export/delete anytime)|290..494 Card2 `Exportar mis datos`(`Descarga una copia completa de tus entrenamientos, rutinas, pesos y resúmenes diarios.`,2 boxes 158x44 br:12:`JSON completo`[ACTIVE #EAF3FF/#0066DB]|`CSV (hoja de cálculo)`,CTA `Generar exportación` h:44 br:12 #0066DB->OS ShareSheet)|510..622 Card3 `Documentos legales`(`Política de privacidad ›`,`Términos de servicio ›`)|642..856 Card4 `Eliminar cuenta`(border 1px #E02820@25%,title #C41C16,`Borra permanentemente tu cuenta, rutinas, historial y resúmenes en el servidor. Tus registros dentro de Apple Salud permanecen intactos en tu teléfono.`,CTA `Eliminar mi cuenta` 326x48 br:24 #D7261E #FFFFFF)|y=907 HomeInd.
-Modal_Confirmar_Borrado(390x420,br:32,NO_HomeInd):DF/Modal_Sheet_Header(`Cancelar` | `Confirmar eliminación`)+`Esta acción es irreversible. Se borrará tu cuenta y datos asociados en menos de 24 h con confirmación por correo.`+re-auth(`Escribe ELIMINAR` or FaceID/Apple re-auth)+CTA `Eliminar definitivamente`(#D7261E,disabled until validated,NO dark-pattern retention screens).

### P0-09: System_Estados_Core (State_01_Calibracion_Dia1 SCREEN 390x844 + 3 States via DF/System_State_Card)
1.State_01_Calibracion_Dia1(SCREEN 390x844 w/BottomTabBar):0..106 Header `Resumen`|116..224 Banner #EAF3FF br:20 pad:14(`Calibrando tu perfil · Día 1 de 7`+bar 1/7+`Cada noche con reloj afina tu rango personal`)|236..392 FitnessScore Tri-Arco track #E5E5EA,center `—`+pill `Calibrando`|404..540 Card Entrenamiento(ACTIVE Day1)|552..684 Bento `Sueño —`/`VHR —`+`Conectar Salud`|761..823 BottomTabBar|y=831 HomeInd.(Never shows 0 or red alerts on Day1;Gym & Weight active Day1).
2.State_02_Carga_Skeleton(390x844):Mirror geometry of Tab_01_Home,blocks #E5E5EA->#F2F2F7 br:8,opacity pulse 0.55<->1.0 900ms Reanimated(ONLY when MMKV cache miss >300ms;normal cached opens <300ms show subtle `Sincronizando…` pill).
3.State_03_Error_Permiso(390x844 in Tab_02_Salud):Centered DF/System_State_Card y=160..420 h:260,icon #BE183D on #FDEBF0 48x48,`Sin acceso a tus datos de salud` 18px Bold,`Activa lectura en Ajustes › Privacidad y seguridad › Salud › DailyFitness.`,CTAs `Reintentar`(#0066DB)+`Ver instrucciones`(handles iOS silent denial & Android HC Two-Strike).
4.State_04_Offline_Banner(Sticky overlay y=108..140):358x32 br:16 #E5E5EA txt #5A5A60(5.46:1 AA) `Sin conexión · Tus registros se guardan en el teléfono`(auto-dismisses when MMKV queue syncs to Supabase).

### P1-01: Detail_Rutina_Gimnasio (SCREEN 390x960) + Builder_Rutina_Gimnasio (Edit Variant)
-y=0..98 NavBar(`‹ Rutinas` | `Rutina` | `Editar` #0066DB + `•••`->DF/Action_Sheet_iOS26:`Duplicar rutina`,`Mover a carpeta`,`Eliminar rutina` #D7261E)|y=106..174 Hero `Tren Superior A` 28px Bold+pill `Torso / Pierna`(#FFF2E6/#B54708)+`5 ejercicios · 16 series · ~48 min`|y=186..424 Card1 `Músculos de la rutina` MuscleMap_SVG dual 260x160|y=436..796 Card2 `Ejercicios (5)`(5 rows h:62,4px blue left bar on Superset A,`4 series · 8–10 reps · Descanso 120 s ›`->Detail_Ejercicio)|y=856..908 CTA `Empezar entrenamiento` 358x52 #0066DB->Tab_03b|y=947 HomeInd.
-Builder_Rutina_Gimnasio(EditVar):Reuses Builder_Rutina_Gimnasio w/title `Editar rutina`,CTA `Guardar cambios`,footer link `Eliminar rutina`.

### P1-02: Modal_Selector_Carpeta_Rutina (SHEET 390x560, br:32, NO_HomeInd)
-y=0..60 DF/Modal_Sheet_Header(`Cancelar` | `Carpeta` | `Listo`)|y=72..312 Card 4 radio rows h:60(`Torso / Pierna · 4 rutinas`[SEL ✓ #0066DB],`Fuerza para corredores · 3 rutinas`,`Fullbody · 2 rutinas`,`Sin carpeta · 1 rutina`)|y=324..424 Card `+ Nueva carpeta` inline input #F5F5F9 h:42 br:12 + btn `Crear`|y=472..524 CTA `Guardar ubicación`(#0066DB).

### P1-03: Detail_Config_Entrenamiento (SCREEN 390x960, br:44)
-y=0..98 NavBar(`‹ Ajustes` | `Entrenamiento` | `Guardar`)|y=110..274 Card1 `Enfoque principal` 2x2 pills 158x48(`Salud general`,`Ganar músculo`,`Correr`,`Atleta híbrido`[ACTIVE #EAF3FF/#0066DB])|y=288..444 Card2 `Objetivo semanal`(`Días de running` `3` blue,`Días de gimnasio` `2` orange,`Día de tirada larga: Sábado ›`)|y=458..690 Card3 `Zonas de frecuencia cardíaca`(`FC máx. 190 lpm`,DF/Garmin_HR_Zones_Bar[Z1 #8E8E93,Z2 #007AFF,Z3 #24A148,Z4 #E06500,Z5 #E02820],5 editable rows Z1 `<114`..Z5 `>171 lpm`+`Recalcular automático`)|y=704..888 Card4 `Modo Gimnasio en Vivo`(`Descanso por defecto 90 s ›`,`Mantener pantalla activa` ON,`Auto-scroll en superseries` ON)|y=947 HomeInd.

### P1-04: Modal_Editar_Actividad (SHEET 390x780, br:32, NO_HomeInd)
-Entry:History->`+` or `••• Editar` in Run/Gym details.
-y=0..60 DF/Modal_Sheet_Header(`Cancelar` | `Editar actividad` | `Guardar`)|y=72..108 SegmentedControl(`Running`[ACTIVE]|`Gimnasio`|`Otro`)|y=120..316 Card1 `Datos generales`(`Título`,`Fecha y hora ›`,`Duración ›`)|y=328..496 Card2 `Métricas`(Run:`Distancia 10,42 km`,`Desnivel +94 m`,`FC media 158 lpm`;Gym:exercises link+`Volumen 6.949 kg`)|y=508..668 Card3 `Esfuerzo percibido (sRPE)` 1–10(`7 · Exigente`)+input `Nota personal`|y=688..756 CTA `Guardar cambios`(#0066DB)+link `Eliminar actividad`(#D7261E->DF/Action_Sheet_iOS26).

### P1-05: Modal_Selectores_Peso_Avanzado (SHEET 390x640, br:32, NO_HomeInd)
-Entry:Modal_Registrar_Peso->`Fecha y hora` or `% Grasa o cintura (opcional)`.
-y=0..60 DF/Modal_Sheet_Header(`‹ Volver` | `Detalles del registro` | `Aplicar`)|y=72..372 Card1 DF/Date_Time_Picker_Card(iOS inline cal Nov 2026 day 27 #0066DB + `Hora` pill `07:30`;Android:M3 DatePickerDialog+TimePicker)|y=384..524 Card2 `Medidas opcionales`(2 rows h:48:`% Grasa corporal` `14,8 %`,`Perímetro de cintura` `81,0 cm`)|y=560..612 CTA `Aplicar al registro`(#0066DB).

### P1-06: Modal_Grafica_Expandida (8 Independent Metric Variants, SHEET 390x844, br:32, NO_HomeInd)
-DesignRule:Each metric opens its own independent single-metric popup(2 Penpot templates:Ritmo+VHR;all 8 governed by matrix).
-Anatomy:DF/Modal_Sheet_Header -> DF/Scrub_Chart_Header -> ChartCard(h:296,1px hairline,right Y-axis) -> 3-KPI Card -> Bottom Distribution/Rail Card -> Footer `Arrastra para explorar · Toca dos veces para reiniciar`.
-MATRIX[Variant | Instrument | Toggle | ScrubHeader | 3-KPIs | BottomCard]:
1.Ritmo(Run):Curve #007AFF(inv Y:fast top)|`Suavizada|Bruta`|`KM 4,2 · 4:14 /km · Más rápido que media`|`Medio 4:26|Mejor km 4:14|Ajust. pend. 4:21`|Distribución por ritmo(Z2–Z5)
2.Cadencia(Run):Curve #E06500|`Suavizada|Bruta`|`KM 4,2 · 178 ppm`|`Media 176|Máx. 183|Mín. 168`|Estabilidad de zancada(172–182 ppm)
3.Desnivel(Run):Area #24A148(18%->0%)|`Altitud|Pendiente`|`KM 4,2 · 668 m · +2,4%`|`Desnivel +94 m|Desnivel -91 m|Máx. 682 m`|Tramos clave de subida/bajada
4.Potencia(Run):Curve #9333EA|`Suavizada|Bruta`|`KM 4,2 · 312 W`|`Media 296 W|Máx. 334 W|Normaliz. 302 W`|Zonas de potencia(Z1–Z5)
5.VHR(Biom):DF/VHR_7D_Lollipop(NO_LINE,outlier #E0244D)|`7D|30D`|`DOM 22 · 54 ms · Fuera de basal`|`Media 67 ms|Pico 94 ms|Basal 62–76`|DF/HRV_4Zone_Bar
6.FC_reposo(Biom):Curve #E0244D+band #E0244D@08%|`7D|30D`|`JUE 26 · 49 lpm · En basal`|`Hoy 49|Media 50|Nocturna 51`|DF/Vitals_Range_Rail(47–52 lpm)
7.Peso(Nut):Trend #007AFF+Scale #AEAEB2+Goal #157A34|`30D|90D|Etapa`|`14 NOV · 73,8 kg (Báscula 74,0)`|`Tendencia 73,4|Ritmo -0,30/sem|Meta 72,0`|Progreso de etapa(67% · ~5 sem)
8.Sueño(Salud):Bars #5856D6+Deficit #D1D1D6+Goal 7.5h|`7D|30D`|`VIE 27 · 7h 24m · Score 86`|`Media 7h 18m|Eficiencia 95%|Meta 7h 30m`|Barra apilada 100% fases promedio

### P1-07: Detail_Unidades_Notificaciones (SCREEN 390x920, br:44)
-y=0..98 NavBar(`‹ Ajustes` | `Preferencias`)|y=110..342 Card1 `Unidades`(4 rows h:48,segmented 110x30:`Distancia km|mi`,`Peso kg|lb`,`Energía kcal|kJ`,`Temperatura °C|°F`)|y=358..658 Card2 `Notificaciones`(5 rows h:52,toggle #24A148:`Resumen matutino · 07:30 ›`,`Recordatorio de entreno · 1 h antes`,`Aviso de combustible · Pre-sesión`,`Fin de descanso en gimnasio`,`Reprogramación por fatiga`)|y=674..792 Card3 `Horas de silencio`(toggle ON+`De 22:30 a 07:00` #0066DB)|y=808..880 Card4 `Calendario`(`Inicio de semana: Lunes | Domingo`)|y=907 HomeInd.

### P1-08: Modal_Auth_Acceso (SHEET 390x540, br:32, NO_HomeInd; promotes to P0 when Cloud Auth enabled)
-y=0..60 DF/Modal_Sheet_Header(`Cancelar` | `Tu cuenta`)|y=76..136 `Guarda tu progreso` 22px Bold + `Sincroniza tus rutinas y preferencias entre dispositivos`|y=152..272 Btn `Continuar con Apple` 358x52 br:26 #1C1C1E txt #FFFFFF(mandatory per AppStore 4.8 alongside Google)+gap 12+Btn `Continuar con Google` 358x52 br:26 #FFFFFF border 1px #D1D1D6|y=288..312 `o con correo`|y=324..436 Card 2 fields(`Correo electrónico`,`Contraseña`,inline error #FDECEC/#C41C16)|y=456..508 CTA `Continuar`(#0066DB).

### P2-01..04: Secondary Flow Closures
-P2-01 Modal_Agenda_Dia(SHEET 390x480):0..60 Header(`Cerrar`|`Agenda de hoy`|`Vie 27`);72..376 Card 3 Google Calendar events+highlighted `18:30 · Ventana libre sugerida`(`Series 5×800 m · 42 min`,3px #007AFF left bar);396..448 CTA `Ir a Entrenamiento`.
-P2-02 Detail_Progresion_Grupo(SCREEN 390x880):0..98 NavBar(`‹ Progresión`|`Pecho y Hombro`);108..174 Hero `+8,2%` 36px Bold #157A34 + `Fuerza estimada · Últimos 30 días`;186..396 Card 30D curve(#24A148+`⤢`);408..768 Card `Ejercicios que suman aquí`(4 rows h:72:`Press de banca +10,2%`,`Press inclinado +7,8%`,`Elevaciones laterales +6,5%`,row `›`->Detail_Ejercicio).
-P2-03 Modal_Parciales_Completos(SHEET 390x740):0..60 Header(`Cerrar`|`Parciales · 10,42 km`|`Por km`);72..690 Card header `KM · RITMO · PROGRESIÓN · FC`+11 rows h:44(1..10+0,42 km,best split km 8 `4:14` highlighted #0066DB Bold + 100% bar #007AFF).
-P2-04 Modal_Compartir_Actividad(SHEET 390x680)+Detail_Resumen_Semanal(SCREEN 390x980):Share=9:16/1:1 preview+template selector(`Ruta|Mapa muscular|Métricas`)+toggle `Ocultar inicio y fin (privacidad)`(DEFAULT ON for GPS)+CTA `Compartir`. WeeklyRecap=`Semana del 23 al 29 nov`,avg FitnessScore `83`,4 mini-boxes(`5 sesiones`,`38,4 km`,`7h 20m sueño`,`Balance +220 kcal`),guilt-free neutral tone+CTA `Compartir resumen`.

## 5. PHASE_2_ROADMAP, TECH_STACK & OPEN_DECISIONS
PRE_CODE_DESIGN_GATE:
1.00_Assets_Cleanup:Fix 3 overlapping labels on sheet 09;remove S42-S47 & 40km dot in Assets_04;replace #F97316->#E06500 & delete intra-workout note in Assets_06;in Detail_Calendario_Constancia replace `Cumplimiento 90% · Óptima`->`Días activos` (`16 días · 3,8 días/sem`,no chevron) & `18 / 20`->`18`;align Detail_Mapa_GPS_Fullscreen oval Retiro path w/thumbnail;verify `Ir a Resumen` sole CTA in DB_05c;check `VHR 68 · Listo` & avoid duplicate `Fuerza para corredores (3d)` in Hub_Rutinas.
2.Build_Penpot_MCP:Sequential 1-board-per-`execute_code` for 12 P0 + 8 P1 (+2 base Modal_Grafica_Expandida),validate PNG @2x `export_shape` & `overflow:[]`.
3.Export_Tokens:Add Fat ink `#9A6700`/`#A15200`,tag `#8E8E93` UI-only,export W3C DTCG JSON `tokens/dailyfitness.tokens.json`.
4.DarkMode_Decision:DEFERRED to v1.2(keep W3C DTCG semantic readiness in Hito 0).
PROTOTYPE_&_VALIDATION:
-Penpot_Prototype:6 macro flows(F1:OB->Day1,F2:DB->Nut,F3:LiveGym+CreateEx,F4:Run+Chart+MapFS,F5:Weight+Goal,F6:Connections+Privacy) using `NavigateTo|OpenOverlay|CloseOverlay` with `Push|Slide|Dissolve`(Penpot lacks native SmartAnimate;set ViewMode hotspot hints=`Don't show`).
-User_Test(NN/g_Lean_3d):n=5(2 GeneralHealth,2 Hybrid,1 GarminRun) via Penpot ViewMode moderated 30m + Lyssna free(5s/first-click PNGs). Pass:TSR>=85%(100% on Set+CreateEx & DeleteAccount),SEQ>=5.5/7,SUS>=75,Score<10s,Weight<15s,CreateEx<35s,Kcal<10s.
PRODUCTION_STACK_&_MILESTONES:
-Pipeline:W3C_DTCG->StyleDictionary_v4->NativeWind_v4/v5+`src/theme/tokens.ts`(Skia).
-Native:Expo_SDK_54-56(DevBuild),`expo-glass-effect`(iOS)+`<Tabs>`M3(Android),`@shopify/react-native-skia`,`react-native-reanimated` 4.2+(`preventShadowTreeCommitExhaustion`,UI-thread transforms/opacity only,no JS `sv.value` reads),`react-native-gesture-handler`(`Gesture.Pan().activeOffsetX([-8,8]).failOffsetY([-12,12]).simultaneousWithExternalGesture(scrollRef)`).
-Data_&_Health:Zustand(RAM)->`react-native-mmkv`(JSI <300ms)->Supabase_PostgreSQL(JSONB `workouts_done`,strict RLS,monotonic `GREATEST()` RPCs). Health:`@kingstinct/react-native-healthkit` or `expo-healthkit`(iOS 27 30D window,killed-app relaunch ~25s)+`react-native-health-connect`(Android API 36,16KB pages,history/bg permissions,Two-Strike handling,foreground service `killServiceOnDestroy:false`,`distanceInterval:0`). Garmin Connect Starter optional(0d initial history,Clause 6.4 attribution).
-Milestones:H0(1w:DTCG->NativeWind,DevBuild,Supabase Auth/RLS,Modal_Auth_Acceso+Detail_Privacidad_Export_Borrar)->H1(2w:TracerBullet real HealthKit/HC+MMKV+OB01..04+Conexiones)->H2(3w:DB+Home+Salud+SystemStates)->H3(3-4w:Entreno+LiveGym+Exercises+Rutinas)->H4(2-3w:Nutricion+Peso+8_SkiaCharts)->H5(2w:Physical QA iOS26/27 & Android16 API36 16KB,PrivacyInfo.xcprivacy,Play deletion URL,TestFlight/Play Closed Beta).
-Post_MVP_Waves:v1.1=`expo-widgets`(SDK56 stable) LiveActivities+Home/LockWidgets+Android16 `Notification.ProgressStyle`+ShareCard GPS PrivacyZone;v1.2=WorkoutKit(`CustomWorkout`+`WorkoutScheduler`)+WeeklyRecap+DarkMode;v1.3=AppIntents/Siri/AppActions;v2.0=watchOS/WearOS companion+Social(AppStore 1.2 UGC).