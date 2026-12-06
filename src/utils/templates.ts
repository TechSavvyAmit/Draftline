import { ConnectorBinding, DiagramElement, ShapeKind } from '../types/diagram';
import { createDefaultContainerStyle, createDefaultTextStyle, createShapeElement, generateId } from './elementFactory';
import { getAnchorPoint } from './geometry';

export interface ShapeCatalogItem {
  kind: ShapeKind;
  label: string;
  category: 'Flowchart' | 'System Architecture' | 'Structured Cards';
  description: string;
}

export const SHAPE_CATALOG: ShapeCatalogItem[] = [
  // Flowchart
  { kind: 'rectangle', label: 'Process', category: 'Flowchart', description: 'Standard processing step' },
  { kind: 'diamond', label: 'Decision', category: 'Flowchart', description: 'Conditional branch node' },
  { kind: 'terminator', label: 'Terminator', category: 'Flowchart', description: 'Start or end pill' },
  { kind: 'database', label: 'Database', category: 'Flowchart', description: 'Persistent cylinder store' },
  { kind: 'document', label: 'Document', category: 'Flowchart', description: 'Report or spec artifact' },
  { kind: 'parallelogram', label: 'Input / Output', category: 'Flowchart', description: 'Data I/O operation' },
  { kind: 'hexagon', label: 'Hexagon', category: 'Flowchart', description: 'Preparation or config step' },
  { kind: 'subprocess', label: 'Subprocess', category: 'Flowchart', description: 'Predefined sub-routine' },
  // System Architecture
  { kind: 'server', label: 'Server', category: 'System Architecture', description: 'Compute host or rack node' },
  { kind: 'cloud', label: 'Cloud', category: 'System Architecture', description: 'Cloud VPC or region' },
  { kind: 'load_balancer', label: 'Load Balancer', category: 'System Architecture', description: 'Traffic distributor' },
  { kind: 'api_gateway', label: 'API Gateway', category: 'System Architecture', description: 'Edge routing & auth' },
  { kind: 'message_queue', label: 'Message Queue', category: 'System Architecture', description: 'Async broker / stream' },
  { kind: 'cache', label: 'Cache', category: 'System Architecture', description: 'In-memory Redis store' },
  { kind: 'microservice', label: 'Microservice', category: 'System Architecture', description: 'Bounded domain service' },
  { kind: 'browser', label: 'Browser Window', category: 'System Architecture', description: 'Web frontend client' },
  { kind: 'mobile', label: 'Mobile Frame', category: 'System Architecture', description: 'iOS / Android client' },
  { kind: 'actor', label: 'User / Actor', category: 'System Architecture', description: 'Human or external actor' },
  // Structured Cards
  { kind: 'er_table', label: 'ER Schema Table', category: 'Structured Cards', description: 'Editable table with PK/FK' },
  { kind: 'mindmap_node', label: 'Mind-Map Node', category: 'Structured Cards', description: 'Branching idea capsule' },
];

function connect(
  from: DiagramElement,
  fromSide: 'top' | 'right' | 'bottom' | 'left',
  to: DiagramElement,
  toSide: 'top' | 'right' | 'bottom' | 'left',
  label: string,
  options: {
    routing?: 'straight' | 'curved' | 'orthogonal';
    strokeColor?: string;
    dashed?: boolean;
    animateFlow?: boolean;
  } = {}
): DiagramElement {
  const p1 = getAnchorPoint(from, fromSide);
  const p2 = getAnchorPoint(to, toSide);
  const startBinding: ConnectorBinding = { elementId: from.id, side: fromSide };
  const endBinding: ConnectorBinding = { elementId: to.id, side: toSide };
  return {
    id: generateId('conn'),
    kind: 'connector',
    name: label || 'Connector',
    x: Math.min(p1.x, p2.x),
    y: Math.min(p1.y, p2.y),
    width: Math.max(10, Math.abs(p2.x - p1.x)),
    height: Math.max(10, Math.abs(p2.y - p1.y)),
    rotation: 0,
    seed: Math.floor(Math.random() * 100000),
    locked: false,
    hidden: false,
    containerStyle: createDefaultContainerStyle({
      fillColor: 'transparent',
      fillStyle: 'none',
      strokeColor: options.strokeColor || '#0F766E',
      strokeWidth: 2,
      strokeDash: options.dashed ? 'dashed' : 'solid',
    }),
    textStyle: createDefaultTextStyle({ fontSize: 11, bold: true }),
    paragraphs: label
      ? [{ listType: 'none', spans: [{ text: label, bold: true }] }]
      : [{ listType: 'none', spans: [{ text: '' }] }],
    points: [p1, p2],
    routing: options.routing || 'curved',
    startArrow: 'none',
    endArrow: 'arrow',
    startBinding,
    endBinding,
    animateFlow: !!options.animateFlow,
  };
}

