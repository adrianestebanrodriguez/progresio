import type {
  Activity,
  Alternative,
  BudgetCategory,
  BudgetItem,
  Project,
  Stakeholder,
  TreeNode,
} from './types';
import { uuid } from './id';
import { normalizeProject } from './project';

/* ------------------------- Constructores auxiliares ------------------------ */

export function bi(
  id: string,
  category: BudgetCategory,
  description: string,
  unit: string,
  quantity: number,
  months: number,
  monthlyCost: number,
): BudgetItem {
  return { id, category, description, unit, quantity, months, monthlyCost };
}

function node(id: string, text: string, ...children: string[]): TreeNode {
  return {
    id,
    text,
    children: children.map((t, i) => ({ id: `${id}.${i + 1}`, text: t, children: [] })),
  };
}

function indicator(id: string, name: string, baseline: string, target: string) {
  return { id, name, baseline, target };
}

/* ---------------------------------- Datos ---------------------------------- */

const alternatives: Alternative[] = [
  {
    id: 'alt-1',
    title: 'Cosecha, cuidado y vigilancia nutricional',
    approach: 'Seguridad alimentaria y vigilancia comunitaria',
    mechanism: 'Produce alimentos locales en huertas familiares y comunitarias y vigila el estado nutricional para actuar antes de que aparezca la desnutrición.',
    summary:
      'Combina huertas familiares y comunitarias con tiendas de intercambio de alimentos, escuelas de cuidado para madres y cuidadores y un sistema comunitario de tamizaje nutricional con remisión oportuna. La comunidad produce, decide y vigila.',
    targetFocus: 'Familias con niños y niñas menores de cinco años en los corregimientos rurales de Turbo, con énfasis en madres gestantes y lactantes.',
    keyActions: [
      'Adecuar 40 huertas familiares y comunitarias con especies locales de alto valor nutricional',
      'Desarrollar escuelas de cuidado y alimentación saludable para cuidadores',
      'Implementar tamizaje nutricional trimestral con ruta de remisión a la ESE municipal',
      'Montar tiendas comunitarias de intercambio de alimentos y una emisora comunitaria',
    ],
    expectedChange:
      'Niños y niñas con estado nutricional adecuado, familias que consumen a diario alimentos frescos producidos en su territorio y casos de riesgo detectados y atendidos a tiempo.',
    whyDifferent:
      'Las soluciones actuales entregan alimentos asistencialmente o capacitan de forma aislada; esta alternativa ataca la causa de fondo (disponibilidad y prácticas) y convierte a la comunidad en productora y vigilante.',
    novelty:
      'Integra la huerta, la tienda de intercambio y el tamizaje comunitario en un solo circuito liderado por agentes comunitarias del propio corregimiento.',
    risks: [
      'Variabilidad climática que afecte los ciclos de cosecha',
      'Rotación de los agentes comunitarios capacitados',
      'Baja adherencia de las familias a los controles nutricionales',
    ],
    feasibility: 'Alta',
    timeToResultsMonths: 6,
    estimatedDurationMonths: 12,
    estimatedBudgetLevel: 'Medio',
  },
  {
    id: 'alt-2',
    title: 'Cocinas saludables y consejería a domicilio',
    approach: 'Servicios de cuidado y educación alimentaria',
    mechanism: 'Lleva la educación alimentaria al hogar y a las cocinas comunitarias para transformar las prácticas diarias de preparación y cuidado.',
    summary:
      'Instala cocinas pedagógicas comunitarias y despliega visitas domiciliarias de consejería en alimentación y cuidado materno-infantil, articuladas con los controles de crecimiento de la ESE municipal.',
    targetFocus: 'Madres, padres y cuidadores primarios de niños menores de cinco años y mujeres gestantes.',
    keyActions: [
      'Montar tres cocinas pedagógicas comunitarias en los corregimientos priorizados',
      'Realizar visitas domiciliarias de consejería con enfoque cultural',
      'Formar a 20 consejeras comunitarias en alimentación infantil',
    ],
    expectedChange:
      'Hogares que preparan alimentación complementaria nutritiva con alimentos disponibles en la región y que asisten a sus controles de crecimiento.',
    whyDifferent:
      'Se concentra en el comportamiento del cuidador dentro del hogar, ámbito que las campañas masivas y las entregas de alimentos actuales no modifican.',
    novelty: 'Usa cocinas pedagógicas itinerantes y consejeras del propio territorio que hablan la lengua de la comunidad.',
    risks: ['Baja asistencia a las visitas domiciliarias', 'Desgaste de las consejeras voluntarias'],
    feasibility: 'Alta',
    timeToResultsMonths: 4,
    estimatedDurationMonths: 10,
    estimatedBudgetLevel: 'Bajo',
  },
  {
    id: 'alt-3',
    title: 'Mercado digital del campesino y canasta local',
    approach: 'Tecnología y cadena de suministro local',
    mechanism: 'Conecta la producción campesina con los hogares mediante pedidos digitales y entregas recurrentes de canastas de alimentos frescos a precio justo.',
    summary:
      'Desarrolla una plataforma sencilla de pedidos por WhatsApp y una red de puntos de entrega para que las familias reciban canastas de alimentos locales, acompañadas de prescripción nutricional hecha por el personal de salud.',
    targetFocus: 'Hogares rurales con acceso limitado a plazas de mercado y pequeños productores campesinos.',
    keyActions: [
      'Diseñar e implementar la plataforma de pedidos y trazabilidad',
      'Organizar una red de 12 puntos de entrega comunitaria',
      'Vincular la prescripción nutricional de la ESE con la canasta local',
    ],
    expectedChange:
      'Familias que acceden cada semana a alimentos frescos locales sin desplazarse y productores con ingresos más estables.',
    whyDifferent:
      'Las soluciones actuales no intervienen la cadena de suministro ni el acceso físico; esta alternativa reduce tiempo y costo de acceso usando tecnología simple.',
    novelty: 'Combina prescripción nutricional clínica con logística campesina local y pago contra entrega.',
    risks: ['Baja conectividad en veredas', 'Dificultad para sostener la operación logística'],
    feasibility: 'Media',
    timeToResultsMonths: 5,
    estimatedDurationMonths: 12,
    estimatedBudgetLevel: 'Medio',
  },
  {
    id: 'alt-4',
    title: 'Red de madres gestoras del cuidado',
    approach: 'Formación de capacidades y liderazgo comunitario',
    mechanism: 'Forma lideresas comunitarias que acompañan a las familias durante el embarazo y los primeros cinco años de vida.',
    summary:
      'Crea una red de madres gestoras capacitadas que acompañan a las familias durante el embarazo y los primeros cinco años de vida, con herramientas sencillas de seguimiento y articulación con los servicios de salud.',
    targetFocus: 'Madres gestantes, lactantes y familias con niños menores de cinco años en veredas dispersas.',
    keyActions: [
      'Seleccionar y formar a 30 madres gestoras del cuidado',
      'Establecer rutas de acompañamiento por visita y por llamada',
      'Articular la red con el programa de crecimiento y desarrollo de la ESE',
    ],
    expectedChange:
      'Familias acompañadas de forma continua que llegan antes a los servicios de salud y mejoran sus prácticas de cuidado.',
    whyDifferent:
      'Aprovecha el capital social existente en lugar de crear servicios paralelos, y actúa sobre la prevención temprana en veredas de difícil acceso.',
    novelty: 'Las gestoras reciben incentivos no monetarios y reconocimiento institucional que sostienen su labor en el tiempo.',
    risks: ['Sobrecarga de las lideresas', 'Dependencia de liderazgos individuales'],
    feasibility: 'Media',
    timeToResultsMonths: 6,
    estimatedDurationMonths: 12,
    estimatedBudgetLevel: 'Bajo',
  },
];

