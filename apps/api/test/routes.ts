import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { RequestMethod, type Type } from '@nestjs/common';
import { METHOD_METADATA, MODULE_METADATA, PATH_METADATA } from '@nestjs/common/constants.js';
import { parse } from 'yaml';
import { IS_PUBLIC, PERMISSION } from '../src/modules/auth/access.decorators.js';

export interface Handler {
  name: string;
  // e.g. `POST /v1/auth/login`, path params written `{id}` as in OpenAPI.
  route: string;
  declaresAccess: boolean;
}

type ModuleRef = Type | { module: Type; imports?: ModuleRef[]; controllers?: Type[] };

function metadataList<T>(key: string, target: object): T[] {
  return (Reflect.getMetadata(key, target) as T[] | undefined) ?? [];
}

function controllersOf(root: ModuleRef, seen = new Set<Type>()): Type[] {
  const module = 'module' in root ? root.module : root;
  if (seen.has(module)) return [];
  seen.add(module);
  const imports = [...metadataList<ModuleRef>(MODULE_METADATA.IMPORTS, module)];
  const controllers = [...metadataList<Type>(MODULE_METADATA.CONTROLLERS, module)];
  if ('module' in root) {
    imports.push(...(root.imports ?? []));
    controllers.push(...(root.controllers ?? []));
  }
  return [...controllers, ...imports.flatMap((ref) => controllersOf(ref, seen))];
}

function joinPath(...parts: string[]): string {
  const path = parts.flatMap((part) => part.split('/')).filter(Boolean);
  return `/${path.map((part) => part.replace(/^:(\w+)$/, '{$1}')).join('/')}`;
}

// Every route handler of these controllers, read from Nest's decorator metadata.
export function handlersOf(controllers: Type[]): Handler[] {
  return controllers.flatMap((controller) => {
    const prefix = String(Reflect.getMetadata(PATH_METADATA, controller) ?? '');
    const proto = controller.prototype as Record<string, unknown>;
    return Object.getOwnPropertyNames(proto).flatMap((key) => {
      const method = proto[key];
      if (key === 'constructor' || typeof method !== 'function') return [];
      if (!Reflect.hasMetadata(PATH_METADATA, method)) return [];
      const verb = RequestMethod[Reflect.getMetadata(METHOD_METADATA, method) as RequestMethod];
      const path = String(Reflect.getMetadata(PATH_METADATA, method));
      return [
        {
          name: `${controller.name}.${key}`,
          route: `${verb} ${joinPath(prefix, path)}`,
          declaresAccess:
            Reflect.hasMetadata(IS_PUBLIC, method) || Reflect.hasMetadata(PERMISSION, method),
        },
      ];
    });
  });
}

export function handlersOfModule(root: Type): Handler[] {
  return handlersOf(controllersOf(root));
}

interface OpenApi {
  paths: Record<string, Record<string, { operationId: string }>>;
}

// `METHOD /path` → SDK op name (`Auth_login` → `authLogin`), from the generated OpenAPI file.
function contractOps(): Map<string, string> {
  const file = join(import.meta.dirname, '../../../packages/contracts/generated/openapi.yaml');
  const openapi = parse(readFileSync(file, 'utf8')) as OpenApi;
  return new Map(
    Object.entries(openapi.paths).flatMap(([path, operations]) =>
      Object.entries(operations).map(([verb, { operationId }]) => {
        const [namespace = '', name = ''] = operationId.split('_');
        const op = namespace.toLowerCase() + name.charAt(0).toUpperCase() + name.slice(1);
        return [`${verb.toUpperCase()} ${path}`, op] as const;
      }),
    ),
  );
}

// R-AU-02, R-TS-01: what is wrong with these handlers; an empty list means all good.
export function routeProblems(handlers: Handler[], matrixOps: string[]): string[] {
  const ops = contractOps();
  return handlers.flatMap((handler) => {
    const problems: string[] = [];
    if (!handler.declaresAccess) problems.push(`${handler.name}: no @Permission or @Public`);
    const op = ops.get(handler.route);
    if (!op) problems.push(`${handler.name}: ${handler.route} is not a contract operation`);
    else if (!matrixOps.includes(op)) problems.push(`${handler.name}: ${op} has no matrix row`);
    return problems;
  });
}
