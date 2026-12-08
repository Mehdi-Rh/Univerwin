import { readFileSync } from 'node:fs';
import { parse } from 'yaml';

export interface Schema {
  $ref?: string;
  type?: string;
  enum?: string[];
  minimum?: number;
  maximum?: number;
  maxItems?: number;
  properties?: Record<string, Schema>;
  items?: Schema;
  allOf?: Schema[];
  anyOf?: Schema[];
  oneOf?: Schema[];
  additionalProperties?: Schema | boolean;
}

interface Parameter {
  name: string;
  in: 'path' | 'query' | 'header';
  required?: boolean;
  schema: Schema;
}

interface Content {
  schema: Schema;
}

export interface Operation {
  path: string;
  method: string;
  operationId: string;
  parameters: Parameter[];
  responses: Record<string, { content?: Record<string, Content> }>;
  'x-problem-codes'?: string[];
}

type ParameterOrRef = Parameter | { $ref: string };

interface Document {
  paths: Record<
    string,
    Record<
      string,
      Omit<Operation, 'path' | 'method' | 'parameters'> & { parameters?: ParameterOrRef[] }
    >
  >;
  components: { schemas: Record<string, Schema>; parameters: Record<string, Parameter> };
}

const doc = parse(
  readFileSync(new URL('../generated/openapi.yaml', import.meta.url), 'utf8'),
) as Document;

export const schemas = doc.components.schemas;

export const operations: Operation[] = Object.entries(doc.paths).flatMap(([path, methods]) =>
  Object.entries(methods).map(([method, op]) => ({
    ...op,
    path,
    method,
    parameters: (op.parameters ?? []).map(resolveParameter),
  })),
);

function resolveParameter(parameter: ParameterOrRef): Parameter {
  if (!('$ref' in parameter)) return parameter;
  const target = doc.components.parameters[parameter.$ref.replace('#/components/parameters/', '')];
  if (!target) throw new Error(`Unknown parameter ${parameter.$ref}`);
  return target;
}

export function resolve(schema: Schema): Schema {
  if (!schema.$ref) return schema;
  const target = schemas[schema.$ref.replace('#/components/schemas/', '')];
  if (!target) throw new Error(`Unknown schema ${schema.$ref}`);
  return resolve(target);
}

/** Calls `visit` on every schema reachable from `root`, following refs once each. */
export function walk(
  root: Schema,
  visit: (schema: Schema) => void,
  seen = new Set<string>(),
): void {
  if (root.$ref) {
    if (seen.has(root.$ref)) return;
    seen.add(root.$ref);
  }
  const schema = resolve(root);
  visit(schema);
  const children = [
    ...Object.values(schema.properties ?? {}),
    ...(schema.items ? [schema.items] : []),
    ...(schema.allOf ?? []),
    ...(schema.anyOf ?? []),
    ...(schema.oneOf ?? []),
    ...(typeof schema.additionalProperties === 'object' ? [schema.additionalProperties] : []),
  ];
  for (const child of children) walk(child, visit, seen);
}

export function responseSchemas(op: Operation): Schema[] {
  return Object.values(op.responses).flatMap((response) =>
    Object.values(response.content ?? {}).map((content) => content.schema),
  );
}

export function successSchema(op: Operation): Schema | undefined {
  const success = Object.entries(op.responses).find(([status]) => status.startsWith('2'));
  return success?.[1].content?.['application/json']?.schema;
}