const stakeholders: Stakeholder[] = [
  {
    id: 's1',
    name: 'Madres y cuidadores de niños menores de cinco años',
    type: 'Comunitario',
    role: 'Población objetivo directa; deciden la alimentación y el cuidado diario de los niños.',
    expectation: 'Que sus hijos e hijas crezcan sanos y que el proyecto no les genere costos ni desplazamientos imposibles.',
    power: 'Medio',
    position: 'A favor',
    strategy: 'Vincularlos desde el diagnóstico, horarios compatibles con sus labores y representación en el comité comunitario.',
  },
  {
    id: 's2',
    name: 'Junta de Acción Comunal del corregimiento El Tres',
    type: 'Comunitario',
    role: 'Organización comunitaria que convoca y legitima las acciones en el territorio.',
    expectation: 'Protagonismo comunitario y obras o dotaciones que permanezcan en el corregimiento.',
    power: 'Medio',
    position: 'A favor',
    strategy: 'Firmar acuerdo de corresponsabilidad y ceder espacios para huertas, tienda y encuentros.',
  },
  {
    id: 's3',
    name: 'Secretaría de Salud Municipal de Turbo',
    type: 'Público',
    role: 'Autoridad sanitaria local; articula la vigilancia nutricional y el plan de primera infancia.',
    expectation: 'Cumplir las metas municipales de desnutrición crónica y tener información oportuna.',
    power: 'Alto',
    position: 'A favor',
    strategy: 'Incorporar el proyecto en el plan de acción municipal y compartir datos de SISVAN mediante acuerdo de manejo de información.',
  },
  {
    id: 's4',
    name: 'ESE Hospital Francisco Valderrama',
    type: 'Público',
    role: 'Prestador de servicios de salud; atiende los controles de crecimiento y las remisiones.',
    expectation: 'Que las remisiones sean oportunas y no saturen su capacidad instalada.',
    power: 'Alto',
    position: 'Neutral',
    strategy: 'Definir y firmar la ruta de remisión, con cupos preferentes y seguimiento conjunto de casos.',
  },
  {
    id: 's5',
    name: 'Secretaría de Agricultura y Desarrollo Rural de Turbo',
    type: 'Público',
    role: 'Asiste técnicamente la producción de alimentos y los mercados campesinos.',
    expectation: 'Fortalecer la economía campesina y la producción local.',
    power: 'Medio',
    position: 'A favor',
    strategy: 'Vincular el componente de huertas a sus programas de asistencia técnica y entrega de insumos.',
  },
  {
    id: 's6',
    name: 'Asociación de Productores Campesinos del Atrato',
    type: 'Social',
    role: 'Agrupa a productores locales que abastecerán las tiendas y los intercambios de alimentos.',
    expectation: 'Ingresos estables y acceso a compradores locales.',
    power: 'Medio',
    position: 'A favor',
    strategy: 'Acuerdo de compra y participación en la planeación de siembras y cosechas.',
  },
  {
    id: 's7',
    name: 'Fundación Raíces del Atrato',
    type: 'Social',
    role: 'Organización ejecutora propuesta; lidera la operación técnica y administrativa.',
    expectation: 'Cumplir metas y consolidar su presencia territorial.',
    power: 'Alto',
    position: 'A favor',
    strategy: 'Fortalecer su equipo con el coordinador del proyecto y rendir cuentas trimestrales a los financiadores.',
  },
  {
    id: 's8',
    name: 'Gobernación de Antioquia – Gerencia de Seguridad Alimentaria',
    type: 'Público',
    role: 'Cofinanciador potencial y rector de la política departamental de seguridad alimentaria.',
    expectation: 'Resultados demostrables y alineación con la política pública.',
    power: 'Alto',
    position: 'A favor',
    strategy: 'Presentar el proyecto en la convocatoria departamental y reportar avances en su tablero de indicadores.',
  },
  {
    id: 's9',
    name: 'Cooperación internacional para la primera infancia',
    type: 'Cooperación',
    role: 'Posible fuente de recursos complementarios y de asistencia técnica.',
    expectation: 'Enfoque de derechos, evidencia de resultados y sostenibilidad.',
    power: 'Alto',
    position: 'Neutral',
    strategy: 'Presentar el marco lógico y el sistema de seguimiento en la ventana de cooperación para la niñez.',
  },
  {
    id: 's10',
    name: 'Red de madres comunitarias y agentes de salud del corregimiento',
    type: 'Comunitario',
    role: 'Actoras clave para la convocatoria, el tamizaje y la consejería casa a casa.',
    expectation: 'Capacitación, reconocimiento y una pequeña remuneración por su tiempo.',
    power: 'Bajo',
    position: 'A favor',
    strategy: 'Vincularlas como agentes comunitarias contratadas y darles voz y voto en el comité de seguimiento.',
  },
  {
    id: 's11',
    name: 'Intermediarios de la plaza de mercado local',
    type: 'Privado',
    role: 'Comercializan alimentos en la cabecera municipal; podrían percibir desplazamiento de ventas.',
    expectation: 'Mantener su participación en la venta de alimentos.',
    power: 'Medio',
    position: 'En contra',
    strategy: 'Involucrarlos como proveedores de las tiendas comunitarias y explicarles el beneficio de ampliar su mercado.',
  },
];

