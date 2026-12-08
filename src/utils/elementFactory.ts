import {
  ContainerStyle,
  DiagramElement,
  ERColumn,
  RichParagraph,
  ShapeKind,
  TextStyle,
} from '../types/diagram';

let idCounter = 1;

export function generateId(prefix = 'el'): string {
  idCounter += 1;
  return `${prefix}_${Date.now().toString(36)}_${idCounter.toString(36)}_${Math.random()
    .toString(36)
    .slice(2, 6)}`;
}

export function createDefaultContainerStyle(overrides: Partial<ContainerStyle> = {}): ContainerStyle {
  return {
    fillColor: '#FFFFFF',
    fillStyle: 'solid',
    strokeColor: '#334155',
    strokeWidth: 2,
    strokeDash: 'solid',
    cornerRadius: 10,
    shadow: false,
    opacity: 1,
    renderMode: 'inherit',
    headerAccent: false,
    ...overrides,
  };
}

export function createDefaultTextStyle(overrides: Partial<TextStyle> = {}): TextStyle {
  return {
    fontFamily: 'sans',
    fontSize: 14,
    textColor: '#0F172A',
    highlightColor: 'transparent',
    bold: false,
    italic: false,
    underline: false,
    strikethrough: false,
    align: 'center',
    verticalAlign: 'middle',
    autoGrow: true,
    ...overrides,
  };
}

export function cloneElement(el: DiagramElement, offsetX = 0, offsetY = 0): DiagramElement {
  return {
    ...el,
    id: generateId('el'),
    x: el.x + offsetX,
    y: el.y + offsetY,
    seed: Math.floor(Math.random() * 100000),
    containerStyle: { ...el.containerStyle },
    textStyle: { ...el.textStyle },
    paragraphs: el.paragraphs.map((p) => ({
      listType: p.listType,
      spans: p.spans.map((s) => ({ ...s })),
    })),
    points: el.points ? el.points.map((pt) => ({ ...pt })) : undefined,
    columns: el.columns ? el.columns.map((c) => ({ ...c, id: generateId('col') })) : undefined,
    startBinding: el.startBinding ? { ...el.startBinding } : null,
    endBinding: el.endBinding ? { ...el.endBinding } : null,
  };
}

export function cloneElements(
  elements: DiagramElement[],
  offsetX = 0,
  offsetY = 0
): DiagramElement[] {
  const copies = elements.map((el) => cloneElement(el, offsetX, offsetY));
  const idMap = new Map(elements.map((el, index) => [el.id, copies[index].id]));
  const selectedIds = new Set(idMap.keys());

  return elements.map((el, index) => {
    const copy = copies[index];
    copy.groupId = undefined;

    if (el.kind === 'connector') {
      copy.points = el.points?.map((point) => ({
        ...point,
        x: point.x + offsetX,
        y: point.y + offsetY,
      }));
      copy.startBinding =
        el.startBinding && selectedIds.has(el.startBinding.elementId)
          ? { ...el.startBinding, elementId: idMap.get(el.startBinding.elementId)! }
          : null;
      copy.endBinding =
        el.endBinding && selectedIds.has(el.endBinding.elementId)
          ? { ...el.endBinding, elementId: idMap.get(el.endBinding.elementId)! }
          : null;
    }

    return copy;
  });
}

export function getDefaultLabelForKind(kind: ShapeKind): string {
  switch (kind) {
    case 'frame':
      return 'Section Frame';
    case 'sticky':
      return 'Sticky Note';
    case 'text':
      return 'Text Annotation';
    case 'diamond':
      return 'Decision?';
    case 'terminator':
      return 'Start / End';
    case 'database':
      return 'PostgreSQL';
    case 'document':
      return 'Specification';
    case 'parallelogram':
      return 'Input / Output';
    case 'hexagon':
      return 'Preparation';
    case 'subprocess':
      return 'Subprocess';
    case 'server':
      return 'App Server';
    case 'cloud':
      return 'Cloud Region';
    case 'load_balancer':
      return 'Load Balancer';
    case 'api_gateway':
      return 'API Gateway';
    case 'message_queue':
      return 'Event Queue';
    case 'cache':
      return 'Redis Cache';
    case 'microservice':
      return 'Core Service';
    case 'browser':
      return 'Web Client';
    case 'mobile':
      return 'Mobile App';
    case 'actor':
      return 'User';
    case 'mindmap_node':
      return 'Core Idea';
    case 'er_table':
      return 'users';
    default:
      return '';
  }
}

