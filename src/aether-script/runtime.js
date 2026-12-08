import { createInterpreter, stringify } from './interpreter.js';
import { createPureModules, createHostModules } from './standard-library.js';

export function createAetherRuntime({ print = () => { }, clear = () => { }, toast = () => { }, storageNamespace = 'default', limits = {} } = {}) {
  const pure = createPureModules();
  const host = createHostModules({ storageNamespace, uiApi: { print, clear, toast } });
  const modules = { ...pure, ...host };
  const interpreter = createInterpreter({ print, modules, limits });
  return interpreter;
}

export function runSync(source, options = {}) {
  const output = [];
  const runtime = createAetherRuntime({
    print: (line) => output.push(line),
    ...options
  });
  const result = runtime.run(source);
  return { ...result, output };
}

export { stringify };
