import { trace } from "./request-context.js";

/**
 * @TraceHandlers() on a controller class records a "handler" stage every time one of its route
 * methods runs, e.g. "handler ProductsController.list". This is the moment the request finally
 * reaches the controller, after middleware, guards, interceptors and pipes.
 *
 * It wraps each method and copies all of the method's metadata (route path, HTTP method, guards,
 * interceptors, Swagger info ...) onto the wrapper, so Nest sees exactly the same route.
 * Class decorators run after method decorators, so all of that metadata exists by then.
 */
export function TraceHandlers(): ClassDecorator {
  return (target) => {
    const proto = (target as unknown as { prototype: Record<string, unknown> }).prototype;
    for (const name of Object.getOwnPropertyNames(proto)) {
      if (name === "constructor") continue;
      const descriptor = Object.getOwnPropertyDescriptor(proto, name);
      if (!descriptor || typeof descriptor.value !== "function") continue;
      const original = descriptor.value as (...args: unknown[]) => unknown;
      const label = `${target.name}.${name}`;
      const wrapper = function (this: unknown, ...args: unknown[]) {
        trace("handler", label);
        return original.apply(this, args);
      };
      Object.defineProperty(wrapper, "name", { value: name });
      for (const key of Reflect.getOwnMetadataKeys(original)) {
        Reflect.defineMetadata(key, Reflect.getOwnMetadata(key, original), wrapper);
      }
      Object.defineProperty(proto, name, { ...descriptor, value: wrapper });
    }
  };
}
