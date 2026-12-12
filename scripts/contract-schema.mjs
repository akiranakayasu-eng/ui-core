import { readFileSync, readdirSync } from 'node:fs';

export const contractDir = new URL('../contract/', import.meta.url);
const schemaDir = new URL('schema/', contractDir);
const keywords = new Set([
  '$schema', '$id', '$defs', '$ref', 'title', 'description',
  'type', 'enum', 'const', 'properties', 'items', 'required', 'additionalProperties', 'oneOf',
  'minimum', 'maximum', 'minItems', 'minLength', 'minProperties', 'maxProperties', 'pattern',
]);

export function readJson(url) {
  return JSON.parse(readFileSync(url, 'utf8'));
}

export function resolveRef(root, ref) {
  if (ref === '#') return root;
  if (!ref.startsWith('#/')) throw new Error(`Unsupported schema reference: ${ref}`);
  let target = root;
  for (const part of decodeURIComponent(ref.slice(2)).split('/')) {
    const key = part.replaceAll('~1', '/').replaceAll('~0', '~');
    if (target == null || !Object.hasOwn(target, key)) throw new Error(`Unknown schema reference: ${ref}`);
    target = target[key];
  }
  return target;
}

function checkKeywords(schema, root) {
  if (typeof schema === 'boolean') return;
  if (schema === null || typeof schema !== 'object' || Array.isArray(schema)) {
    throw new Error('Expected a schema object or boolean');
  }
  for (const key of Object.keys(schema)) {
    if (!keywords.has(key)) throw new Error(`Unsupported schema keyword: ${key}`);
  }
  if (schema.$ref) resolveRef(root, schema.$ref);
  for (const child of [
    ...Object.values(schema.$defs ?? {}),
    ...Object.values(schema.properties ?? {}),
    ...(schema.oneOf ?? []),
    schema.items,
    schema.additionalProperties,
  ]) {
    if (child !== undefined) checkKeywords(child, root);
  }
}

export function loadSchemas() {
  const schemas = new Map();
  for (const file of readdirSync(schemaDir).filter((name) => name.endsWith('.json')).sort()) {
    const schema = readJson(new URL(file, schemaDir));
    try {
      checkKeywords(schema, schema);
    } catch (error) {
      throw new Error(`${file}: ${error.message}`, { cause: error });
    }
    schemas.set(file, schema);
  }
  return schemas;
}
