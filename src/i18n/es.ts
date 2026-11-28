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
    duelHint: 'Defensor contra atacante',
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

  duelSteps: ['Defensa', 'Ataque', 'Resultado'],

  roles: {
    defender: 'Defensor',
    attacker: 'Atacante',
  },

  pass: {
    handTo: (role: string) => `Pasa el dispositivo al ${role.toLowerCase()}`,
    defenderTitle: 'Turno del defensor',
    defenderAvoid: 'Atacante, voltéate',
    attackerTitle: 'Turno del atacante',
    attackerAvoid: 'Defensor, voltéate',
    revealTitle: 'Defensa y ataque listos',
    revealAvoid: 'Miren juntos la pantalla',
    ready: 'Estoy listo',
    launch: 'Lanzar ataque',
    exit: 'Salir del duelo',
  },

  duel: {
    defenderTitle: 'Defensor: elige 1 control',
    defenderHint: 'El atacante no lo verá',
    attackerTitle: 'Atacante: elige 1 ruta',
    attackerHint: 'El defensor no la verá',
    confirm: 'Confirmar en secreto',
    entry: (entry: string) => `Entra por: ${entry}`,
    target: (asset: string) => `Meta: ${asset}`,
    routeAria: (route: string) => `Activos de la ruta ${route}`,
    attackTitle: 'Ataque en curso',
    matchup: (control: string, route: string) => `Defensa: ${control} · Ataque: ${route}`,
    seeResult: 'Ver resultado',
    verdicts: {
      saved: '¡Ciudad salvada!',
      partial: 'Apagón parcial',
      blackout: '¡Apagón total!',
    },
    winner: (role: string) => `Gana el ${role.toLowerCase()}`,
    stoppedAtEntry: (control: string) => `${control} detuvo el ataque en la entrada`,
    stoppedBefore: (control: string, asset: string) =>
      `${control} detuvo el ataque antes de ${asset}`,
    notStopped: (control: string, asset: string) =>
      `${control} no cubre esta ruta: el ataque llegó a ${asset}`,
    cityOff: (percent: number) => `Se apagó el ${formatPercent(percent)} de la ciudad`,
    nameLabel: 'Defensor, escribe tu nombre para el ranking',
    namePlaceholder: 'Tu nombre',
    save: 'Guardar',
    savedOk: (name: string) => `${name} sumó una ciudad salvada`,
    analysis: 'Ver análisis',
    analysisTitle: 'Análisis de CyberShield',
    backToDuel: 'Ver duelo',
    thisRoute: (route: string) => `Riesgo de ${route}`,
    bestForRoute: 'Contra esta ruta',
    bestForRouteMatch: 'Elegiste el mejor control contra esta ruta.',
    bestForRouteOther: (control: string, risk: number) =>
      `El mejor era ${control}: deja un riesgo de ${risk}.`,
    overall: 'Sin saber la ruta',
    rematch: 'Revancha',
    home: 'Inicio',
    ranking: 'Ranking',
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
