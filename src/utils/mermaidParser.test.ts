import test from 'node:test';
import assert from 'node:assert/strict';
import { mermaidToDiagramElements, parseMermaidSyntax } from './mermaidParser';

test('parseMermaidSyntax parses direction, node shapes, and labeled edges', () => {
  const src = `
    graph LR
    A[Web Client] -->|HTTPS| B{API Gateway}
    B -->|Valid| C[(PostgreSQL)]
    B -.->|Cache Hit| D([Redis])
  `;
  const parsed = parseMermaidSyntax(src);
  assert.equal(parsed.direction, 'LR');
  assert.equal(parsed.nodes.length, 4);
  assert.equal(parsed.edges.length, 3);
  assert.equal(parsed.nodes.find((n) => n.id === 'B')?.kind, 'diamond');
  assert.equal(parsed.nodes.find((n) => n.id === 'C')?.kind, 'database');
  assert.equal(parsed.nodes.find((n) => n.id === 'D')?.kind, 'terminator');
  assert.equal(parsed.edges[0].label, 'HTTPS');
  assert.equal(parsed.edges[2].dashed, true);
});

test('mermaidToDiagramElements creates positioned shapes and bound magnetic connectors', () => {
  const src = `
    flowchart TD
    Start([Start]) --> Check{Authorized?}
    Check -->|Yes| Store[(Database)]
  `;
  const { elements } = mermaidToDiagramElements(src, 100, 100);
  const shapes = elements.filter((e) => e.kind !== 'connector');
  const connectors = elements.filter((e) => e.kind === 'connector');
  assert.equal(shapes.length, 3);
  assert.equal(connectors.length, 2);

  // Verify topological vertical ordering in TD layout
  const start = shapes[0];
  const check = shapes[1];
  const store = shapes[2];
  assert.ok(start.y < check.y);
  assert.ok(check.y < store.y);

  // Verify bindings point to real element IDs
  assert.equal(connectors[0].startBinding?.elementId, start.id);
  assert.equal(connectors[0].endBinding?.elementId, check.id);
});
