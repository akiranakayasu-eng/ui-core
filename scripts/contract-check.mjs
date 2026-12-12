import { isDeepStrictEqual } from 'node:util';
import { loadSchemas, readJson, resolveRef } from './contract-schema.mjs';

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const matchesType = {
  array: Array.isArray,
  boolean: (value) => typeof value === 'boolean',
  integer: Number.isInteger,
  null: (value) => value === null,
  number: Number.isFinite,
  object: isObject,
  string: (value) => typeof value === 'string',
};

function validate(value, schema, root, path) {
  const fail = (reason) => `${path}: ${reason}`;
  if (schema === true) return;
  if (schema === false) return fail('value is forbidden');
  if (schema.$ref) {
    const error = validate(value, resolveRef(root, schema.$ref), root, path);
    if (error) return error;
  }
  if (schema.type) {
    const types = Array.isArray(schema.type) ? schema.type : [schema.type];
    if (!types.some((type) => matchesType[type](value))) return fail(`expected ${types.join(' or ')}`);
  }
  if (Object.hasOwn(schema, 'const') && !isDeepStrictEqual(value, schema.const)) {
    return fail(`expected ${JSON.stringify(schema.const)}`);
  }
  if (schema.enum && !schema.enum.some((item) => isDeepStrictEqual(value, item))) {
    return fail(`expected one of ${schema.enum.map((item) => JSON.stringify(item)).join(', ')}`);
  }
  if (schema.oneOf) {
    const results = schema.oneOf.map((child) => validate(value, child, root, path));
    const matches = results.filter((error) => error === undefined).length;
    if (matches === 0) return fail(`no oneOf branch matched (${results.join(' | ')})`);
    if (matches > 1) return fail(`${matches} oneOf branches matched, expected exactly one`);
  }
  if (typeof value === 'number') {
    if (value < schema.minimum) return fail(`expected at least ${schema.minimum}`);
    if (value > schema.maximum) return fail(`expected at most ${schema.maximum}`);
  }
  if (typeof value === 'string') {
    if ([...value].length < schema.minLength) return fail(`expected at least ${schema.minLength} characters`);
    if (schema.pattern && !new RegExp(schema.pattern, 'u').test(value)) return fail(`must match ${schema.pattern}`);
  }
  if (Array.isArray(value)) {
    if (value.length < schema.minItems) return fail(`expected at least ${schema.minItems} items`);
    if (schema.items !== undefined) {
      for (const [index, item] of value.entries()) {
        const error = validate(item, schema.items, root, `${path}[${index}]`);
        if (error) return error;
      }
    }
  }
  if (isObject(value)) {
    const properties = schema.properties ?? {};
    const entries = Object.entries(value);
    if (entries.length < schema.minProperties) return fail(`expected at least ${schema.minProperties} properties`);
    if (entries.length > schema.maxProperties) return fail(`expected at most ${schema.maxProperties} properties`);
    for (const key of schema.required ?? []) {
      if (!Object.hasOwn(value, key)) return fail(`missing required property ${JSON.stringify(key)}`);
    }
    for (const [key, item] of entries) {
      const itemPath = `${path}[${JSON.stringify(key)}]`;
      const child = Object.hasOwn(properties, key) ? properties[key] : schema.additionalProperties ?? true;
      const error = validate(item, child, root, itemPath);
      if (error) return error;
    }
  }
}

const schemas = loadSchemas();
const vectorFiles = new URL('../vectors/', import.meta.url);
const vectors = (file) => readJson(new URL(file, vectorFiles));
let total = 0;
let failed = 0;
function check(file, path, value, name) {
  const schemaFile = `${name}.schema.json`;
  if (!schemas.has(schemaFile)) throw new Error(`Missing schema: ${schemaFile}`);
  const schema = schemas.get(schemaFile);
  const error = validate(value, schema, schema, `${file}:${path}`);
  total++;
  if (error) {
    failed++;
    console.error(error);
  }
}

const layoutFile = 'layout-v2-vectors.json';
const layouts = vectors(layoutFile);
for (const [i, entry] of layouts.cases.entries()) {
  check(layoutFile, `cases[${i}].input`, entry.input, 'layout-v2');
  // A rejected operation returns null instead of a layout.
  if (entry.expect !== null) check(layoutFile, `cases[${i}].expect`, entry.expect, 'layout-v2');
}
for (const [i, entry] of layouts.validate.entries()) {
  check(layoutFile, `validate[${i}].input`, entry.input, 'layout-v2');
  check(layoutFile, `validate[${i}].standard`, entry.standard, 'layout-v2');
  check(layoutFile, `validate[${i}].expect.layout`, entry.expect.layout, 'layout-v2');
}

const panelFile = 'panel-vectors.json';
for (const [i, def] of vectors(panelFile).registry.entries()) {
  check(panelFile, `registry[${i}]`, def, 'panel-def');
}
const propertyFile = 'property-vectors.json';
for (const [key, desc] of Object.entries(vectors(propertyFile).descriptors)) {
  check(propertyFile, `descriptors[${JSON.stringify(key)}]`, desc, 'property-descriptor');
}

for (const [file, groups] of [
  ['expr-vectors.json', ['cases']],
  ['keymap-vectors.json', ['resolve']],
  [panelFile, ['validate', 'validateCtx']],
  ['history-owner-vectors.json', ['available']],
]) {
  const data = vectors(file);
  for (const group of groups) {
    for (const [i, entry] of data[group].entries()) {
      check(file, `${group}[${i}].context`, entry.context, 'context');
    }
  }
}

console.log(`Contract: ${total - failed}/${total} fixtures match their schemas`);
if (failed) process.exitCode = 1;
