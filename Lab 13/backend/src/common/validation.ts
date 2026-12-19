import { ArgumentMetadata, UnprocessableEntityException, ValidationError, ValidationPipe } from "@nestjs/common";
import { trace } from "../pipeline/request-context.js";

const CARD_FIELDS = ["number", "cardNumber", "cvc", "cvv", "expiry"];

/* Turns class-validator's nested errors into a flat list: [{ field: "shipping.postal", message }]. */
function flatten(errors: ValidationError[], prefix = ""): { field: string; message: string }[] {
  return errors.flatMap((e) => {
    const field = prefix + e.property;
    const own = Object.entries(e.constraints || {}).map(([rule, message]) => {
      if (rule === "whitelistValidation") {
        return {
          field,
          message: prefix === "payment." && CARD_FIELDS.includes(e.property)
            ? "Never send full card details to the API. Send only the last 4 digits as payment.last4."
            : `"${e.property}" is not a field the API accepts here.`
        };
      }
      return { field, message };
    });
    return [...own, ...flatten(e.children || [], field + ".")];
  });
}

/**
 * PIPE 1 · global (app.useGlobalPipes in main.ts) · Nest's ValidationPipe, with tracing.
 *
 * Runs for every argument of every handler. For an argument whose type is a DTO class (the body,
 * or the whole query string) it checks it with class-validator and turns it into an instance:
 *  - whitelist + forbidNonWhitelisted: unknown fields are refused, not silently dropped
 *  - transform: query strings and bodies become instances of the DTO classes
 *  - errors become 422 Unprocessable Entity with a details list, which the store's pages show
 *    next to the right field
 *
 * Single values such as @Param("id") or @Query("limit") are left exactly as they arrived. Converting
 * and checking those is the job of the parameter pipes (ParseProductIdPipe, ParseCartIdPipe,
 * ParseIntPipe ...), which run after this one, so they see the raw text and can reject "abc".
 */
export class TracedValidationPipe extends ValidationPipe {
  async transform(value: unknown, metadata: ArgumentMetadata) {
    if (!this.toValidate(metadata)) return value;
    const label = `${metadata.type} ${metadata.metatype?.name ?? ""}`.trim();
    try {
      const out = await super.transform(value, metadata);
      trace("pipe", "ValidationPipe", `${label} valid`);
      return out;
    } catch (error) {
      trace("pipe", "ValidationPipe", `${label} 422 invalid`);
      throw error;
    }
  }
}

export const validationPipe = new TracedValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
  exceptionFactory: (errors) => {
    const details = flatten(errors);
    const card = details.find((d) => d.message.startsWith("Never send full card"));
    return new UnprocessableEntityException({
      error: card ? card.message : `${details.length} field${details.length > 1 ? "s are" : " is"} invalid.`,
      details
    });
  }
});