export function createShapeElement(
  kind: ShapeKind,
  x: number,
  y: number,
  options: {
    width?: number;
    height?: number;
    label?: string;
    paragraphs?: RichParagraph[];
    containerStyle?: Partial<ContainerStyle>;
    textStyle?: Partial<TextStyle>;
    name?: string;
    tableTitle?: string;
    columns?: ERColumn[];
  } = {}
): DiagramElement {
  const defaultSizes: Partial<Record<ShapeKind, { w: number; h: number }>> = {
    rectangle: { w: 170, h: 84 },
    diamond: { w: 148, h: 108 },
    ellipse: { w: 140, h: 90 },
    frame: { w: 480, h: 320 },
    sticky: { w: 200, h: 170 },
    text: { w: 180, h: 44 },
    terminator: { w: 170, h: 64 },
    database: { w: 140, h: 108 },
    document: { w: 164, h: 96 },
    parallelogram: { w: 176, h: 82 },
    hexagon: { w: 164, h: 92 },
    subprocess: { w: 180, h: 84 },
    server: { w: 168, h: 96 },
    cloud: { w: 188, h: 112 },
    load_balancer: { w: 176, h: 90 },
    api_gateway: { w: 176, h: 90 },
    message_queue: { w: 184, h: 84 },
    cache: { w: 156, h: 88 },
    microservice: { w: 176, h: 90 },
    browser: { w: 220, h: 148 },
    mobile: { w: 120, h: 196 },
    actor: { w: 100, h: 120 },
    er_table: { w: 230, h: 128 },
    mindmap_node: { w: 166, h: 62 },
  };

  const size = defaultSizes[kind] || { w: 160, h: 80 };
  const width = options.width ?? size.w;
  const height = options.height ?? size.h;

  const stylePreset: Partial<ContainerStyle> = {};
  const textPreset: Partial<TextStyle> = {};

  if (kind === 'frame') {
    stylePreset.fillColor = '#F1F5F9';
    stylePreset.fillStyle = 'tinted';
    stylePreset.strokeColor = '#94A3B8';
    stylePreset.strokeWidth = 1.5;
    stylePreset.strokeDash = 'dashed';
    stylePreset.cornerRadius = 14;
    textPreset.align = 'left';
    textPreset.verticalAlign = 'top';
    textPreset.bold = true;
    textPreset.fontSize = 13;
  } else if (kind === 'sticky') {
    stylePreset.fillColor = '#FEF3C7';
    stylePreset.strokeColor = '#D97706';
    stylePreset.strokeWidth = 1.5;
    stylePreset.cornerRadius = 4;
    stylePreset.shadow = true;
    textPreset.align = 'left';
    textPreset.verticalAlign = 'top';
    textPreset.textColor = '#78350F';
  } else if (kind === 'text') {
    stylePreset.fillColor = 'transparent';
    stylePreset.fillStyle = 'none';
    stylePreset.strokeColor = 'transparent';
    stylePreset.strokeWidth = 0;
    textPreset.align = 'left';
    textPreset.fontSize = 16;
  } else if (kind === 'api_gateway' || kind === 'load_balancer') {
    stylePreset.fillColor = '#CCFBF1';
    stylePreset.strokeColor = '#0F766E';
    textPreset.textColor = '#134E4A';
    textPreset.bold = true;
  } else if (kind === 'database' || kind === 'cache') {
    stylePreset.fillColor = '#DBEAFE';
    stylePreset.strokeColor = '#1D4ED8';
    textPreset.textColor = '#1E3A8A';
  } else if (kind === 'message_queue') {
    stylePreset.fillColor = '#FFEDD5';
    stylePreset.strokeColor = '#D97706';
    textPreset.textColor = '#7C2D12';
  } else if (kind === 'mindmap_node') {
    stylePreset.fillColor = '#CCFBF1';
    stylePreset.strokeColor = '#0F766E';
    stylePreset.cornerRadius = 999;
    textPreset.bold = true;
    textPreset.textColor = '#134E4A';
  } else if (kind === 'er_table') {
    stylePreset.fillColor = '#FFFFFF';
    stylePreset.strokeColor = '#0F766E';
    stylePreset.headerAccent = true;
    stylePreset.shadow = true;
  }

  const label = options.label !== undefined ? options.label : getDefaultLabelForKind(kind);
  const paragraphs: RichParagraph[] = options.paragraphs
    ? options.paragraphs
    : label
      ? [{ listType: 'none', spans: [{ text: label, bold: textPreset.bold }] }]
      : [{ listType: 'none', spans: [{ text: '' }] }];

  const defaultCols: ERColumn[] | undefined =
    kind === 'er_table'
      ? options.columns || [
          { id: generateId('col'), name: 'id', type: 'uuid', key: 'PK' },
          { id: generateId('col'), name: 'email', type: 'varchar', key: '' },
          { id: generateId('col'), name: 'org_id', type: 'uuid', key: 'FK' },
        ]
      : undefined;

  return {
    id: generateId('el'),
    kind,
    name: options.name || label || kind.replace('_', ' '),
    x,
    y,
    width,
    height,
    rotation: 0,
    seed: Math.floor(Math.random() * 100000),
    locked: false,
    hidden: false,
    containerStyle: createDefaultContainerStyle({ ...stylePreset, ...options.containerStyle }),
    textStyle: createDefaultTextStyle({ ...textPreset, ...options.textStyle }),
    paragraphs,
    tableTitle: kind === 'er_table' ? options.tableTitle || label || 'table_name' : undefined,
    columns: defaultCols,
  };
}