export function createStarterSystemArchitecture(): DiagramElement[] {
  const edgeFrame = createShapeElement('frame', 60, 70, {
    width: 960,
    height: 490,
    label: '01. Production Edge & Core Services',
    containerStyle: {
      fillColor: '#F1F5F9',
      fillStyle: 'tinted',
      strokeColor: '#94A3B8',
      strokeDash: 'dashed',
    },
  });

  const browser = createShapeElement('browser', 100, 175, {
    width: 185,
    height: 124,
    paragraphs: [
      { listType: 'none', spans: [{ text: 'Web Client', bold: true }] },
      { listType: 'none', spans: [{ text: 'React SPA · HTTPS', color: '#475569' }] },
    ],
    containerStyle: { fillColor: '#FFFFFF', strokeColor: '#334155', shadow: true },
  });

  const gateway = createShapeElement('api_gateway', 350, 192, {
    width: 175,
    height: 90,
    paragraphs: [
      { listType: 'none', spans: [{ text: 'API Gateway', bold: true, color: '#134E4A' }] },
      { listType: 'none', spans: [{ text: 'Rate Limit · JWT', color: '#0F766E' }] },
    ],
    containerStyle: { fillColor: '#CCFBF1', strokeColor: '#0F766E', shadow: true },
  });

  const coreApi = createShapeElement('microservice', 595, 118, {
    width: 180,
    height: 88,
    paragraphs: [
      { listType: 'none', spans: [{ text: 'Core Order API', bold: true }] },
      { listType: 'none', spans: [{ text: 'REST / gRPC Cluster', color: '#475569' }] },
    ],
    containerStyle: { fillColor: '#FFFFFF', strokeColor: '#0F766E', shadow: true },
  });

  const queue = createShapeElement('message_queue', 595, 320, {
    width: 180,
    height: 82,
    paragraphs: [
      { listType: 'none', spans: [{ text: 'Event Broker', bold: true, color: '#78350F' }] },
      { listType: 'none', spans: [{ text: 'Async Job Stream', color: '#B45309' }] },
    ],
    containerStyle: { fillColor: '#FEF3C7', strokeColor: '#D97706', shadow: true },
  });

  const db = createShapeElement('database', 865, 106, {
    width: 136,
    height: 112,
    paragraphs: [
      { listType: 'none', spans: [{ text: 'PostgreSQL', bold: true, color: '#1E3A8A' }] },
      { listType: 'none', spans: [{ text: 'Primary DB', color: '#1D4ED8' }] },
    ],
    containerStyle: { fillColor: '#DBEAFE', strokeColor: '#1D4ED8', shadow: true },
  });

  const cache = createShapeElement('cache', 860, 315, {
    width: 148,
    height: 84,
    paragraphs: [
      { listType: 'none', spans: [{ text: 'Redis Cache', bold: true, color: '#1E3A8A' }] },
      { listType: 'none', spans: [{ text: 'Session & Hot Keys', color: '#0284C7' }] },
    ],
    containerStyle: { fillColor: '#E0F2FE', strokeColor: '#0284C7', shadow: true },
  });

  const note = createShapeElement('sticky', 100, 360, {
    width: 225,
    height: 155,
    paragraphs: [
      { listType: 'none', spans: [{ text: 'Architecture Notes', bold: true, color: '#78350F' }] },
      { listType: 'bullet', spans: [{ text: 'Double-click any shape to edit rich text' }] },
      { listType: 'bullet', spans: [{ text: 'Drag shapes to test magnetic routing' }] },
    ],
  });

  const erUsers = createShapeElement('er_table', 355, 355, {
    width: 205,
    height: 150,
    tableTitle: 'orders',
    columns: [
      { id: generateId('c'), name: 'id', type: 'uuid', key: 'PK' },
      { id: generateId('c'), name: 'user_id', type: 'uuid', key: 'FK' },
      { id: generateId('c'), name: 'status', type: 'enum', key: '' },
      { id: generateId('c'), name: 'total_cents', type: 'int4', key: '' },
    ],
  });

  return [
    edgeFrame,
    browser,
    gateway,
    coreApi,
    queue,
    db,
    cache,
    note,
    erUsers,
    connect(browser, 'right', gateway, 'left', 'HTTPS / TLS', { animateFlow: true }),
    connect(gateway, 'right', coreApi, 'left', 'gRPC'),
    connect(gateway, 'right', queue, 'left', 'Publish', { strokeColor: '#D97706', dashed: true }),
    connect(coreApi, 'right', db, 'left', 'SQL', { strokeColor: '#1D4ED8' }),
    connect(coreApi, 'right', cache, 'top', 'Lookup', { strokeColor: '#0284C7', dashed: true }),
  ];
}

