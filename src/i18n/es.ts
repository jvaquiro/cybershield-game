// All Spanish UI strings live here.
const pct = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 1 });
const formatPercent = (value: number) => `${pct.format(value)} %`;
/** "Correo de phishing" → "correo de phishing"; acronyms such as "USB o ..." stay as they are. */
const lowerFirst = (text: string) =>
  /^\p{Lu}\p{Ll}/u.test(text) ? text.charAt(0).toLowerCase() + text.slice(1) : text;

export const es = {
  appTitle: 'CyberShield',
  placeholderBadge: 'Datos de prueba',
  formatPercent,

  start: {
    subtitle: 'Una ciudad encendida depende de una infraestructura protegida',
    duel: 'Duelo 1 vs 1',
    duelHint: 'Asedio en vivo de 60 segundos',
    simulation: 'Simulación',
    simulationHint: 'Elige una defensa y mide el riesgo',
    ranking: 'Ranking',
    city: 'Ciudad',
    diagramAria: 'La subestación lleva energía a la ciudad',
  },

  steps: ['Mapa', 'Defensa', 'Resultado'],
  stepsAria: 'Pasos de la simulación',

  levels: {
    4: 'Red empresarial',
    3: 'Operaciones',
    2: 'Supervisión',
    1: 'Control',
    0: 'Proceso',
  } as Record<number, string>,
  levelLabel: (level: number) => `Nivel ${level}`,

  map: {
    title: 'Mapa de la subestación',
    hint: 'Pasa el mouse o toca un activo para ver su información',
    next: 'Elegir defensa',
    ariaLabel: 'Mapa de la subestación por niveles Purdue',
  },

  assetCard: {
    level: 'Nivel',
    protocol: 'Protocolo',
    risk: 'Riesgo',
    riskFormula: (probability: number, impact: number, risk: number) =>
      `Probabilidad ${probability} × Impacto ${impact} = ${risk}`,
    close: 'Cerrar',
  },

  defense: {
    title: 'Elige tu defensa',
    hint: (budget: number) =>
      budget === 1
        ? 'Tienes presupuesto para 1 control'
        : `Tienes presupuesto para ${budget} controles`,
    selected: (count: number, budget: number) => `${count} de ${budget}`,
    selectedAria: (count: number, budget: number) => `Elegidos ${count} de ${budget}`,
    stopsAtEntry: 'Lo detiene en la entrada',
    stopsBefore: (asset: string) => `Lo detiene antes de ${asset}`,
    savedAssets: (saved: number, total: number) =>
      saved === 1 ? `Salva 1 de ${total} activos` : `Salva ${saved} de ${total} activos`,
    stripAria: (route: string) => `Recorrido del ataque por ${route}`,
    back: 'Volver al mapa',
    simulate: 'Simular',
  },

  result: {
    title: 'Resultado del ataque',
    attackTitle: 'Así avanzó el ataque',
    legendReached: 'Activo alcanzado',
    legendBlocked: 'Punto de bloqueo',
    showRisk: 'Ver el riesgo',
    showAttack: 'Ver el ataque',
    stoppedBy: (control: string) => `Detenido por ${control}`,
    notStopped: 'Sin bloquear',
    totalRisk: 'Riesgo total',
    routeRisk: 'Riesgo de la ruta',
    riskMeterAria: (before: number, after: number) => `Riesgo baja de ${before} a ${after}`,
    reduction: (value: number, percent: number) =>
      `Reducción: ${value} (${formatPercent(percent)})`,
    cityOn: (percent: number) => `Ciudad encendida: ${formatPercent(percent)}`,
    cityScenario: (entry: string) => `Si el atacante entra por ${lowerFirst(entry)}`,
    cityAria: (percent: number) => `${formatPercent(percent)} de la ciudad sigue con luz`,
    recommendation: 'Recomendación de CyberShield',
    yourChoice: 'Tu defensa',
    match: '¡Tu defensa coincide con la recomendación!',
    equivalent: 'Tu defensa protege igual que la recomendación.',
    whyLowerRisk: (rec: string, recRisk: number, userRisk: number) =>
      `${rec} deja un riesgo de ${recRisk} en vez de ${userRisk}: el atacante alcanza menos activos.`,
    whyMoreRoutes: (rec: string) => `${rec} deja el mismo riesgo, pero bloquea más rutas.`,
    whyEarlier: (rec: string) =>
      `${rec} deja el mismo riesgo, pero detiene el ataque antes, más cerca de la entrada.`,
    retry: 'Probar otra defensa',
    home: 'Volver al inicio',
  },

  roles: {
    defender: 'Defensor',
    attacker: 'Atacante',
  },

  siege: {
    briefingTitle: 'Asedio a la subestación',
    goal: 'Jueguen al mismo tiempo: 60 segundos para salvar o apagar la ciudad',
    rules: {
      defender: [
        'Toca el número en el mapa o en tu panel antes de que pase el ataque.',
        'Si fallas o caes en un señuelo, ese control se traba.',
        'En el último instante es perfecto: ganas energía y aturdes al atacante.',
      ],
      attacker: [
        'Lanza ataques por las rutas hasta llegar a los interruptores.',
        'Los señuelos se ven iguales, pero desaparecen: hazle gastar energía.',
        'Deja la ciudad sin luz hasta agotar su resistencia.',
      ],
    },
    ready: 'Estoy listo',
    waiting: 'Esperando al otro jugador',
    exit: 'Salir',
    energy: 'Energía',
    endurance: 'Resistencia de la ciudad',
    surge: '¡Energía x2!',
    combo: (count: number) => `¡Perfecto! x${count}`,
    whiff: 'Fallo',
    stunned: 'Aturdido: sin recarga',
    bestCombo: (count: number) => `Mejor racha: ${count} perfectos seguidos`,
    refund: (energy: number) => `+${new Intl.NumberFormat('es-CO').format(energy)}`,
    mute: 'Silenciar',
    unmute: 'Activar sonido',
    perfectBlocks: (count: number) =>
      count === 1 ? '1 bloqueo perfecto' : `${count} bloqueos perfectos`,
    controlCost: (cost: number) => `Cada control cuesta ${cost}`,
    attack: 'Atacar',
    feint: 'Señuelo',
    costs: (action: string, cost: number) => `${action}, cuesta ${cost} de energía`,
    deliveredTitle: 'Energía entregada',
    fromTo: (before: number, after: number) => `De ${before} a ${after}`,
    totalRisk: (before: number, after: number) => `Riesgo total: de ${before} a ${after}`,
    ends: {
      blocked: '¡Bloqueado!',
      perfect: '¡Perfecto!',
      faded: 'Era señuelo',
      breached: '¡Apagón!',
    },
    verdicts: {
      defender: '¡Ciudad salvada!',
      attacker: '¡Ciudad apagada!',
    },
    winner: (role: string) => `Gana el ${role.toLowerCase()}`,
    delivered: (percent: number) => `Energía entregada: ${formatPercent(percent)}`,
    summary: (blocked: number, attacks: number) =>
      attacks === 1
        ? `${blocked} de 1 ataque bloqueado`
        : `${blocked} de ${attacks} ataques bloqueados`,
    feintsBlocked: (count: number) =>
      count === 1 ? 'El defensor cayó en 1 señuelo' : `El defensor cayó en ${count} señuelos`,
    nameLabel: 'Defensor, escribe tu nombre para el ranking',
    namePlaceholder: 'Tu nombre',
    save: 'Guardar',
    savedOk: (name: string) => `${name} sumó una ciudad salvada`,
    analysis: 'Ver análisis',
    analysisTitle: 'Análisis de CyberShield',
    backToResult: 'Ver resultado',
    matchRisk: 'Riesgo de los ataques',
    matchRiskHint: 'Sin defensas y con tus defensas',
    bestControl: 'Tu mejor control',
    bestControlDetail: (blocks: number, risk: number) =>
      `${blocks === 1 ? '1 bloqueo' : `${blocks} bloqueos`}: evitó ${risk} de riesgo`,
    noBlocks: 'Ningún control bloqueó un ataque',
    recommendation: (budget: number) =>
      budget === 1
        ? 'Si solo pudieras instalar 1 control'
        : `Si solo pudieras instalar ${budget} controles`,
    rematch: 'Revancha: cambien de rol',
    home: 'Inicio',
    ranking: 'Ranking',
  },

  lan: {
    scan: 'Escaneen su código con la tableta o el celular',
    otherAddress: 'Usar otra red',
    noNetwork: 'Este computador no está conectado a ninguna red',
    waitingDevice: 'Esperando dispositivo',
    connected: 'Conectado',
    ready: 'Listo',
    free: 'Desconectar',
    stop: 'Terminar',
    serverLost: 'Sin conexión con el servidor. Ejecuta "npm run fair" en este computador.',
    pausedTitle: 'Pausa',
    paused: (role: string) => `Se desconectó el ${role.toLowerCase()}`,
    again: 'Para jugar otra vez, toquen "Revancha" en sus pantallas',
    connecting: 'Conectando…',
    lost: 'Sin conexión. Reintentando…',
    noDisplay: 'Abre la pantalla grande en el computador',
    busy: 'Ya hay otro dispositivo en este puesto',
    replaced: 'Este puesto quedó libre en la pantalla grande',
    reconnect: 'Volver a conectar',
    oneReady: (role: string) => `El ${role.toLowerCase()} pide revancha`,
    lookUp: 'Mira la pantalla grande',
    won: '¡Ganaste!',
    lostMatch: 'Perdiste',
    rematch: 'Revancha',
    waitingRival: 'Esperando al rival',
  },

  ranking: {
    title: 'Ranking de ciudades salvadas',
    duels: (count: number) => (count === 1 ? '1 duelo jugado' : `${count} duelos jugados`),
    citiesSaved: (count: number) =>
      count === 1 ? '1 ciudad salvada' : `${count} ciudades salvadas`,
    empty: 'Aún no hay ciudades salvadas. ¡Juega un duelo!',
    listAria: 'Defensores con más ciudades salvadas',
    count: (count: number) => (count === 1 ? '1 ciudad' : `${count} ciudades`),
    back: 'Volver',
    clear: 'Borrar ranking',
    clearConfirm: 'Toca otra vez para borrar',
  },

  kiosk: {
    title: '¿Siguen ahí?',
    countdown: (seconds: number) => `Volviendo al inicio en ${seconds} s`,
    tapToContinue: 'Toca la pantalla para continuar',
  },

  dataError: {
    title: 'Error en los datos de la subestación',
    hint: 'Revisa el archivo src/data/subestacion.json',
  },

  schemaErrors: {
    emptyText: 'El texto no puede estar vacío',
    emptySteps: 'La ruta debe tener al menos un paso',
    emptyBlocks: 'El control debe bloquear al menos un paso',
    duplicateId: (collection: string, id: string) => `Id repetido en ${collection}: "${id}"`,
    unknownAsset: (routeId: string, assetId: string) =>
      `La ruta "${routeId}" usa el activo "${assetId}", que no existe en assets`,
    unknownRoute: (controlId: string, routeId: string) =>
      `El control "${controlId}" bloquea la ruta "${routeId}", que no existe en routes`,
    invalidStepIndex: (controlId: string, routeId: string, stepIndex: number, length: number) =>
      `El control "${controlId}" usa stepIndex ${stepIndex} en la ruta "${routeId}", ` +
      `pero debe estar entre 0 y ${length - 1}`,
    duplicateOutcome: (level: string) => `Nivel repetido en outcomes: ${level}`,
    missingOutcome: (level: number) =>
      `Falta un outcome para el nivel ${level}, que es usado por las rutas`,
    budgetTooLarge: (budget: number, count: number) =>
      `defenderBudget (${budget}) es mayor que el número de controles (${count})`,
  },
} as const;
