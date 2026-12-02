import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

type OpenApiOperation = { requestBody?: unknown };
type OpenApiDocument = { paths: Record<string, Record<string, OpenApiOperation>> };

/**
 * The committed document is generated from the `nest build` output (CI fails when it drifts),
 * where a body typed as a union loses its class: no requestBody, and no validation either.
 */
const readOpenApiDocument = (): OpenApiDocument =>
  JSON.parse(
    readFileSync(new URL('../../openapi.json', import.meta.url), 'utf8'),
  ) as OpenApiDocument;

describe('POST /reports/exports in openapi.json', () => {
  it('documents an optional body typed by ExportRequestDto', () => {
    // Act
    const operation = readOpenApiDocument().paths['/reports/exports']?.['post'];

    // Assert
    expect(operation?.requestBody).toEqual({
      required: false,
      content: {
        'application/json': { schema: { $ref: '#/components/schemas/ExportRequestDto' } },
      },
    });
  });
});