export interface TemplateDefinition {
  id: string;
  title: string;
  subtitle: string;
  category: string;
  build: () => DiagramElement[];
}

export const STUDIO_TEMPLATES: TemplateDefinition[] = [
  {
    id: 'system-architecture',
    title: 'System Architecture',
    subtitle: 'Web client, API gateway, microservice, event broker, PostgreSQL, and Redis cache',
    category: 'Infrastructure',
    build: createStarterSystemArchitecture,
  },
  {
    id: 'decision-flowchart',
    title: 'Decision Flowchart',
    subtitle: 'Auth request validation pipeline with branching decisions and error paths',
    category: 'Process',
    build: () => {
      const frame = createShapeElement('frame', 80, 60, {
        width: 780,
        height: 480,
        label: 'Request Authentication Flow',
      });
      const start = createShapeElement('terminator', 120, 160, { label: 'Incoming Request' });
      const verify = createShapeElement('diamond', 350, 140, {
        label: 'Valid Token?',
        containerStyle: { fillColor: '#FEF3C7', strokeColor: '#D97706' },
        textStyle: { textColor: '#78350F', bold: true },
      });
      const process = createShapeElement('rectangle', 580, 150, {
        label: 'Execute Handler',
        containerStyle: { fillColor: '#CCFBF1', strokeColor: '#0F766E' },
        textStyle: { textColor: '#134E4A', bold: true },
      });
      const reject = createShapeElement('terminator', 339, 345, {
        label: '401 Unauthorized',
        containerStyle: { fillColor: '#FFE4E6', strokeColor: '#E11D48' },
        textStyle: { textColor: '#881337', bold: true },
      });
      const audit = createShapeElement('database', 600, 330, { label: 'Audit Log' });

      return [
        frame,
        start,
        verify,
        process,
        reject,
        audit,
        connect(start, 'right', verify, 'left', 'Bearer JWT', { animateFlow: true }),
        connect(verify, 'right', process, 'left', 'Yes'),
        connect(verify, 'bottom', reject, 'top', 'No', { strokeColor: '#E11D48' }),
        connect(process, 'bottom', audit, 'top', 'Record Event', { dashed: true }),
      ];
    },
  },
  {
    id: 'sequence-diagram',
    title: 'Sequence Diagram',
    subtitle: 'Client, Gateway, Auth Service, and Database request/response timeline',
    category: 'Protocol',
    build: () => {
      const frame = createShapeElement('frame', 60, 50, {
        width: 860,
        height: 480,
        label: 'OAuth Token Exchange Sequence',
      });
      const actor = createShapeElement('rectangle', 100, 100, { width: 150, height: 54, label: 'Client App', containerStyle: { fillColor: '#F1F5F9', strokeColor: '#334155' }, textStyle: { bold: true } });
      const gw = createShapeElement('rectangle', 340, 100, { width: 150, height: 54, label: 'Edge Gateway', containerStyle: { fillColor: '#CCFBF1', strokeColor: '#0F766E' }, textStyle: { bold: true, textColor: '#134E4A' } });
      const auth = createShapeElement('rectangle', 580, 100, { width: 150, height: 54, label: 'Auth Service', containerStyle: { fillColor: '#DBEAFE', strokeColor: '#1D4ED8' }, textStyle: { bold: true, textColor: '#1E3A8A' } });

      const s1a = createShapeElement('rectangle', 165, 200, { width: 20, height: 220, label: '', containerStyle: { fillColor: '#E2E8F0', strokeColor: '#64748B', cornerRadius: 4 } });
      const s2a = createShapeElement('rectangle', 405, 200, { width: 20, height: 220, label: '', containerStyle: { fillColor: '#CCFBF1', strokeColor: '#0F766E', cornerRadius: 4 } });
      const s3a = createShapeElement('rectangle', 645, 200, { width: 20, height: 220, label: '', containerStyle: { fillColor: '#DBEAFE', strokeColor: '#1D4ED8', cornerRadius: 4 } });

      return [
        frame,
        actor,
        gw,
        auth,
        s1a,
        s2a,
        s3a,
        connect(actor, 'bottom', s1a, 'top', '', { routing: 'straight', strokeColor: '#94A3B8', dashed: true }),
        connect(gw, 'bottom', s2a, 'top', '', { routing: 'straight', strokeColor: '#94A3B8', dashed: true }),
        connect(auth, 'bottom', s3a, 'top', '', { routing: 'straight', strokeColor: '#94A3B8', dashed: true }),
        connect(s1a, 'right', s2a, 'left', '1. POST /oauth/token', { routing: 'straight' }),
        connect(s2a, 'right', s3a, 'left', '2. Verify Code', { routing: 'straight', strokeColor: '#1D4ED8' }),
        connect(s3a, 'left', s2a, 'right', '3. Signed JWT', { routing: 'straight', dashed: true, strokeColor: '#059669' }),
      ];
    },
  },
  {
    id: 'mind-map',
    title: 'Mind Map',
    subtitle: 'Radial ideation layout with central thesis and themed capability branches',
    category: 'Ideation',
    build: () => {
      const center = createShapeElement('mindmap_node', 380, 230, {
        width: 210,
        height: 76,
        label: 'Q3 Product Roadmap',
        containerStyle: { fillColor: '#0F766E', strokeColor: '#134E4A', shadow: true },
        textStyle: { textColor: '#FFFFFF', bold: true, fontSize: 16 },
      });
      const b1 = createShapeElement('mindmap_node', 100, 110, {
        width: 175,
        height: 58,
        label: 'Canvas Performance',
        containerStyle: { fillColor: '#CCFBF1', strokeColor: '#0F766E' },
      });
      const b2 = createShapeElement('mindmap_node', 100, 350, {
        width: 175,
        height: 58,
        label: 'Connector Routing',
        containerStyle: { fillColor: '#DBEAFE', strokeColor: '#1D4ED8' },
        textStyle: { textColor: '#1E3A8A', bold: true },
      });
      const b3 = createShapeElement('mindmap_node', 690, 110, {
        width: 175,
        height: 58,
        label: 'Schema Cards',
        containerStyle: { fillColor: '#FEF3C7', strokeColor: '#D97706' },
        textStyle: { textColor: '#78350F', bold: true },
      });
      const b4 = createShapeElement('mindmap_node', 690, 350, {
        width: 175,
        height: 58,
        label: 'Slide Exports',
        containerStyle: { fillColor: '#FFE4E6', strokeColor: '#E11D48' },
        textStyle: { textColor: '#881337', bold: true },
      });

      return [
        center,
        b1,
        b2,
        b3,
        b4,
        connect(center, 'left', b1, 'right', '', { strokeColor: '#0F766E' }),
        connect(center, 'left', b2, 'right', '', { strokeColor: '#1D4ED8' }),
        connect(center, 'right', b3, 'left', '', { strokeColor: '#D97706' }),
        connect(center, 'right', b4, 'left', '', { strokeColor: '#E11D48' }),
      ];
    },
  },
  {
    id: 'kanban-board',
    title: 'Kanban / Sprint Board',
    subtitle: 'Three-column sprint workflow with Backlog, In Progress, and Shipped frames',
    category: 'Planning',
    build: () => {
      const col1 = createShapeElement('frame', 60, 70, { width: 270, height: 420, label: 'Backlog' });
      const col2 = createShapeElement('frame', 360, 70, { width: 270, height: 420, label: 'In Progress' });
      const col3 = createShapeElement('frame', 660, 70, { width: 270, height: 420, label: 'Shipped' });

      const c1 = createShapeElement('sticky', 85, 110, {
        width: 220,
        height: 115,
        label: 'Add Mermaid LR layout support',
        containerStyle: { fillColor: '#FEF3C7', strokeColor: '#D97706' },
      });
      const c2 = createShapeElement('sticky', 85, 250, {
        width: 220,
        height: 115,
        label: 'Design ER table FK badges',
        containerStyle: { fillColor: '#F1F5F9', strokeColor: '#475569' },
        textStyle: { textColor: '#0F172A' },
      });
      const c3 = createShapeElement('sticky', 385, 110, {
        width: 220,
        height: 115,
        label: 'Magnetic orthogonal routing',
        containerStyle: { fillColor: '#DBEAFE', strokeColor: '#1D4ED8' },
        textStyle: { textColor: '#1E3A8A' },
      });
      const c4 = createShapeElement('sticky', 685, 110, {
        width: 220,
        height: 115,
        label: 'Bounded viewport + Minimap',
        containerStyle: { fillColor: '#DCFCE7', strokeColor: '#15803D' },
        textStyle: { textColor: '#14532D' },
      });

      return [col1, col2, col3, c1, c2, c3, c4];
    },
  },
];
