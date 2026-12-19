import { ArgumentMetadata, BadRequestException, Injectable, ParseUUIDPipe, PipeTransform } from "@nestjs/common";
import { trace } from "../request-context.js";

const describe = (m: ArgumentMetadata) => `${m.type} "${m.data ?? ""}"`;

/**
 * PIPE 2 · parameter-scoped, custom: @Param("id", ParseProductIdPipe).
 *
 * Product ids look like p1 ... p999999. Anything else ("abc", "p1;drop", a 500-character string)
 * is refused with 400 Bad Request before the controller runs, so the service only ever looks up
 * ids that could exist. A well-formed id that does not exist still gets 404 from the service.
 */
@Injectable()
export class ParseProductIdPipe implements PipeTransform<string, string> {
  transform(value: string, metadata: ArgumentMetadata): string {
    const id = String(value ?? "").trim().toLowerCase();
    if (!/^p\d{1,6}$/.test(id)) {
      trace("pipe", "ParseProductIdPipe", `${describe(metadata)} 400`);
      throw new BadRequestException({
        error: `"${String(value).slice(0, 40)}" is not a product id. Product ids look like p12.`,
        details: [{ field: metadata.data ?? "id", message: "Must be p followed by a number." }]
      });
    }
    trace("pipe", "ParseProductIdPipe", `${describe(metadata)} = ${id}`);
    return id;
  }
}

/**
 * PIPE 3 · parameter-scoped, built-in: Nest's ParseUUIDPipe, extended with tracing and a clearer
 * message. Cart ids are random UUIDs (crypto.randomUUID), so a cart id that is not a UUID is a
 * mistake in the request: 400, not a database lookup.
 */
@Injectable()
export class ParseCartIdPipe extends ParseUUIDPipe {
  constructor() {
    super({ version: "4", exceptionFactory: () => new BadRequestException("That is not a valid cart id (cart ids are UUIDs). Create a cart with POST /api/carts.") });
  }

  async transform(value: string, metadata: ArgumentMetadata): Promise<string> {
    try {
      const out = await super.transform(value, metadata);
      trace("pipe", "ParseCartIdPipe", `${describe(metadata)} is a UUID`);
      return String(out);
    } catch (error) {
      trace("pipe", "ParseCartIdPipe", `${describe(metadata)} 400`);
      throw error;
    }
  }
}

/**
 * Wraps one of Nest's built-in pipes (DefaultValuePipe, ParseIntPipe ...) so it shows up in the
 * pipeline trace. The pipe itself is unchanged:  @Query("limit", traced(new ParseIntPipe()))
 */
export function traced(pipe: PipeTransform, name = pipe.constructor.name): PipeTransform {
  return {
    async transform(value: unknown, metadata: ArgumentMetadata) {
      try {
        const out = await pipe.transform(value, metadata);
        trace("pipe", name, `${describe(metadata)} = ${JSON.stringify(out)}`);
        return out;
      } catch (error) {
        trace("pipe", name, `${describe(metadata)} 400`);
        throw error;
      }
    }
  };
}
