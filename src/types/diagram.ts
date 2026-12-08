export type ToolType =
  | 'select'
  | 'hand'
  | 'rectangle'
  | 'diamond'
  | 'ellipse'
  | 'arrow'
  | 'line'
  | 'pen'
  | 'text'
  | 'frame'
  | 'sticky'
  | 'eraser';

export type ShapeKind =
  | 'rectangle'
  | 'diamond'
  | 'ellipse'
  | 'frame'
  | 'sticky'
  | 'text'
  | 'image'
  | 'pen'
  | 'connector'
  // Extended Flowchart shapes
  | 'terminator'
  | 'database'
  | 'document'
  | 'parallelogram'
  | 'hexagon'
  | 'subprocess'
  // System Architecture shapes
  | 'server'
  | 'cloud'
  | 'load_balancer'
  | 'api_gateway'
  | 'message_queue'
  | 'cache'
  | 'microservice'
  | 'browser'
  | 'mobile'
  | 'actor'
  // Structured Cards
  | 'er_table'
  | 'mindmap_node';

export type RenderMode = 'vector' | 'sketchy';
export type ElementRenderMode = 'inherit' | 'vector' | 'sketchy';
export type FillStyle = 'solid' | 'tinted' | 'hachure' | 'none';
export type StrokeDash = 'solid' | 'dashed' | 'dotted';
export type ConnectorRouting = 'straight' | 'curved' | 'orthogonal';
export type ArrowheadType = 'none' | 'arrow' | 'triangle' | 'dot' | 'diamond';
export type AnchorSide = 'top' | 'right' | 'bottom' | 'left' | 'center';
export type FontFamilyChoice = 'sans' | 'mono' | 'hand';
export type TextAlign = 'left' | 'center' | 'right';
export type VerticalAlign = 'top' | 'middle' | 'bottom';
export type ListType = 'none' | 'bullet' | 'number';

export interface RichSpan {
  text: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strikethrough?: boolean;
  code?: boolean;
  color?: string;
  highlight?: string;
}

export interface RichParagraph {
  listType?: ListType;
  spans: RichSpan[];
}

export interface ERColumn {
  id: string;
  name: string;
  type: string;
  key?: 'PK' | 'FK' | '';
  constraint?: string;
}

export type EREditTarget =
  | { kind: 'header' }
  | { kind: 'row'; rowIndex: number; cell: 'key' | 'name' | 'type' | 'constraint' };

export interface ContainerStyle {
  fillColor: string;
  fillStyle: FillStyle;
  strokeColor: string;
  strokeWidth: number;
  strokeDash: StrokeDash;
  cornerRadius: number;
  shadow: boolean;
  opacity: number;
  renderMode: ElementRenderMode;
  headerAccent?: boolean;
}

export interface TextStyle {
  fontFamily: FontFamilyChoice;
  fontSize: number;
  textColor: string;
  highlightColor: string;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strikethrough: boolean;
  align: TextAlign;
  verticalAlign: VerticalAlign;
  autoGrow: boolean;
}

export interface ConnectorBinding {
  elementId: string;
  side: AnchorSide;
  position?: number;
}

export interface Point {
  x: number;
  y: number;
  pressure?: number;
}

export interface DiagramElement {
  id: string;
  kind: ShapeKind;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number; // degrees
  seed: number;
  locked: boolean;
  hidden: boolean;
  groupId?: string;
  containerStyle: ContainerStyle;
  textStyle: TextStyle;
  paragraphs: RichParagraph[];
  // Connector specific
  points?: Point[]; // relative to (0,0) in world coords for connectors, or local for pen
  routing?: ConnectorRouting;
  startArrow?: ArrowheadType;
  endArrow?: ArrowheadType;
  startBinding?: ConnectorBinding | null;
  endBinding?: ConnectorBinding | null;
  animateFlow?: boolean;
  // Image specific
  imageDataUrl?: string;
  // ER Table specific
  tableTitle?: string;
  columns?: ERColumn[];
}

export interface ViewportState {
  panX: number;
  panY: number;
  zoom: number; // 0.1 to 4
}

export interface Board {
  id: string;
  name: string;
  elements: DiagramElement[];
  viewport: ViewportState;
  boundedMode: boolean;
  updatedAt: number;
}

export interface AlignmentGuide {
  orientation: 'vertical' | 'horizontal';
  position: number;
  start: number;
  end: number;
}

export interface SpacingIndicator {
  orientation: 'horizontal' | 'vertical';
  from: number;
  to: number;
  crossPos: number;
  distance: number;
}

export interface PaletteTheme {
  id: string;
  name: string;
  swatches: {
    label: string;
    fill: string;
    stroke: string;
    text: string;
  }[];
}