const problemTree = {
  central:
    'Altos niveles de desnutrición crónica y anemia en niños y niñas menores de cinco años de las zonas rurales de Turbo, Antioquia.',
  causes: [
    node(
      'c1',
      'Consumo insuficiente de alimentos frescos y variados en el hogar',
      'Baja disponibilidad de alimentos producidos localmente',
      'Ingresos familiares inestables y estacionales',
      'Preferencia por alimentos ultraprocesados de bajo costo',
    ),
    node(
      'c2',
      'Prácticas de alimentación y cuidado infantil inadecuadas',
      'Desconocimiento de las pautas de alimentación complementaria',
      'Introducción temprana de alimentos poco nutritivos',
      'Lactancia materna exclusiva por debajo de lo recomendado',
    ),
    node(
      'c3',
      'Débil detección temprana de la desnutrición',
      'Tamizajes nutricionales irregulares en la zona rural',
      'Dificultades de transporte para asistir a controles de crecimiento',
      'Información de salud fragmentada entre la ESE y la comunidad',
    ),
    node(
      'c4',
      'Condiciones sanitarias y ambientales del hogar precarias',
      'Agua no apta para el consumo durante buena parte del año',
      'Hacinamiento y manejo inadecuado de residuos',
    ),
  ],
  effects: [
    node(
      'e1',
      'Aumento de enfermedades infecciosas y hospitalizaciones evitables',
      'Mayor incidencia de infecciones respiratorias y enfermedad diarreica',
      'Sobrecarga de los servicios de urgencias pediátricas',
    ),
    node(
      'e2',
      'Retraso en el crecimiento físico y en el desarrollo cognitivo',
      'Menor desarrollo del lenguaje y de la motricidad',
      'Bajo desempeño escolar en los primeros años de educación',
    ),
    node(
      'e3',
      'Mayores costos para las familias y para el sistema de salud',
      'Gastos de bolsillo en atención, medicamentos y transporte',
      'Pérdida de ingresos de los cuidadores por días de cuidado',
    ),
  ],
};

