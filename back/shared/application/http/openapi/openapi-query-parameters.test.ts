import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

type OpenApiParameter = {
  name: string;
  in: string;
  example?: unknown;
  schema?: { example?: unknown };
};
type OpenApiOperation = { parameters?: OpenApiParameter[] };
type OpenApiDocument = { paths: Record<string, Record<string, OpenApiOperation>> };

const readOpenApiDocument = (): OpenApiDocument =>
  JSON.parse(
    readFileSync(new URL('../../../../openapi.json', import.meta.url), 'utf8'),
  ) as OpenApiDocument;

const queryParametersWithExample = (document: OpenApiDocument): string[] =>
  Object.entries(document.paths).flatMap(([path, operations]) =>
    Object.entries(operations).flatMap(([method, operation]) =>
      (operation.parameters ?? [])
        .filter(
          (parameter) =>
            parameter.in === 'query' &&
            (parameter.example !== undefined || parameter.schema?.example !== undefined),
        )
        .map((parameter) => `${method.toUpperCase()} ${path} ?${parameter.name}`),
    ),
  );

describe('query parameters in openapi.json', () => {
  it('carry no example, so Swagger UI "Try it out" starts without any filter', () => {
    // Arrange
    const document = readOpenApiDocument();

    // Act
    const withExample = queryParametersWithExample(document);

    // Assert
    expect(withExample).toEqual([]);
  });
});