const objectiveTree = {
  central:
    'Niños y niñas menores de cinco años de las zonas rurales de Turbo con estado nutricional adecuado y desarrollo integral.',
  means: [
    node(
      'm1',
      'Hogares con consumo suficiente de alimentos frescos y variados',
      'Alimentos producidos localmente disponibles de forma estable',
      'Ingresos familiares estables y diversificados',
      'Preferencia por alimentos frescos y nutritivos de la región',
    ),
    node(
      'm2',
      'Prácticas de alimentación y cuidado infantil adecuadas',
      'Cuidadores conocen las pautas de alimentación complementaria',
      'Alimentación complementaria oportuna y nutritiva',
      'Lactancia materna exclusiva hasta los seis meses',
    ),
    node(
      'm3',
      'Detección temprana de la desnutrición fortalecida',
      'Tamizajes nutricionales periódicos en la zona rural',
      'Acceso oportuno a los controles de crecimiento',
      'Información de salud integrada entre la ESE y la comunidad',
    ),
    node(
      'm4',
      'Hogares con condiciones sanitarias y ambientales adecuadas',
      'Agua apta para el consumo durante todo el año',
      'Viviendas sin hacinamiento y con manejo adecuado de residuos',
    ),
  ],
  ends: [
    node(
      'f1',
      'Disminución de las enfermedades infecciosas y de las hospitalizaciones evitables',
      'Menor incidencia de infecciones respiratorias y enfermedad diarreica',
      'Uso adecuado de los servicios de urgencias pediátricas',
    ),
    node(
      'f2',
      'Crecimiento físico y desarrollo cognitivo adecuados',
      'Desarrollo esperado del lenguaje y de la motricidad',
      'Buen desempeño escolar en los primeros años de educación',
    ),
    node(
      'f3',
      'Menores costos para las familias y para el sistema de salud',
      'Menores gastos de bolsillo en atención, medicamentos y transporte',
      'Cuidadores con menores pérdidas de ingresos por días de cuidado',
    ),
  ],
};

export const demoProject: Project = normalizeProject(
  {
    id: uuid(),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    stage: 'ready',
    brief: {
      situation:
        'En los corregimientos rurales de Turbo, Antioquia (El Tres, Nueva Colonia y Currulao), los niños y niñas menores de cinco años presentan altos niveles de desnutrición crónica y anemia. Las familias campesinas y pescadoras enfrentan ingresos inestables, baja disponibilidad de alimentos frescos y dificultades de transporte para llegar a los controles de crecimiento. La población objetivo son aproximadamente 420 familias con niños menores de cinco años y madres gestantes y lactantes.',
      currentSolutions:
        'La ESE municipal realiza controles de crecimiento y desarrollo y el programa departamental entrega paquetes alimentarios dos veces al año. La alcaldía desarrolla jornadas de desparasitación y brigadas de salud. Los resultados han sido limitados: la entrega de alimentos no cambia las prácticas de compra y preparación, la cobertura de tamizaje en zona rural es baja (cerca del 40 %) y muchos casos se detectan cuando ya hay desnutrición establecida. Las familias no participan en el diseño de las soluciones.',
    },
    meta: {
      title: 'Cosecha, cuidado y vigilancia nutricional en zonas rurales de Turbo',
      currency: 'COP',
      startDate: '2027-02-01',
      location: 'Turbo, Antioquia (corregimientos El Tres, Nueva Colonia y Currulao)',
      population: 'Familias con niños y niñas menores de 5 años y madres gestantes y lactantes',
      sector: 'Salud y seguridad alimentaria',
      organization: 'Fundación Raíces del Atrato',
    },
    build: {
      status: 'done',
      currentStage: null,
      stages: {
        stakeholders: { status: 'done' },
        trees: { status: 'done' },
        logframe: { status: 'done' },
        activities: { status: 'done' },
        budget: { status: 'done' },
        summary: { status: 'done' },
      },
    },
    alternatives,
    selectedAlternativeId: 'alt-1',
    stakeholders,
    problemTree,
    objectiveTree,
    logframe: {
      fin: {
        statement:
          'Contribuir al desarrollo integral y a la reducción de la pobreza de la población rural del Urabá antioqueño garantizando el derecho a una alimentación adecuada en la primera infancia.',
        indicators: [
          indicator(
            'ind-fin-1',
            'Prevalencia de desnutrición crónica en menores de 5 años del área de influencia',
            'Estimado 14,8 % (2026)',
            '10 % o menos a los 3 años de finalizado el proyecto',
          ),
        ],
        meansOfVerification: [
          'Informes anuales del SISVAN municipal',
          'Encuesta departamental de situación nutricional',
        ],
        assumptions: [
          'La situación económica y de seguridad alimentaria del municipio no se deteriora por factores externos',
          'El municipio mantiene la primera infancia como prioridad en su plan de desarrollo',
        ],
      },
      proposito: {
        statement:
          'Familias con niños y niñas menores de cinco años de las zonas rurales de Turbo mejoran su estado nutricional y sus prácticas de alimentación y cuidado.',
        indicators: [
          indicator(
            'ind-prop-1',
            'Prevalencia de anemia ferropénica en niños y niñas participantes',
            'Estimado 38 % (2026)',
            'Menor al 25 % al mes 12',
          ),
          indicator(
            'ind-prop-2',
            'Niños y niñas participantes con estado nutricional adecuado (peso/talla y talla/edad)',
            'Estimado 58 % (2026)',
            '72 % al mes 12',
          ),
        ],
        meansOfVerification: [
          'Tamizajes nutricionales trimestrales del proyecto',
          'Tablero de seguimiento comunitario',
        ],
        assumptions: [
          'Las familias participan de forma sostenida en las actividades del proyecto',
          'No se presentan emergencias sanitarias o climáticas mayores en el periodo',
        ],
      },
      components: [
        {
          id: 'comp-1',
          code: 'C1',
          name: 'Acceso a alimentos frescos y locales',
          statement:
            'Familias participantes acceden de forma estable a alimentos frescos producidos en huertas y comercializados en espacios comunitarios.',
          indicators: [
            indicator(
              'ind-c1-1',
              'Familias con al menos 4 grupos de alimentos frescos en la dieta diaria de los niños',
              'Estimado 22 % de las familias',
              '60 % de las familias al mes 10',
            ),
            indicator(
              'ind-c1-2',
              'Alimentos frescos comercializados al mes en las tiendas comunitarias',
              '0 kg/mes',
              '1.200 kg/mes al mes 9',
            ),
          ],
          meansOfVerification: [
            'Registros de cosecha y de la tienda comunitaria',
            'Encuesta de consumo de alimentos del hogar',
          ],
          assumptions: [
            'Hay disponibilidad de tierra y agua suficiente para las huertas',
            'Los precios locales permiten sostener la tienda comunitaria',
          ],
        },
        {
          id: 'comp-2',
          code: 'C2',
          name: 'Prácticas de cuidado y alimentación',
          statement:
            'Cuidadores aplican mejores prácticas de alimentación complementaria, lactancia materna y cuidado infantil.',
          indicators: [
            indicator(
              'ind-c2-1',
              'Cuidadores que aprueban la evaluación de prácticas de alimentación y cuidado',
              'Estimado 35 %',
              '80 % al mes 9',
            ),
            indicator(
              'ind-c2-2',
              'Hogares que practican lactancia materna exclusiva hasta los 6 meses',
              'Estimado 30 %',
              '55 % al mes 12',
            ),
          ],
          meansOfVerification: [
            'Evaluación de entrada y salida a cuidadores',
            'Registro de visitas domiciliarias',
          ],
          assumptions: [
            'Los cuidadores asisten a los encuentros programados',
            'Las familias comparten en el hogar lo aprendido en la escuela de cuidado',
          ],
        },
        {
          id: 'comp-3',
          code: 'C3',
          name: 'Vigilancia nutricional oportuna',
          statement:
            'Niños y niñas participantes son tamizados periódicamente y reciben atención oportuna según su nivel de riesgo.',
          indicators: [
            indicator(
              'ind-c3-1',
              'Niños y niñas participantes tamizados cada trimestre',
              'Estimado 40 %',
              '90 % al mes 12',
            ),
            indicator(
              'ind-c3-2',
              'Casos con riesgo nutricional remitidos y atendidos en menos de 15 días',
              'Sin registro',
              '95 % de los casos',
            ),
          ],
          meansOfVerification: [
            'Sistema comunitario de seguimiento nutricional',
            'Reportes de remisión de la ESE municipal',
          ],
          assumptions: [
            'La ESE mantiene la capacidad de atención para las remisiones',
            'Las familias acuden a las remisiones cuando se les indica',
          ],
        },
      ],
    },
    activities: [
      {
        id: 'act-1',
        componentId: 'comp-1',
        code: '1.1',
        name: 'Adecuar y sembrar 40 huertas familiares y comunitarias',
        description:
          'Preparación del suelo, entrega de kits de semillas e insumos y asistencia técnica para establecimiento de huertas con especies locales de alto valor nutricional.',
        responsible: 'Técnico agropecuario del proyecto',
        resultIndicators: ['40 huertas establecidas y en producción al mes 6'],
        assumptions: ['Las familias disponen de terreno y tiempo para el manejo de la huerta'],
        startMonth: 1,
        durationMonths: 6,
        budgetItems: [
          bi('bi-1', 'materiales', 'Kits de semillas e insumos orgánicos', 'kit', 40, 1, 180_000),
          bi('bi-2', 'talento', 'Técnico agropecuario', 'persona/mes', 1, 6, 3_200_000),
          bi('bi-3', 'equipos', 'Kit de herramientas agrícolas', 'kit', 40, 1, 150_000),
          bi('bi-4', 'servicios', 'Asistencia técnica y transporte a veredas', 'mes', 6, 1, 350_000),
        ],
      },
      {
        id: 'act-2',
        componentId: 'comp-1',
        code: '1.2',
        name: 'Montar tiendas comunitarias de intercambio de alimentos locales',
        description:
          'Dotación y puesta en marcha de tres tiendas comunitarias que compran a productores locales y venden a las familias a precio justo.',
        responsible: 'Administradores comunitarios y Asociación de Productores del Atrato',
        resultIndicators: ['3 tiendas comunitarias en operación al mes 5'],
        assumptions: ['Los productores locales garantizan oferta semanal'],
        startMonth: 3,
        durationMonths: 7,
        budgetItems: [
          bi('bi-5', 'equipos', 'Estanterías, básculas y canastillas', 'conjunto', 3, 1, 850_000),
          bi('bi-6', 'talento', 'Administrador comunitario', 'persona/mes', 2, 7, 1_350_000),
          bi('bi-7', 'materiales', 'Empaques e insumos de operación', 'mes', 1, 7, 240_000),
        ],
      },
      {
        id: 'act-3',
        componentId: 'comp-1',
        code: '1.3',
        name: 'Producir microprogramas radiales sobre alimentación local',
        description:
          'Emisión semanal de microprogramas en la emisora comunitaria con recetas, consejos de alimentación y avisos de las tiendas y la ESE.',
        responsible: 'Comunicador comunitario',
        resultIndicators: ['26 microprogramas emitidos y difundidos al mes 9'],
        assumptions: ['La emisora comunitaria mantiene su programación'],
        startMonth: 4,
        durationMonths: 6,
        budgetItems: [
          bi('bi-8', 'servicios', 'Pauta radial en emisora comunitaria', 'mes', 1, 6, 600_000),
          bi('bi-9', 'talento', 'Comunicador comunitario', 'persona/mes', 1, 6, 2_100_000),
          bi('bi-10', 'tecnologia', 'Equipo de grabación y edición de audio', 'unidad', 1, 1, 2_800_000),
        ],
      },
      {
        id: 'act-4',
        componentId: 'comp-2',
        code: '2.1',
        name: 'Desarrollar la escuela de cuidado y alimentación saludable',
        description:
          'Encuentros mensuales con cuidadores sobre alimentación complementaria, lactancia, higiene y signos de alarma, con metodología vivencial.',
        responsible: 'Nutricionista dietista del proyecto',
        resultIndicators: ['16 talleres realizados con al menos 25 cuidadores cada uno al mes 8'],
        assumptions: ['Los cuidadores pueden asistir en los horarios acordados'],
        startMonth: 3,
        durationMonths: 6,
        budgetItems: [
          bi('bi-11', 'talento', 'Nutricionista dietista', 'persona/mes', 1, 6, 5_800_000),
          bi('bi-12', 'servicios', 'Logística y refrigerios de talleres', 'taller', 16, 1, 650_000),
          bi('bi-13', 'materiales', 'Recetarios y material educativo', 'kit', 400, 1, 12_000),
        ],
      },
      {
        id: 'act-5',
        componentId: 'comp-2',
        code: '2.2',
        name: 'Formar agentes comunitarias en consejería alimentaria',
        description:
          'Proceso formativo de 40 horas para 24 agentes comunitarias en consejería en alimentación y cuidado materno-infantil.',
        responsible: 'Formador comunitario y nutricionista del proyecto',
        resultIndicators: ['24 agentes comunitarias certificadas al mes 5'],
        assumptions: ['Las agentes disponen de tiempo para la formación'],
        startMonth: 2,
        durationMonths: 4,
        budgetItems: [
          bi('bi-14', 'talento', 'Formador comunitario', 'persona/mes', 1, 4, 4_200_000),
          bi('bi-15', 'materiales', 'Módulos formativos impresos', 'kit', 24, 1, 35_000),
          bi('bi-16', 'servicios', 'Logística de encuentros formativos', 'taller', 8, 1, 400_000),
        ],
      },
      {
        id: 'act-6',
        componentId: 'comp-2',
        code: '2.3',
        name: 'Realizar visitas domiciliarias de acompañamiento nutricional',
        description:
          'Visitas mensuales de las agentes comunitarias a las familias con niños menores de cinco años para reforzar prácticas de alimentación y cuidado.',
        responsible: 'Agentes comunitarias de salud',
        resultIndicators: ['80 % de las familias visitadas al menos una vez al mes al mes 12'],
        assumptions: ['Las familias aceptan y reciben la visita domiciliaria'],
        startMonth: 5,
        durationMonths: 8,
        budgetItems: [
          bi('bi-17', 'talento', 'Agentes comunitarias de salud', 'persona/mes', 8, 8, 1_150_000),
          bi('bi-18', 'servicios', 'Transporte rural a veredas', 'mes', 1, 8, 400_000),
          bi('bi-19', 'materiales', 'Material de consejería y demostración', 'kit', 60, 1, 22_000),
        ],
      },
      {
        id: 'act-7',
        componentId: 'comp-3',
        code: '3.1',
        name: 'Implementar la vigilancia nutricional trimestral y la ruta de remisión',
        description:
          'Tamizaje antropométrico y de hemoglobina cada tres meses, con registro en tablero comunitario y remisión a la ESE según nivel de riesgo.',
        responsible: 'Enfermera profesional y ESE Francisco Valderrama',
        resultIndicators: ['90 % de los niños tamizados cada trimestre al mes 12'],
        assumptions: ['La ESE garantiza cupos para las remisiones'],
        startMonth: 2,
        durationMonths: 11,
        budgetItems: [
          bi('bi-20', 'talento', 'Enfermera profesional', 'persona/mes', 1, 11, 4_500_000),
          bi('bi-21', 'materiales', 'Kits antropométricos y tiras reactivas', 'kit', 12, 1, 85_000),
          bi('bi-22', 'servicios', 'Jornadas de tamizaje en veredas', 'jornada', 12, 1, 280_000),
        ],
      },
      {
        id: 'act-8',
        componentId: 'comp-3',
        code: '3.2',
        name: 'Dotar de tablets y conectividad a los equipos de tamizaje',
        description:
          'Compra de tablets con plan de datos para que las agentes registren los tamizajes en el tablero comunitario desde las veredas.',
        responsible: 'Coordinador del proyecto',
        resultIndicators: ['6 equipos de tamizaje con registro digital en línea al mes 3'],
        assumptions: ['Hay cobertura celular suficiente en las veredas priorizadas'],
        startMonth: 2,
        durationMonths: 11,
        budgetItems: [
          bi('bi-23', 'tecnologia', 'Tabletas con plan de datos', 'unidad', 6, 11, 95_000),
          bi('bi-24', 'equipos', 'Maletines de transporte de equipos', 'unidad', 6, 1, 180_000),
        ],
      },
      {
        id: 'act-9',
        componentId: 'comp-3',
        code: '3.3',
        name: 'Operar el tablero comunitario de seguimiento nutricional',
        description:
          'Configuración y operación de una plataforma sencilla de seguimiento con alertas de riesgo, reportes trimestrales y asistencia técnica.',
        responsible: 'Analista de datos y coordinador del proyecto',
        resultIndicators: ['4 informes trimestrales de seguimiento publicados al mes 12'],
        assumptions: ['Las IPS y la ESE comparten la información básica de los casos'],
        startMonth: 2,
        durationMonths: 10,
        budgetItems: [
          bi('bi-25', 'tecnologia', 'Licencia de plataforma de seguimiento', 'mes', 1, 10, 480_000),
          bi('bi-26', 'talento', 'Analista de datos junior', 'persona/mes', 1, 10, 3_900_000),
          bi('bi-27', 'servicios', 'Soporte técnico y capacitación en la plataforma', 'mes', 1, 6, 300_000),
        ],
      },
    ],
    budgetSettings: { contingencyPct: 5 },
    summary: {
      problemStatement:
        'En los corregimientos rurales de Turbo, Antioquia, los niños y niñas menores de cinco años presentan altos niveles de desnutrición crónica y anemia. Las familias campesinas y pescadoras tienen ingresos inestables, poco acceso a alimentos frescos y dificultades para asistir a los controles de crecimiento, y los casos suelen detectarse tarde.',
      justification:
        'Las respuestas actuales —entrega esporádica de paquetes alimentarios y brigadas de salud— no modifican las causas estructurales: la disponibilidad de alimentos, las prácticas de cuidado ni la detección temprana. La alternativa elegida integra producción local, educación de cuidadores y vigilancia comunitaria en un solo circuito, aprovechando las huertas, la emisora y las agentes comunitarias ya presentes en el territorio. Es una intervención factible, de costo medio y con resultados observables desde el sexto mes.',
      generalObjective:
        'Mejorar el estado nutricional y las prácticas de alimentación y cuidado de los niños y niñas menores de cinco años de las zonas rurales de Turbo mediante la producción local de alimentos, la educación de cuidadores y la vigilancia nutricional comunitaria.',
      expectedResults: [
        'Familias participantes acceden de forma estable a alimentos frescos producidos en su territorio y comercializados en tiendas comunitarias.',
        'Cuidadores aplican mejores prácticas de alimentación complementaria, lactancia materna y cuidado infantil.',
        'Niños y niñas son tamizados trimestralmente y los casos de riesgo se remiten y atienden en menos de 15 días.',
        'La comunidad cuenta con capacidades instaladas (agentes comunitarias, comité y tablero de seguimiento) para sostener la vigilancia después del proyecto.',
      ],
      sustainability:
        'Las huertas, las tiendas comunitarias y el tablero de seguimiento quedan bajo la administración de la Junta de Acción Comunal y de la Asociación de Productores, con acompañamiento de la ESE municipal. Las agentes comunitarias se articulan a la red de salud pública y los costos recurrentes de conectividad y licencias se incorporan al plan de acción de la Secretaría de Salud.',
      risks: [
        'Variabilidad climática que afecte las cosechas: se diversifican especies y se instalan sistemas de riego básicos.',
        'Rotación de las agentes comunitarias: se forma un grupo de reemplazo y se reconocen incentivos no monetarios.',
        'Baja adherencia a los controles: se coordinan rutas de transporte comunitario y recordatorios por mensajería.',
        'Retrasos en la firma de acuerdos con la ESE: se gestionan desde el primer mes con actas de compromiso.',
      ],
    },
  },
  '',
);

/** Devuelve una copia nueva del proyecto de ejemplo con id propio. */
export function createDemoProject(): Project {
  const now = new Date().toISOString();
  const copy: Project = JSON.parse(JSON.stringify(demoProject)) as Project;
  return { ...copy, id: uuid(), createdAt: now, updatedAt: now };
}
